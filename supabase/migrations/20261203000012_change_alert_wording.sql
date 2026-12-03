-- Change alerts: end the change reason with a full stop before the follow-up sentence.
create or replace function public.notify_licence_requirement_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if new.previous_id is null then
        return new;
    end if;
    insert into public.notification (org_id, kind, title, body, link, severity, dedupe_key)
    select distinct ol.org_id, 'REQUIREMENT_CHANGED',
           left('Updated: ' || new.name, 200),
           left(coalesce('What changed: ' || rtrim(new.change_reason, '. ') || '.', 'BizGuard published a new version of this requirement.')
                || ' Check the details and the official source before acting.', 1000),
           '/app/licences/r/' || new.code,
           'warning',
           'req:' || new.code || ':v' || new.version
    from public.org_licence ol
    where ol.requirement_code = new.code and ol.archived_at is null
    on conflict (org_id, dedupe_key) do nothing;
    return new;
end $$;
