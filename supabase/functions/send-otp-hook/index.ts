// Supabase Auth "Send SMS" hook (Auth → Hooks → Send SMS → HTTPS → this function's URL).
// Supabase generates the OTP; this function only delivers it, via WhatsApp and/or MSG91 SMS (DLT).
// OTP_DELIVERY: 'sms' | 'whatsapp' | 'whatsapp,sms' (try in order, fall back on failure).
// Deployed with verify_jwt = false; requests are authenticated with the Standard Webhooks signature.
import { Webhook } from 'https://esm.sh/standardwebhooks@1.0.0';
import { env } from '../_shared/http.ts';

type Payload = { user: { id: string; phone: string }; sms: { otp: string } };

const fail = (status: number, message: string) =>
  new Response(JSON.stringify({ error: { http_code: status, message } }), { status, headers: { 'Content-Type': 'application/json' } });

async function sendSms(phone: string, otp: string) {
  const body: Record<string, unknown> = {
    template_id: env('MSG91_TEMPLATE_ID'),
    short_url: '0',
    recipients: [{ mobiles: phone, [Deno.env.get('MSG91_OTP_VAR') || 'otp']: otp }],
  };
  const sender = Deno.env.get('MSG91_SENDER_ID');
  if (sender) body.sender = sender;
  const res = await fetch('https://control.msg91.com/api/v5/flow', {
    method: 'POST',
    headers: { authkey: env('MSG91_AUTH_KEY'), 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.type === 'error') throw new Error(`msg91 ${res.status} ${data.message ?? ''}`);
}

async function sendWhatsApp(phone: string, otp: string) {
  const components: unknown[] = [{ type: 'body', parameters: [{ type: 'text', text: otp }] }];
  if ((Deno.env.get('WA_TEMPLATE_HAS_BUTTON') ?? 'true') === 'true') {
    components.push({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: otp }] });
  }
  const version = Deno.env.get('WA_GRAPH_VERSION') || 'v21.0';
  const res = await fetch(`https://graph.facebook.com/${version}/${env('WA_PHONE_NUMBER_ID')}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('WA_ACCESS_TOKEN')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: phone,
      type: 'template',
      template: { name: env('WA_TEMPLATE_NAME'), language: { code: Deno.env.get('WA_TEMPLATE_LANG') || 'en' }, components },
    }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(`whatsapp ${res.status} ${data?.error?.message ?? ''}`);
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return fail(405, 'Method not allowed');
  const raw = await req.text();
  let payload: Payload;
  try {
    const wh = new Webhook(env('SEND_SMS_HOOK_SECRET').replace(/^v1,whsec_/, ''));
    payload = wh.verify(raw, Object.fromEntries(req.headers)) as Payload;
  } catch (e) {
    console.error('send-otp-hook: bad signature', e instanceof Error ? e.message : e);
    return fail(401, 'Invalid signature');
  }

  const phone = String(payload.user?.phone ?? '').replace(/\D/g, '');
  const otp = String(payload.sms?.otp ?? '');
  if (!/^91[6-9]\d{9}$/.test(phone)) return fail(400, 'Only Indian mobile numbers are supported.');
  if (!/^\d{4,8}$/.test(otp)) return fail(400, 'Invalid OTP payload');

  const channels = (Deno.env.get('OTP_DELIVERY') || 'sms').split(',').map((s) => s.trim()).filter(Boolean);
  const errors: string[] = [];
  for (const ch of channels) {
    try {
      if (ch === 'whatsapp') await sendWhatsApp(phone, otp);
      else if (ch === 'sms') await sendSms(phone, otp);
      else throw new Error(`unknown channel ${ch}`);
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  console.error('send-otp-hook: delivery failed', `…${phone.slice(-4)}`, errors.join(' | '));
  return fail(502, 'We couldn’t send the code right now. Please try again in a minute.');
});
