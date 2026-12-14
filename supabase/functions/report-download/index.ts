// POST { report_id, download? } → { url, expires_in }
// Ownership is checked server-side; the PDF stays in the private "reports" bucket and is served
// through a short-lived signed URL. Every access is written to audit_log.
import { handle, HttpError, isUuid, json } from '../_shared/http.ts';
import { admin, audit, isStaff, requireUser } from '../_shared/supabase.ts';

Deno.serve(handle(async (req) => {
  const user = await requireUser(req);
  const body = await req.json().catch(() => ({})) as { report_id?: unknown; download?: unknown };
  if (!isUuid(body.report_id)) throw new HttpError(400, 'Report not found.');

  const { data: r } = await admin.from('reports')
    .select('id, account_id, status, storage_path, title, report_date')
    .eq('id', body.report_id).maybeSingle();
  if (!r || (r.account_id !== user.id && !(await isStaff(user.id)))) throw new HttpError(404, 'Report not found.');
  if (r.status !== 'ready' || !r.storage_path) throw new HttpError(409, 'This report isn’t ready yet.');

  const ttl = Math.min(Math.max(Number(Deno.env.get('REPORT_URL_TTL_SECONDS') ?? 120), 30), 600);
  const fileName = `${r.title} ${r.report_date}`.replace(/[^\w-]+/g, '-') + '.pdf';
  const { data, error } = await admin.storage.from('reports')
    .createSignedUrl(r.storage_path, ttl, body.download ? { download: fileName } : undefined);
  if (error || !data) throw new HttpError(404, 'This report file is missing. Please contact us.');

  await audit(body.download ? 'report.download' : 'report.view', 'report', r.id, {}, user.id);
  return json(req, { url: data.signedUrl, expires_in: ttl });
}));
