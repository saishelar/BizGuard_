-- Row-level security: each signed-in user reads and writes only their own organisation's rows.
-- The Express API calls Supabase with the user's own token, so these policies apply to API calls too.
-- Only server-side admin tasks (registration, seeding) use the service-role key, which bypasses RLS.

-- Helpers. SECURITY DEFINER so they can read app_user without recursing into its own policy.
create or replace function public.current_org_id() returns bigint
language sql stable security definer set search_path = public as $$
    select org_id from public.app_user where user_id = auth.uid() and active
$$;

create or replace function public.current_app_role() returns text
language sql stable security definer set search_path = public as $$
    select role from public.app_user where user_id = auth.uid() and active
$$;

revoke all on function public.current_org_id() from public;
revoke all on function public.current_app_role() from public;
grant execute on function public.current_org_id() to authenticated;
grant execute on function public.current_app_role() to authenticated;

alter table public.organization       enable row level security;
alter table public.app_user           enable row level security;
alter table public.business_profile   enable row level security;
alter table public.framework          enable row level security;
alter table public.applicability_rule enable row level security;
alter table public.requirement        enable row level security;
alter table public.evidence_type      enable row level security;
alter table public.document           enable row level security;
alter table public.evidence           enable row level security;
alter table public.task               enable row level security;
alter table public.audit_log          enable row level security;
alter table public.readiness_snapshot enable row level security;

-- ---------- Organisation and users ----------
create policy org_select on public.organization for select to authenticated
    using (org_id = public.current_org_id());
create policy org_update on public.organization for update to authenticated
    using (org_id = public.current_org_id() and public.current_app_role() = 'OWNER');

create policy user_select on public.app_user for select to authenticated
    using (org_id = public.current_org_id());
-- Adding users and changing roles goes through the API with the service role.

-- ---------- Business profile: everyone in the org reads, Owner and Compliance Manager write ----------
create policy profile_select on public.business_profile for select to authenticated
    using (org_id = public.current_org_id());
create policy profile_insert on public.business_profile for insert to authenticated
    with check (org_id = public.current_org_id()
                and public.current_app_role() in ('OWNER', 'COMPLIANCE_MANAGER'));
create policy profile_update on public.business_profile for update to authenticated
    using (org_id = public.current_org_id()
           and public.current_app_role() in ('OWNER', 'COMPLIANCE_MANAGER'))
    with check (org_id = public.current_org_id());

-- ---------- Shared library: every signed-in user reads, only Admin writes ----------
create policy framework_read on public.framework for select to authenticated using (true);
create policy framework_admin on public.framework for all to authenticated
    using (public.current_app_role() = 'ADMIN') with check (public.current_app_role() = 'ADMIN');

create policy rule_read on public.applicability_rule for select to authenticated using (true);
create policy rule_admin on public.applicability_rule for all to authenticated
    using (public.current_app_role() = 'ADMIN') with check (public.current_app_role() = 'ADMIN');

create policy requirement_read on public.requirement for select to authenticated using (true);
create policy requirement_admin on public.requirement for all to authenticated
    using (public.current_app_role() = 'ADMIN') with check (public.current_app_role() = 'ADMIN');

create policy evidence_type_read on public.evidence_type for select to authenticated using (true);
create policy evidence_type_admin on public.evidence_type for all to authenticated
    using (public.current_app_role() = 'ADMIN') with check (public.current_app_role() = 'ADMIN');

-- ---------- Tenant data: same-org only ----------
create policy document_rw on public.document for all to authenticated
    using (org_id = public.current_org_id())
    with check (org_id = public.current_org_id() and uploaded_by = auth.uid());

create policy evidence_rw on public.evidence for all to authenticated
    using (org_id = public.current_org_id())
    with check (org_id = public.current_org_id());

create policy task_rw on public.task for all to authenticated
    using (org_id = public.current_org_id())
    with check (org_id = public.current_org_id());

-- Audit log: append and read only, never update or delete.
create policy audit_select on public.audit_log for select to authenticated
    using (org_id = public.current_org_id());
create policy audit_insert on public.audit_log for insert to authenticated
    with check (org_id = public.current_org_id() and user_id = auth.uid());

create policy snapshot_select on public.readiness_snapshot for select to authenticated
    using (org_id = public.current_org_id());
create policy snapshot_insert on public.readiness_snapshot for insert to authenticated
    with check (org_id = public.current_org_id());
