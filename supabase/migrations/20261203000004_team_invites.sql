-- Team invites, read-only consultants and CA verification.
--
-- Sign-up creates a business owner. Everyone else (compliance manager, employee, CA / consultant)
-- joins an existing business through an invite link from its owner, so access to a business is
-- always granted by that business. A CA's claim to be a CA grants nothing by itself; a BizGuard
-- admin can mark a consultant as a verified CA after checking their ICAI membership number.

-- ---------- Invitations ----------
-- Only a SHA-256 hash of the invite token is stored: a database leak does not reveal usable links.
create table public.invitation (
    invite_id    uuid primary key default gen_random_uuid(),
    org_id       bigint not null references public.organization (org_id) on delete cascade,
    email        text not null check (email = lower(email) and length(email) between 3 and 254),
    role         text not null check (role in ('COMPLIANCE_MANAGER', 'EMPLOYEE', 'CONSULTANT')),
    token_hash   text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
    invited_by   uuid not null references public.app_user (user_id),
    created_at   timestamptz not null default now(),
    expires_at   timestamptz not null default now() + interval '7 days',
    accepted_at  timestamptz,
    accepted_by  uuid references auth.users (id),
    revoked_at   timestamptz
);
create index idx_invitation_org on public.invitation (org_id);

alter table public.invitation enable row level security;

-- Owners see and manage their own business's invites. Accepting an invite is done by the API
-- with the service role (like registration), after checking the token, expiry and email.
create policy invitation_select on public.invitation for select to authenticated
    using (org_id = public.current_org_id() and public.current_app_role() = 'OWNER');
create policy invitation_insert on public.invitation for insert to authenticated
    with check (org_id = public.current_org_id() and public.current_app_role() = 'OWNER'
                and invited_by = auth.uid() and accepted_at is null and revoked_at is null
                and public.session_meets_mfa());
-- Owners may only revoke (set revoked_at); other columns are fixed by the trigger below.
create policy invitation_revoke on public.invitation for update to authenticated
    using (org_id = public.current_org_id() and public.current_app_role() = 'OWNER' and public.session_meets_mfa())
    with check (org_id = public.current_org_id());

create or replace function public.invitation_guard() returns trigger
language plpgsql as $$
begin
    -- The service role (API) may accept; signed-in users may only revoke a pending invite.
    if auth.role() = 'authenticated' then
        if new.invite_id <> old.invite_id or new.org_id <> old.org_id or new.email <> old.email
           or new.role <> old.role or new.token_hash <> old.token_hash or new.invited_by <> old.invited_by
           or new.expires_at <> old.expires_at or new.accepted_at is distinct from old.accepted_at
           or new.accepted_by is distinct from old.accepted_by or old.accepted_at is not null
           or new.revoked_at is null then
            raise exception 'Only pending invites can be revoked';
        end if;
    end if;
    return new;
end $$;
create trigger invitation_guard before update on public.invitation
    for each row execute function public.invitation_guard();

-- ---------- CA verification on the account row ----------
alter table public.app_user
    add column icai_membership_no text check (icai_membership_no is null or icai_membership_no ~ '^[0-9]{6}$'),
    add column ca_verification   text not null default 'none' check (ca_verification in ('none', 'pending', 'verified', 'rejected')),
    add column ca_submitted_at   timestamptz,
    add column ca_reviewed_at    timestamptz,
    add column ca_reviewed_by    uuid references public.app_user (user_id);

-- A consultant submits their ICAI membership number for review (their own row only).
create or replace function public.submit_ca_membership(p_membership_no text) returns void
language plpgsql security definer set search_path = public as $$
begin
    if public.current_app_role() is distinct from 'CONSULTANT' then
        raise exception 'Only consultants can submit a membership number' using errcode = '42501';
    end if;
    if p_membership_no is null or p_membership_no !~ '^[0-9]{6}$' then
        raise exception 'Enter the 6-digit ICAI membership number' using errcode = '22023';
    end if;
    update public.app_user
       set icai_membership_no = p_membership_no, ca_verification = 'pending',
           ca_submitted_at = now(), ca_reviewed_at = null, ca_reviewed_by = null
     where user_id = auth.uid();
end $$;

