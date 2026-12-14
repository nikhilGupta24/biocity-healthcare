import { env, HttpError } from './http.ts';

const API = 'https://api.razorpay.com/v1';

// deno-lint-ignore no-explicit-any
export async function razorpay(path: string, init: { method?: 'GET' | 'POST'; body?: unknown } = {}): Promise<any> {
  const auth = btoa(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`);
  const res = await fetch(API + path, {
    method: init.method ?? 'GET',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('razorpay', init.method ?? 'GET', path, res.status, data?.error?.code, data?.error?.description);
    throw new HttpError(502, 'The payment service is unavailable right now. Please try again or choose pay at home.');
  }
  return data;
}

// deno-lint-ignore no-explicit-any
export function describeMethod(p: any): string {
  switch (p?.method) {
    case 'upi': return 'UPI';
    case 'card': return [p.card?.network, p.card?.last4 ? `•••• ${p.card.last4}` : ''].filter(Boolean).join(' ') || 'Card';
    case 'netbanking': return p.bank ? `Netbanking · ${p.bank}` : 'Netbanking';
    case 'wallet': return p.wallet ? `Wallet · ${p.wallet}` : 'Wallet';
    case 'emi': return 'Card EMI';
    default: return p?.method ? String(p.method) : 'Online';
  }
}
