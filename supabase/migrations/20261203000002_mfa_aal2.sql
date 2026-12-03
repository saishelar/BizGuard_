-- Two-step verification (2FA) enforced in the database.
--
-- Supabase puts the assurance level in every login token: aal1 = password (or Google) only,
-- aal2 = a second factor (authenticator code) was also checked. These RESTRICTIVE policies are
-- combined with AND on top of the existing ones, so they can only take access away.
--
-- Viva line: "Sensitive actions require 2FA, enforced in the database."

-- Helper: true when this session may act. Once a person has turned on 2FA, their session must
-- be aal2; people without 2FA keep working at aal1.
create or replace function public.session_meets_mfa() returns boolean
language sql stable security definer set search_path = public, auth as $$
    select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
        or not exists (
            select 1 from auth.mfa_factors f
            where f.user_id = auth.uid() and f.status = 'verified'
        )
$$;
revoke all on function public.session_meets_mfa() from public;
grant execute on function public.session_meets_mfa() to authenticated;

-- 1. If you have turned on 2FA, a stolen password alone cannot read or change your business data.
create policy mfa_if_enrolled on public.business_profile as restrictive for all to authenticated
    using (public.session_meets_mfa()) with check (public.session_meets_mfa());
create policy mfa_if_enrolled on public.document as restrictive for all to authenticated
    using (public.session_meets_mfa()) with check (public.session_meets_mfa());
create policy mfa_if_enrolled on public.evidence as restrictive for all to authenticated
    using (public.session_meets_mfa()) with check (public.session_meets_mfa());
create policy mfa_if_enrolled on public.task as restrictive for all to authenticated
    using (public.session_meets_mfa()) with check (public.session_meets_mfa());

-- 2. Deleting proof is always sensitive: it needs a 2FA-verified session, for everyone.
create policy delete_requires_aal2 on public.document as restrictive for delete to authenticated
    using (coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2');
create policy delete_requires_aal2 on public.evidence as restrictive for delete to authenticated
    using (coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2');
create policy evidence_objects_delete_requires_aal2 on storage.objects as restrictive for delete to authenticated
    using (bucket_id <> 'evidence' or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2');

-- Role changes go through the API with the service role; the API requires an aal2 session for
-- them (requireAal2 middleware), so they are covered too.