-- BizGuard admins list consultants waiting for review (across businesses).
create or replace function public.pending_ca_reviews()
returns table (user_id uuid, name text, org_name text, membership_no text, status text, submitted_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
    if public.current_app_role() is distinct from 'ADMIN' then
        raise exception 'Admins only' using errcode = '42501';
    end if;
    return query
        select u.user_id, u.name, o.name, u.icai_membership_no, u.ca_verification, u.ca_submitted_at
          from public.app_user u join public.organization o on o.org_id = u.org_id
         where u.role = 'CONSULTANT' and u.active and u.ca_verification = 'pending'
         order by u.ca_submitted_at;
end $$;

-- An admin marks a consultant as a verified CA (or rejects). Needs 2FA if the admin has it on.
create or replace function public.review_ca_membership(p_user_id uuid, p_decision text) returns void
language plpgsql security definer set search_path = public as $$
declare v_admin_org bigint;
begin
    if public.current_app_role() is distinct from 'ADMIN' then
        raise exception 'Admins only' using errcode = '42501';
    end if;
    if not public.session_meets_mfa() then
        raise exception 'Confirm a two-step verification code first' using errcode = '42501';
    end if;
    if p_decision not in ('verified', 'rejected') then
        raise exception 'Unknown decision' using errcode = '22023';
    end if;
    update public.app_user
       set ca_verification = p_decision, ca_reviewed_at = now(), ca_reviewed_by = auth.uid()
     where user_id = p_user_id and role = 'CONSULTANT' and icai_membership_no is not null;
    if not found then
        raise exception 'No consultant with a membership number to review' using errcode = 'P0002';
    end if;
    v_admin_org := public.current_org_id();
    insert into public.audit_log (org_id, user_id, action, entity, entity_id)
    values (v_admin_org, auth.uid(), 'CA_' || upper(p_decision), 'app_user', p_user_id::text);
end $$;

-- An owner removes a teammate: the account row is deactivated (history stays), never the owner.
create or replace function public.deactivate_member(p_user_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
    if public.current_app_role() is distinct from 'OWNER' then
        raise exception 'Only the business owner can remove people' using errcode = '42501';
    end if;
    if not public.session_meets_mfa() then
        raise exception 'Confirm a two-step verification code first' using errcode = '42501';
    end if;
    update public.app_user
       set active = false
     where user_id = p_user_id and org_id = public.current_org_id() and role <> 'OWNER' and user_id <> auth.uid();
    if not found then
        raise exception 'That person is not on your team' using errcode = 'P0002';
    end if;
    insert into public.audit_log (org_id, user_id, action, entity, entity_id)
    values (public.current_org_id(), auth.uid(), 'MEMBER_REMOVED', 'app_user', p_user_id::text);
end $$;

revoke all on function public.submit_ca_membership(text) from public;
revoke all on function public.pending_ca_reviews() from public;
revoke all on function public.review_ca_membership(uuid, text) from public;
revoke all on function public.deactivate_member(uuid) from public;
grant execute on function public.submit_ca_membership(text) to authenticated;
grant execute on function public.pending_ca_reviews() to authenticated;
grant execute on function public.review_ca_membership(uuid, text) to authenticated;
grant execute on function public.deactivate_member(uuid) to authenticated;

-- ---------- Consultants are read-only ----------
-- Restrictive policies are ANDed with the existing ones: consultants can read their client's
-- data but never write it, even by calling the database directly with their own token.
create policy consultant_read_only on public.business_profile as restrictive for insert to authenticated
    with check (public.current_app_role() is distinct from 'CONSULTANT');
create policy consultant_read_only_upd on public.business_profile as restrictive for update to authenticated
    using (public.current_app_role() is distinct from 'CONSULTANT');
create policy consultant_read_only on public.document as restrictive for insert to authenticated
    with check (public.current_app_role() is distinct from 'CONSULTANT');
create policy consultant_read_only_upd on public.document as restrictive for update to authenticated
    using (public.current_app_role() is distinct from 'CONSULTANT');
create policy consultant_read_only_del on public.document as restrictive for delete to authenticated
    using (public.current_app_role() is distinct from 'CONSULTANT');
create policy consultant_read_only on public.evidence as restrictive for insert to authenticated
    with check (public.current_app_role() is distinct from 'CONSULTANT');
create policy consultant_read_only_upd on public.evidence as restrictive for update to authenticated
    using (public.current_app_role() is distinct from 'CONSULTANT');
create policy consultant_read_only_del on public.evidence as restrictive for delete to authenticated
    using (public.current_app_role() is distinct from 'CONSULTANT');
create policy consultant_read_only on public.task as restrictive for insert to authenticated
    with check (public.current_app_role() is distinct from 'CONSULTANT');
create policy consultant_read_only_upd on public.task as restrictive for update to authenticated
    using (public.current_app_role() is distinct from 'CONSULTANT');
create policy consultant_read_only_del on public.task as restrictive for delete to authenticated
    using (public.current_app_role() is distinct from 'CONSULTANT');
create policy evidence_objects_consultant_read_only on storage.objects as restrictive for insert to authenticated
    with check (bucket_id <> 'evidence' or public.current_app_role() is distinct from 'CONSULTANT');
create policy evidence_objects_consultant_no_delete on storage.objects as restrictive for delete to authenticated
    using (bucket_id <> 'evidence' or public.current_app_role() is distinct from 'CONSULTANT');
