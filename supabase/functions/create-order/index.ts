// POST { items:[{key, patient_ids[]}], slot_date, slot_window, pay_mode, address_id | address, coupon?, booking_id? }
// Recomputes the amount from public.prices (paise) inside place_booking(), then for online
// payments creates a Razorpay Order and returns what Checkout.js needs.
import { env, handle, HttpError, isUuid, json } from '../_shared/http.ts';
import { admin, requireUser } from '../_shared/supabase.ts';
import { razorpay } from '../_shared/razorpay.ts';

const SLOT_START = 6, SLOT_END = 22, SLOT_HOURS = 2, BOOKING_DAYS = 7, LEAD_MINUTES = 120;
const IST_OFFSET_MIN = 330;

function istNow() {
  const n = new Date(Date.now() + IST_OFFSET_MIN * 60_000);
  return { date: n.toISOString().slice(0, 10), minutes: n.getUTCHours() * 60 + n.getUTCMinutes() };
}
function addDays(ymd: string, days: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function checkSlot(date: unknown, window: unknown): { date: string; window: string } {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'Please pick a collection date.');
  const m = typeof window === 'string' ? window.match(/^(\d{2}):00-(\d{2}):00$/) : null;
  if (!m) throw new HttpError(400, 'Please pick a collection time slot.');
  const start = +m[1], end = +m[2];
  if (start < SLOT_START || end > SLOT_END || end - start !== SLOT_HOURS || (start - SLOT_START) % SLOT_HOURS) {
    throw new HttpError(400, 'That time slot isn’t offered.');
  }
  const now = istNow();
  if (date < now.date || date > addDays(now.date, BOOKING_DAYS - 1)) throw new HttpError(400, 'Please pick a date within the next 7 days.');
  if (date === now.date && start * 60 <= now.minutes + LEAD_MINUTES) {
    throw new HttpError(409, 'That slot is no longer available — please pick another.');
  }
  return { date, window: window as string };
}

const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

async function resolveAddress(accountId: string, body: Record<string, unknown>) {
  if (body.address_id !== undefined) {
    if (!isUuid(body.address_id)) throw new HttpError(400, 'Please choose a collection address.');
    const { data } = await admin.from('addresses').select('label,line1,line2,landmark,city,pincode')
      .eq('id', body.address_id).eq('account_id', accountId).maybeSingle();
    if (!data) throw new HttpError(400, 'Please choose a collection address.');
    return data;
  }
  const a = (body.address ?? {}) as Record<string, unknown>;
  const out = {
    label: clean(a.label, 20) || 'Home', line1: clean(a.line1, 120), line2: clean(a.line2, 120),
    landmark: clean(a.landmark, 80), city: clean(a.city, 40), pincode: clean(a.pincode, 6),
  };
  if (out.line1.length < 3 || out.line2.length < 3 || out.city.length < 2) throw new HttpError(400, 'Please complete the collection address.');
  if (!/^[1-9]\d{5}$/.test(out.pincode)) throw new HttpError(400, 'Please enter a valid 6-digit pincode.');
  return out;
}

Deno.serve(handle(async (req) => {
  const user = await requireUser(req);
  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || !Array.isArray(body.items) || !body.items.length) throw new HttpError(400, 'Your cart is empty.');
  if (body.items.length > 25) throw new HttpError(400, 'Please book at most 25 tests at a time.');

  const payMode = body.pay_mode === 'online' || body.pay_mode === 'at_collection' ? body.pay_mode : null;
  if (!payMode) throw new HttpError(400, 'Choose how you would like to pay.');
  const slot = checkSlot(body.slot_date, body.slot_window);
  const address = await resolveAddress(user.id, body);
  const items = (body.items as Record<string, unknown>[]).map((i) => {
    const ids = Array.isArray(i?.patient_ids) ? i.patient_ids : [];
    if (!ids.length || ids.length > 8 || !ids.every(isUuid)) throw new HttpError(400, 'Choose who each test is for.');
    return { key: clean(i.key, 120), patient_ids: ids };
  });

  const { data, error } = await admin.rpc('place_booking', {
    p_account: user.id,
    p_items: items,
    p_slot_date: slot.date,
    p_slot_window: slot.window,
    p_address: address,
    p_pay_mode: payMode,
    p_coupon: body.coupon ? clean(body.coupon, 20).toUpperCase() : null,
    p_booking_id: isUuid(body.booking_id) ? body.booking_id : null,
  });
  if (error) {
    if (error.code === 'P0001') throw new HttpError(400, error.message);
    throw error;
  }
  const row = (Array.isArray(data) ? data[0] : data) as { booking_id: string; booking_ref: string; amount_paise: number };
  const base = { booking_id: row.booking_id, booking_ref: row.booking_ref, amount_paise: row.amount_paise, currency: 'INR', pay_mode: payMode };
  if (payMode === 'at_collection') return json(req, { ...base, razorpay: null });

  if (row.amount_paise < 100) throw new HttpError(400, 'This amount is too small to pay online — please choose pay at home.');
  const order = await razorpay('/orders', {
    method: 'POST',
    body: {
      amount: row.amount_paise,
      currency: 'INR',
      receipt: row.booking_ref,
      notes: { booking_id: row.booking_id, booking_ref: row.booking_ref },
    },
  });
  const { error: payErr } = await admin.from('payments').insert({
    booking_id: row.booking_id, razorpay_order_id: order.id, amount_paise: order.amount, currency: order.currency, status: 'created',
  });
  if (payErr) throw payErr;

  return json(req, {
    ...base,
    razorpay: { order_id: order.id, key_id: env('RAZORPAY_KEY_ID'), amount: order.amount, currency: order.currency },
  });
}));
