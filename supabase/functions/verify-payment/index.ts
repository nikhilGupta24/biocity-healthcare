// POST { booking_id, razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Called by the browser after Checkout.js succeeds. Signature = HMAC_SHA256(order_id|payment_id, key_secret).
// Idempotent — the razorpay-webhook may already have marked the booking paid.
import { env, handle, hmacSha256Hex, HttpError, isUuid, json, timingSafeEqual } from '../_shared/http.ts';
import { admin, audit, requireUser } from '../_shared/supabase.ts';
import { describeMethod, razorpay } from '../_shared/razorpay.ts';

Deno.serve(handle(async (req) => {
  const user = await requireUser(req);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const orderId = String(b.razorpay_order_id ?? ''), paymentId = String(b.razorpay_payment_id ?? ''), signature = String(b.razorpay_signature ?? '');
  if (!/^order_\w+$/.test(orderId) || !/^pay_\w+$/.test(paymentId) || !/^[a-f0-9]{64}$/.test(signature)) {
    throw new HttpError(400, 'Payment details are missing.');
  }

  const { data: pay } = await admin.from('payments')
    .select('id, booking_id, amount_paise, bookings!inner(account_id, booking_ref)')
    .eq('razorpay_order_id', orderId).maybeSingle();
  // deno-lint-ignore no-explicit-any
  const booking = (pay as any)?.bookings as { account_id: string; booking_ref: string } | undefined;
  if (!pay || !booking || booking.account_id !== user.id || (isUuid(b.booking_id) && pay.booking_id !== b.booking_id)) {
    throw new HttpError(404, 'Booking not found.');
  }

  const expected = await hmacSha256Hex(env('RAZORPAY_KEY_SECRET'), `${orderId}|${paymentId}`);
  if (!timingSafeEqual(expected, signature)) {
    await audit('payment.signature_mismatch', 'booking', pay.booking_id, { order_id: orderId, payment_id: paymentId }, user.id);
    throw new HttpError(400, 'We couldn’t verify this payment. If money was debited, it will be refunded automatically.');
  }

  let method: string | null = null, status: 'authorized' | 'captured' = 'authorized', amount: number | null = null;
  try {
    const p = await razorpay(`/payments/${encodeURIComponent(paymentId)}`);
    if (p.order_id !== orderId) throw new HttpError(400, 'This payment belongs to a different order.');
    method = describeMethod(p);
    status = p.status === 'captured' ? 'captured' : 'authorized';
    amount = p.amount;
  } catch (e) {
    if (e instanceof HttpError && e.status === 400) throw e;
    console.warn('payment fetch failed, relying on the verified signature', e);
  }

  const { data, error } = await admin.rpc('mark_payment_paid', {
    p_order_id: orderId, p_payment_id: paymentId, p_method: method, p_amount_paise: amount, p_status: status, p_source: 'verify',
  });
  if (error) throw error;
  const outcome = (Array.isArray(data) ? data[0] : data)?.outcome;
  if (outcome !== 'paid' && outcome !== 'already_paid') {
    throw new HttpError(409, 'We couldn’t match this payment to your booking. Our team has been alerted — please contact us.');
  }
  return json(req, { ok: true, booking_ref: booking.booking_ref, status: 'paid' });
}));
