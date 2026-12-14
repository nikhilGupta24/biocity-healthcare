// STUB — future LIMS / email ingestion. Server-to-server only (verify_jwt = false, x-ingest-key header).
// POST {
//   booking_ref, external_ref, title, report_date?, status?: 'processing'|'ready',
//   patient_id?, markers?: { hba1c?|vitd?|chol?: { value, unit } }, pdf_base64?
// }
// Upserts the report on external_ref, stores the PDF at <account_id>/<report_id>.pdf and moves the
// booking to report_ready once every report on it is ready. Email parsing is not implemented yet.
import { env, HttpError, isUuid, timingSafeEqual } from '../_shared/http.ts';
import { admin, audit } from '../_shared/supabase.ts';

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const MARKERS = new Set(['hba1c', 'vitd', 'chol']);

function decodePdf(b64: string): Uint8Array {
  const bytes = Uint8Array.from(atob(b64.replace(/^data:application\/pdf;base64,/, '')), (c) => c.charCodeAt(0));
  if (bytes.length > 20 * 1024 * 1024) throw new HttpError(413, 'PDF larger than 20 MB');
  if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') throw new HttpError(400, 'pdf_base64 is not a PDF');
  return bytes;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });
  if (!timingSafeEqual(req.headers.get('x-ingest-key') ?? '', env('INGEST_API_KEY'))) return reply(401, { error: 'unauthorized' });
  try {
    // deno-lint-ignore no-explicit-any
    const b = await req.json().catch(() => null) as any;
    if (!b || typeof b.booking_ref !== 'string' || typeof b.external_ref !== 'string' || typeof b.title !== 'string') {
      throw new HttpError(400, 'booking_ref, external_ref and title are required');
    }
    if (b.source === 'email') throw new HttpError(501, 'Email ingestion is not implemented yet');

    const { data: booking } = await admin.from('bookings').select('id, account_id, booking_items(patient_id)')
      .eq('booking_ref', b.booking_ref).maybeSingle();
    if (!booking) throw new HttpError(404, 'booking not found');

    const patientIds = (booking.booking_items ?? []).map((i: { patient_id: string | null }) => i.patient_id).filter(Boolean);
    const patientId = isUuid(b.patient_id) ? b.patient_id : patientIds[0] ?? null;
    if (patientId && !patientIds.includes(patientId)) throw new HttpError(400, 'patient_id is not on this booking');

    const markers: Record<string, { value: number; unit: string }> = {};
    for (const [k, v] of Object.entries(b.markers ?? {})) {
      const m = v as { value?: unknown; unit?: unknown };
      if (MARKERS.has(k) && Number.isFinite(Number(m?.value))) markers[k] = { value: Number(m.value), unit: String(m.unit ?? '') };
    }

    const { data: existing } = await admin.from('reports').select('id, storage_path').eq('external_ref', b.external_ref).maybeSingle();
    const reportId: string = existing?.id ?? crypto.randomUUID();
    let storagePath: string | null = existing?.storage_path ?? null;
    if (b.pdf_base64) {
      storagePath = `${booking.account_id}/${reportId}.pdf`;
      const { error } = await admin.storage.from('reports').upload(storagePath, decodePdf(b.pdf_base64), { contentType: 'application/pdf', upsert: true });
      if (error) throw new Error(`upload: ${error.message}`);
    }
    const status = b.status === 'ready' && storagePath ? 'ready' : 'processing';

    const { error: upErr } = await admin.from('reports').upsert({
      id: reportId, account_id: booking.account_id, patient_id: patientId, booking_id: booking.id,
      title: b.title.slice(0, 200), report_date: /^\d{4}-\d{2}-\d{2}$/.test(b.report_date ?? '') ? b.report_date : new Date().toISOString().slice(0, 10),
      status, storage_path: storagePath, markers, external_ref: b.external_ref,
    }, { onConflict: 'id' });
    if (upErr) throw new Error(`report upsert: ${upErr.message}`);

    const { data: all } = await admin.from('reports').select('status').eq('booking_id', booking.id);
    if (all?.length && all.every((r: { status: string }) => r.status === 'ready')) {
      await admin.from('bookings').update({ status: 'report_ready' }).eq('id', booking.id).neq('status', 'cancelled');
    } else if (status === 'processing') {
      await admin.from('bookings').update({ status: 'in_lab' }).eq('id', booking.id).in('status', ['booked', 'phlebo_assigned', 'sample_collected']);
    }
    await audit('report.ingested', 'report', reportId, { booking_ref: b.booking_ref, status });
    return reply(200, { ok: true, report_id: reportId, status });
  } catch (e) {
    if (e instanceof HttpError) return reply(e.status, { error: e.message });
    console.error('ingest-report', e);
    return reply(500, { error: 'ingest failed' });
  }
});
