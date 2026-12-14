-- Private bucket for report PDFs. Object path: <account_id>/<report_id>.pdf
-- Patients normally get a short-lived signed URL from the report-download function; the
-- owner policy below also lets supabase-js createSignedUrl work directly for ready reports.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', false, 20971520, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "reports: owner can read ready reports" on storage.objects for select to authenticated
  using (
    bucket_id = 'reports'
    and exists (
      select 1 from public.reports r
      where r.storage_path = objects.name
        and r.account_id = (select auth.uid())
        and r.status = 'ready'
    )
  );

create policy "reports: staff can read" on storage.objects for select to authenticated
  using (bucket_id = 'reports' and (select public.is_staff()));

create policy "reports: staff can upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'reports' and (select public.is_staff()));

create policy "reports: staff can replace" on storage.objects for update to authenticated
  using (bucket_id = 'reports' and (select public.is_staff()))
  with check (bucket_id = 'reports' and (select public.is_staff()));
