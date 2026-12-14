// Razorpay → Supabase. Dashboard → Webhooks → URL https://<ref>.supabase.co/functions/v1/razorpay-webhook
// Events: payment.captured, payment.failed, refund.processed. Deployed with verify_jwt = false.
// X-Razorpay-Signature = HMAC_SHA256(raw body, webhook secret). Idempotent via public.webhook_events.
import { env, hmacSha256Hex, sha256Hex, timingSafeEqual } from '../_shared/http.ts';
import { admin } from '../_shared/supabase.ts';
import { describeMethod } from '../_shared/razorpay.ts';

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function rpc(fn: string, args: Record<string, unknown>) {
  const { data, error } = await admin.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  const outcome = (Array.isArray(data) ? data[0] : data)?.outcome;
  if (outcome === 'amount_mismatch' || outcome === 'unknown_order') console.warn(fn, outcome, args.p_order_id);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });
  const raw = await req.text();
  const expected = await hmacSha256Hex(env('RAZORPAY_WEBHOOK_SECRET'), raw);
  if (!timingSafeEqual(expected, req.headers.get('x-razorpay-signature') ?? '')) return reply(401, { error: 'invalid signature' });

  // deno-lint-ignore no-explicit-any
  let evt: any;
  try {
    evt = JSON.parse(raw);
  } catch {
    return reply(400, { error: 'invalid json' });
  }
  const eventId = req.headers.get('x-razorpay-event-id') || `sha256:${await sha256Hex(raw)}`;

  const { error: dupErr } = await admin.from('webhook_events').insert({ id: eventId, event: String(evt.event ?? ''), payload: evt });
  if (dupErr) {
    if (dupErr.code === '23505') return reply(200, { ok: true, duplicate: true });
    console.error('webhook_events insert failed', dupErr.message);
    return reply(500, { error: 'storage' });
  }

  try {
    const payment = evt.payload?.payment?.entity;
    switch (evt.event) {
      case 'payment.captured':
        if (payment?.order_id) {
          await rpc('mark_payment_paid', {
            p_order_id: payment.order_id, p_payment_id: payment.id, p_method: describeMethod(payment),
            p_amount_paise: payment.amount, p_status: 'captured', p_source: 'webhook',
          });
        }
        break;
      case 'payment.failed':
        if (payment?.order_id) {
          await rpc('mark_payment_failed', {
            p_order_id: payment.order_id, p_payment_id: payment.id,
            p_code: payment.error_code ?? null, p_description: payment.error_description ?? null,
          });
        }
        break;
      case 'refund.processed': {
        const refund = evt.payload?.refund?.entity;
        if (refund?.payment_id) {
          await rpc('record_refund', {
            p_payment_id: refund.payment_id, p_refund_id: refund.id, p_amount_paise: refund.amount,
            p_total_refunded: typeof payment?.amount_refunded === 'number' ? payment.amount_refunded : null,
          });
        }
        break;
      }
      default:
        break;
    }
    await admin.from('webhook_events').update({ processed_at: new Date().toISOString() }).eq('id', eventId);
    return reply(200, { ok: true });
  } catch (e) {
    console.error('webhook processing failed', evt.event, e);
    await admin.from('webhook_events').delete().eq('id', eventId);
    return reply(500, { error: 'processing failed' });
  }
});
