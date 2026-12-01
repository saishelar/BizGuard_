-- Private bucket for evidence documents (NFR3: never public; downloaded only through authorised requests).
-- Objects are stored as <org_id>/<uuid>-<filename>; the first folder must match the user's organisation.

insert into storage.buckets (id, name, public, file_size_limit)
values ('evidence', 'evidence', false, 10485760)  -- 10 MB per file
on conflict (id) do nothing;

create policy evidence_objects_select on storage.objects for select to authenticated
    using (bucket_id = 'evidence'
           and (storage.foldername(name))[1] = public.current_org_id()::text);

create policy evidence_objects_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'evidence'
                and (storage.foldername(name))[1] = public.current_org_id()::text);

create policy evidence_objects_delete on storage.objects for delete to authenticated
    using (bucket_id = 'evidence'
           and (storage.foldername(name))[1] = public.current_org_id()::text
           and public.current_app_role() in ('OWNER', 'COMPLIANCE_MANAGER'));
