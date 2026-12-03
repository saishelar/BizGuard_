-- Follow-up to ...0028 for fresh databases. Migrations run before seed.sql, so on a new database
-- rule R2 does not exist yet when ...0028 runs, and seed.sql would then insert the old
-- companies-and-LLPs version. Insert the widened rule here if it is missing (seed.sql skips existing
-- rows), and upgrade any version 1 row that is still there. Same values as ...0028.
insert into public.applicability_rule (rule_code, framework_id, field, operator, value, result, reason_text, source_url, version)
select 'R2', f.framework_id, 'legal_structure', 'in',
       '["proprietorship","partnership","LLP","company","opc","public_company","section8","trust","society","cooperative","other"]'::jsonb,
       'NEEDS_REVIEW',
       'CERT-In''s Directions cover body corporate, which includes companies, firms and sole proprietorships, and incident reporting applies to every entity; confirm your scope in the official text',
       'https://www.cert-in.org.in/PDF/FAQs_on_CyberSecurityDirections_May2022.pdf', '2'
from public.framework f
where f.code = 'CERTIN'
on conflict (rule_code) do update
   set value = excluded.value, reason_text = excluded.reason_text, source_url = excluded.source_url, version = excluded.version
 where public.applicability_rule.version = '1';
