/* ═══ BIOCITY — public runtime config (every page, loaded before site.js) ═══
   Only publishable values belong here. Secrets live in Supabase Edge Function env vars.
   Leave the keys empty to run the clickable demo (localStorage, OTP 123456, simulated payments).
   Go-live steps: docs/GO_LIVE_ACCOUNTS_PAYMENTS.md */
(function(){
'use strict';
const C={
  SUPABASE_URL:'',            // https://<project-ref>.supabase.co — Supabase → Project Settings → API
  SUPABASE_ANON_KEY:'',       // "anon" / publishable key from the same screen (safe in the browser; RLS protects data)
  RAZORPAY_KEY_ID:'',         // rzp_test_… while testing, rzp_live_… at launch — Razorpay Dashboard → API Keys
  TURNSTILE_SITE_KEY:'',      // optional Cloudflare Turnstile site key (bot check before sending an OTP)
  OTP_CHANNEL:'whatsapp',     // 'whatsapp' | 'sms' — wording only; delivery is chosen by the send-otp-hook (OTP_DELIVERY)
  SUPPORT_PHONE:'+918860606141',
  SUPPORT_WHATSAPP:'918860606141',
  BRAND_NAME:'Biocity Healthcare',
  BRAND_COLOR:'#059669',
  SLOT_START_HOUR:6,
  SLOT_END_HOUR:22,
  SLOT_HOURS:2,
  BOOKING_DAYS:7,
  DEMO_MODE:false
};
C.DEMO_MODE=!(C.SUPABASE_URL&&C.SUPABASE_ANON_KEY&&C.RAZORPAY_KEY_ID);
window.BIOCITY_CONFIG=Object.freeze(C);
})();
