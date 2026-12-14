-- Transactional booking + payment state changes. Called only by Edge Functions (service role).

-- Prices are recomputed from public.prices; the browser only sends item keys and patient ids.
create or replace function public.place_booking(
  p_account     uuid,
  p_items       jsonb,
  p_slot_date   date,
  p_slot_window text,
  p_address     jsonb,
  p_pay_mode    text,
  p_coupon      text default null,
  p_booking_id  uuid default null
) returns table (booking_id uuid, booking_ref text, amount_paise integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_booking public.bookings%rowtype;
  v_item    jsonb;
  v_price   public.prices%rowtype;
  v_patient public.patients%rowtype;
  v_pid     uuid;
  v_total   integer := 0;
begin
  if p_pay_mode not in ('online', 'at_collection') then
    raise exception 'Choose how you would like to pay.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) > 25 then
    raise exception 'Please book at most 25 tests at a time.' using errcode = 'P0001';
  end if;
  if (select count(distinct e->>'key') from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    raise exception 'Your cart has a duplicate item.' using errcode = 'P0001';
  end if;

  if p_booking_id is not null then
    select * into v_booking from public.bookings b
    where b.id = p_booking_id and b.account_id = p_account and b.status = 'pending_payment'
    for update;
  end if;

  if v_booking.id is null then
    insert into public.bookings (account_id, slot_date, slot_window, address, amount_paise, pay_mode, coupon)
    values (p_account, p_slot_date, p_slot_window, p_address, 0, p_pay_mode, nullif(btrim(p_coupon), ''))
    returning * into v_booking;
  else
    delete from public.booking_items bi where bi.booking_id = v_booking.id;
  end if;

  for v_item in select e from jsonb_array_elements(p_items) e loop
    select * into v_price from public.prices pr where pr.item_key = v_item->>'key' and pr.active;
    if not found then
      raise exception 'An item in your cart is no longer available.' using errcode = 'P0001';
    end if;
    if jsonb_typeof(v_item->'patient_ids') is distinct from 'array' or jsonb_array_length(v_item->'patient_ids') = 0 then
      raise exception 'Choose who each test is for.' using errcode = 'P0001';
    end if;
    for v_pid in select distinct x::uuid from jsonb_array_elements_text(v_item->'patient_ids') x loop
      select * into v_patient from public.patients pt where pt.id = v_pid and pt.account_id = p_account;
      if not found then
        raise exception 'Choose who each test is for.' using errcode = 'P0001';
      end if;
      insert into public.booking_items (booking_id, item_key, item_name, kind, unit_price_paise, patient_id, patient_name)
      values (v_booking.id, v_price.item_key, v_price.name, v_price.kind, v_price.price_paise, v_patient.id,
              coalesce(nullif(btrim(v_patient.full_name), ''), 'Account holder'));
      v_total := v_total + v_price.price_paise;
    end loop;
  end loop;

  update public.bookings b set
    amount_paise   = v_total,
    slot_date      = p_slot_date,
    slot_window    = p_slot_window,
    address        = p_address,
    pay_mode       = p_pay_mode,
    coupon         = nullif(btrim(p_coupon), ''),
    status         = case when p_pay_mode = 'at_collection' then 'booked' else 'pending_payment' end,
    payment_status = case when p_pay_mode = 'at_collection' then 'pay_at_collection' else 'pending' end
  where b.id = v_booking.id;

  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (p_account, 'booking.placed', 'booking', v_booking.id::text,
          jsonb_build_object('amount_paise', v_total, 'pay_mode', p_pay_mode, 'items', jsonb_array_length(p_items)));

  return query select v_booking.id, v_booking.booking_ref, v_total;
end $$;

-- Idempotent: safe to call from verify-payment and from the webhook, in any order, any number of times.
-- outcome: 'paid' | 'already_paid' | 'unknown_order' | 'amount_mismatch'
create or replace function public.mark_payment_paid(
  p_order_id     text,
  p_payment_id   text,
  p_method       text,
  p_amount_paise integer,
  p_status       text default 'captured',
  p_source       text default 'verify'
) returns table (booking_id uuid, booking_ref text, outcome text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_pay  public.payments%rowtype;
  v_ref  text;
  v_done boolean;
begin
  if p_status not in ('authorized', 'captured') then
    raise exception 'invalid payment status %', p_status using errcode = 'P0001';
  end if;
  select * into v_pay from public.payments p where p.razorpay_order_id = p_order_id for update;
  if not found then
    return query select null::uuid, null::text, 'unknown_order'::text;
    return;
  end if;
  if p_amount_paise is not null and p_amount_paise <> v_pay.amount_paise then
    insert into public.audit_log (action, entity, entity_id, detail)
    values ('payment.amount_mismatch', 'booking', v_pay.booking_id::text,
            jsonb_build_object('order_id', p_order_id, 'payment_id', p_payment_id, 'expected', v_pay.amount_paise,
                               'got', p_amount_paise, 'source', p_source));
    return query select v_pay.booking_id, null::text, 'amount_mismatch'::text;
    return;
  end if;

  v_done := v_pay.status in ('captured', 'refunded', 'partially_refunded');
  update public.payments p set
    status              = case when v_done then p.status
                               when p_status = 'captured' or p.status = 'captured' then 'captured'
                               else 'authorized' end,
    razorpay_payment_id = case when v_done then coalesce(p.razorpay_payment_id, p_payment_id)
                               else coalesce(p_payment_id, p.razorpay_payment_id) end,
    method              = coalesce(p_method, p.method),
    error_code          = null,
    error_description   = null
  where p.id = v_pay.id;

  update public.bookings b set
    payment_status = 'paid',
    pay_mode       = 'online',
    status         = case when b.status = 'pending_payment' then 'booked' else b.status end
  where b.id = v_pay.booking_id and b.payment_status not in ('paid', 'refunded', 'partially_refunded')
  returning b.booking_ref into v_ref;

  if v_ref is null then
    select b.booking_ref into v_ref from public.bookings b where b.id = v_pay.booking_id;
  else
    insert into public.audit_log (action, entity, entity_id, detail)
    values ('payment.paid', 'booking', v_pay.booking_id::text,
            jsonb_build_object('order_id', p_order_id, 'payment_id', p_payment_id, 'source', p_source, 'status', p_status));
  end if;

  return query select v_pay.booking_id, v_ref, case when v_done then 'already_paid' else 'paid' end;
end $$;

create or replace function public.mark_payment_failed(
  p_order_id    text,
  p_payment_id  text,
  p_code        text,
  p_description text
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_pay public.payments%rowtype;
begin
  select * into v_pay from public.payments p where p.razorpay_order_id = p_order_id for update;
  if not found or v_pay.status in ('authorized', 'captured', 'refunded', 'partially_refunded') then
    return false;
  end if;
  update public.payments p set
    status = 'failed', razorpay_payment_id = p_payment_id, error_code = p_code, error_description = left(p_description, 500)
  where p.id = v_pay.id;
  update public.bookings b set payment_status = 'failed'
  where b.id = v_pay.booking_id and b.payment_status = 'pending';
  insert into public.audit_log (action, entity, entity_id, detail)
  values ('payment.failed', 'booking', v_pay.booking_id::text,
          jsonb_build_object('order_id', p_order_id, 'payment_id', p_payment_id, 'code', p_code));
  return true;
end $$;

-- p_total_refunded is Razorpay's cumulative payment.amount_refunded when available (naturally idempotent).
create or replace function public.record_refund(
  p_payment_id     text,
  p_refund_id      text,
  p_amount_paise   integer,
  p_total_refunded integer default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_pay   public.payments%rowtype;
  v_total integer;
  v_state text;
begin
  select * into v_pay from public.payments p where p.razorpay_payment_id = p_payment_id for update;
  if not found then
    return false;
  end if;
  v_total := least(v_pay.amount_paise, coalesce(p_total_refunded, v_pay.refunded_paise + coalesce(p_amount_paise, 0)));
  v_state := case when v_total >= v_pay.amount_paise then 'refunded' else 'partially_refunded' end;
  update public.payments p set refunded_paise = v_total, status = v_state where p.id = v_pay.id;
  update public.bookings b set payment_status = v_state where b.id = v_pay.booking_id;
  insert into public.audit_log (action, entity, entity_id, detail)
  values ('payment.refunded', 'booking', v_pay.booking_id::text,
          jsonb_build_object('refund_id', p_refund_id, 'amount_paise', p_amount_paise, 'refunded_total', v_total));
  return true;
end $$;

revoke execute on function public.place_booking(uuid, jsonb, date, text, jsonb, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.mark_payment_paid(text, text, text, integer, text, text) from public, anon, authenticated;
revoke execute on function public.mark_payment_failed(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.record_refund(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.place_booking(uuid, jsonb, date, text, jsonb, text, text, uuid) to service_role;
grant execute on function public.mark_payment_paid(text, text, text, integer, text, text) to service_role;
grant execute on function public.mark_payment_failed(text, text, text, text) to service_role;
grant execute on function public.record_refund(text, text, integer, integer) to service_role;
