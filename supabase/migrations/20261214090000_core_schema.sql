-- Biocity Healthcare — accounts, family profiles, bookings, payments and reports.
-- Money is always integer paise. Every table has RLS (see the next migration).

-- ─── helpers ───────────────────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.new_booking_ref()
returns text language sql volatile set search_path = '' as $$
  select 'BC' || upper(substr(md5(gen_random_uuid()::text), 1, 8));
$$;

-- ─── accounts ──────────────────────────────────────────────────────────────
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  phone           text unique check (phone is null or phone ~ '^[0-9]{10}$'),
  full_name       text not null default '' check (char_length(full_name) <= 80),
  email           text check (email is null or email = '' or (char_length(email) <= 120 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$')),
  consent_at      timestamptz,
  consent_version text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
comment on table public.profiles is 'One row per login (auth.users). phone = 10-digit Indian mobile without +91.';

create table public.staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null default 'staff' check (role in ('staff', 'admin')),
  created_at timestamptz not null default now()
);
comment on table public.staff is 'Lab / front-office users. Insert rows from the SQL editor or service role only.';

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff s where s.user_id = (select auth.uid()));
$$;

create table public.patients (
  id         uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.profiles (id) on delete cascade,
  full_name  text not null default '' check (char_length(full_name) <= 80),
  relation   text not null default 'Self'
             check (relation in ('Self','Spouse','Mother','Father','Son','Daughter','Brother','Sister','Grandparent','Other')),
  age        smallint check (age between 0 and 120),
  gender     text check (gender in ('female', 'male', 'other')),
  is_self    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_self = (relation = 'Self')),
  check (is_self or char_length(btrim(full_name)) >= 2)
);
create unique index patients_one_self on public.patients (account_id) where is_self;
create index patients_account on public.patients (account_id);

