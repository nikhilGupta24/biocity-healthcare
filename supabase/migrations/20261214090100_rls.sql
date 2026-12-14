-- Row Level Security: a logged-in patient sees only their own account, family profiles,
-- addresses, bookings, payments and reports. Staff (public.staff) can read everything and
-- move bookings/reports along. Writes to bookings, payments and reports happen only through
-- Edge Functions using the service role, which bypasses RLS.

alter table public.profiles       enable row level security;
alter table public.staff          enable row level security;
alter table public.patients       enable row level security;
alter table public.addresses      enable row level security;
alter table public.prices         enable row level security;
alter table public.bookings       enable row level security;
alter table public.booking_items  enable row level security;
alter table public.booking_events enable row level security;
alter table public.payments       enable row level security;
alter table public.webhook_events enable row level security;
alter table public.reports        enable row level security;
alter table public.audit_log      enable row level security;

-- Supabase grants ALL on new public tables to anon/authenticated by default; start from nothing.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- ─── profiles ──────────────────────────────────────────────────────────────
grant select on public.profiles to authenticated;
grant update (full_name, email, consent_at, consent_version) on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ─── staff ─────────────────────────────────────────────────────────────────
grant select on public.staff to authenticated;
create policy staff_select_self on public.staff for select to authenticated
  using (user_id = (select auth.uid()));

-- ─── patients (family members) ─────────────────────────────────────────────
grant select, delete on public.patients to authenticated;
grant insert (account_id, full_name, relation, age, gender) on public.patients to authenticated;
grant update (full_name, relation, age, gender) on public.patients to authenticated;
create policy patients_select on public.patients for select to authenticated
  using (account_id = (select auth.uid()) or (select public.is_staff()));
create policy patients_insert on public.patients for insert to authenticated
  with check (account_id = (select auth.uid()) and not is_self);
create policy patients_update on public.patients for update to authenticated
  using (account_id = (select auth.uid())) with check (account_id = (select auth.uid()));
create policy patients_delete on public.patients for delete to authenticated
  using (account_id = (select auth.uid()) and not is_self);

-- ─── addresses ─────────────────────────────────────────────────────────────
grant select, delete on public.addresses to authenticated;
grant insert (account_id, label, line1, line2, landmark, city, pincode, is_default) on public.addresses to authenticated;
grant update (label, line1, line2, landmark, city, pincode, is_default) on public.addresses to authenticated;
create policy addresses_all on public.addresses for all to authenticated
  using (account_id = (select auth.uid())) with check (account_id = (select auth.uid()));

-- ─── prices (public read) ──────────────────────────────────────────────────
grant select on public.prices to anon, authenticated;
create policy prices_read on public.prices for select to anon, authenticated using (active);

-- ─── bookings + children (read own; staff may advance status) ──────────────
grant select on public.bookings to authenticated;
grant update (status, phlebotomist, staff_notes) on public.bookings to authenticated;
create policy bookings_select on public.bookings for select to authenticated
  using (account_id = (select auth.uid()) or (select public.is_staff()));
create policy bookings_staff_update on public.bookings for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

grant select on public.booking_items to authenticated;
create policy booking_items_select on public.booking_items for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id
                 and (b.account_id = (select auth.uid()) or (select public.is_staff()))));

grant select on public.booking_events to authenticated;
create policy booking_events_select on public.booking_events for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id
                 and (b.account_id = (select auth.uid()) or (select public.is_staff()))));

-- payments: patients see status/method/amount, never provider ids or error payloads
grant select (id, booking_id, status, method, amount_paise, currency, refunded_paise, created_at) on public.payments to authenticated;
create policy payments_select on public.payments for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id
                 and (b.account_id = (select auth.uid()) or (select public.is_staff()))));

-- webhook_events: service role only (no grants, no policies)

-- ─── reports ───────────────────────────────────────────────────────────────
grant select on public.reports to authenticated;
grant insert (account_id, patient_id, booking_id, title, report_date, status, storage_path, markers, external_ref) on public.reports to authenticated;
grant update (patient_id, title, report_date, status, storage_path, markers) on public.reports to authenticated;
create policy reports_select on public.reports for select to authenticated
  using (account_id = (select auth.uid()) or (select public.is_staff()));
create policy reports_staff_insert on public.reports for insert to authenticated
  with check ((select public.is_staff()));
create policy reports_staff_update on public.reports for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- ─── audit_log (staff read; written by service role / security-definer functions) ─
grant select on public.audit_log to authenticated;
create policy audit_staff_read on public.audit_log for select to authenticated
  using ((select public.is_staff()));

-- functions: nothing callable by the browser except is_staff()
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_staff() to authenticated;