create table public.addresses (
  id         uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.profiles (id) on delete cascade,
  label      text not null default 'Home' check (char_length(label) <= 20),
  line1      text not null check (char_length(line1) between 3 and 120),
  line2      text not null default '' check (char_length(line2) <= 120),
  landmark   text not null default '' check (char_length(landmark) <= 80),
  city       text not null check (char_length(city) between 2 and 40),
  pincode    text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index addresses_account on public.addresses (account_id);

-- ─── catalog prices (server-side source of truth for create-order) ─────────
create table public.prices (
  item_key    text primary key check (item_key ~ '^[pt].+'),
  kind        text not null check (kind in ('package', 'test')),
  name        text not null,
  price_paise integer not null check (price_paise > 0),
  mrp_paise   integer check (mrp_paise is null or mrp_paise > 0),
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);
comment on table public.prices is 'Mirrors assets/data/catalog.json. item_key = p<package num> | t<test code>. Regenerate with supabase/scripts/prices-sql.mjs.';

-- ─── bookings ──────────────────────────────────────────────────────────────
create table public.bookings (
  id             uuid primary key default gen_random_uuid(),
  booking_ref    text not null unique default public.new_booking_ref(),
  account_id     uuid not null references public.profiles (id) on delete restrict,
  status         text not null default 'pending_payment'
                 check (status in ('pending_payment','booked','phlebo_assigned','sample_collected','in_lab','report_ready','cancelled')),
  slot_date      date not null,
  slot_window    text not null check (slot_window ~ '^[0-2][0-9]:00-[0-2][0-9]:00$'),
  address        jsonb not null,
  amount_paise   integer not null check (amount_paise >= 0),
  currency       text not null default 'INR',
  pay_mode       text not null check (pay_mode in ('online', 'at_collection')),
  payment_status text not null default 'pending'
                 check (payment_status in ('pending','paid','pay_at_collection','failed','refunded','partially_refunded')),
  coupon         text check (char_length(coupon) <= 20),
  phlebotomist   text,
  staff_notes    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index bookings_account on public.bookings (account_id, created_at desc);
create index bookings_slot on public.bookings (slot_date, slot_window) where status not in ('cancelled', 'pending_payment');

create table public.booking_items (
  id               uuid primary key default gen_random_uuid(),
  booking_id       uuid not null references public.bookings (id) on delete cascade,
  item_key         text not null,
  item_name        text not null,
  kind             text not null check (kind in ('package', 'test')),
  unit_price_paise integer not null check (unit_price_paise >= 0),
  patient_id       uuid references public.patients (id) on delete set null,
  patient_name     text not null,
  created_at       timestamptz not null default now()
);
comment on table public.booking_items is 'One row per (item, patient). Name and price are snapshots taken at booking time.';
create index booking_items_booking on public.booking_items (booking_id);

create table public.booking_events (
  id         bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  status     text not null,
  note       text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index booking_events_booking on public.booking_events (booking_id, created_at);

-- ─── payments ──────────────────────────────────────────────────────────────
create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  booking_id          uuid not null references public.bookings (id) on delete restrict,
  provider            text not null default 'razorpay',
  razorpay_order_id   text not null unique,
  razorpay_payment_id text unique,
  status              text not null default 'created'
                      check (status in ('created','authorized','captured','failed','refunded','partially_refunded')),
  amount_paise        integer not null check (amount_paise > 0),
  currency            text not null default 'INR',
  method              text,
  refunded_paise      integer not null default 0 check (refunded_paise >= 0),
  error_code          text,
  error_description   text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index payments_booking on public.payments (booking_id);

create table public.webhook_events (
  id           text primary key,
  provider     text not null default 'razorpay',
  event        text not null,
  payload      jsonb not null,
  received_at  timestamptz not null default now(),
  processed_at timestamptz
);
comment on table public.webhook_events is 'Idempotency ledger for provider webhooks (id = X-Razorpay-Event-Id).';

-- ─── reports ───────────────────────────────────────────────────────────────
create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  account_id   uuid not null references public.profiles (id) on delete restrict,
  patient_id   uuid references public.patients (id) on delete set null,
  booking_id   uuid references public.bookings (id) on delete set null,
  title        text not null check (char_length(title) <= 200),
  report_date  date not null default current_date,
  status       text not null default 'sample_collected' check (status in ('sample_collected', 'processing', 'ready')),
  storage_path text,
  markers      jsonb not null default '{}'::jsonb check (jsonb_typeof(markers) = 'object'),
  external_ref text unique,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (status <> 'ready' or storage_path is not null)
);
comment on column public.reports.storage_path is 'Object path inside the private "reports" bucket: <account_id>/<report_id>.pdf';
comment on column public.reports.markers is 'Trend values, e.g. {"hba1c":{"value":5.6,"unit":"%"},"vitd":{...},"chol":{...}}';
create index reports_account on public.reports (account_id, report_date desc);
create index reports_booking on public.reports (booking_id);

-- ─── audit ─────────────────────────────────────────────────────────────────
create table public.audit_log (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  actor     uuid,
  action    text not null,
  entity    text,
  entity_id text,
  detail    jsonb not null default '{}'::jsonb
);
create index audit_log_entity on public.audit_log (entity, entity_id);

-- ─── triggers ──────────────────────────────────────────────────────────────
create trigger profiles_touch  before update on public.profiles  for each row execute function public.touch_updated_at();
create trigger patients_touch  before update on public.patients  for each row execute function public.touch_updated_at();
create trigger addresses_touch before update on public.addresses for each row execute function public.touch_updated_at();
create trigger bookings_touch  before update on public.bookings  for each row execute function public.touch_updated_at();
create trigger payments_touch  before update on public.payments  for each row execute function public.touch_updated_at();
create trigger reports_touch   before update on public.reports   for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, phone)
  values (new.id, nullif(right(regexp_replace(coalesce(new.phone, ''), '\D', '', 'g'), 10), ''))
  on conflict (id) do nothing;
  insert into public.patients (account_id, relation, is_self)
  values (new.id, 'Self', true)
  on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.patients_limit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.patients p where p.account_id = new.account_id) >= 8 then
    raise exception 'You can add up to 8 family members.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger patients_limit before insert on public.patients
  for each row execute function public.patients_limit();

create or replace function public.sync_self_name()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set full_name = new.full_name
  where id = new.account_id and full_name is distinct from new.full_name;
  return new;
end $$;
create trigger patients_sync_self_name after update of full_name on public.patients
  for each row when (new.is_self) execute function public.sync_self_name();

create or replace function public.log_booking_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'pending_payment' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    insert into public.booking_events (booking_id, status, created_by) values (new.id, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger bookings_status_event after insert or update of status on public.bookings
  for each row execute function public.log_booking_status();
