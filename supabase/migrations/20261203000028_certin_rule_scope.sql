-- Widen applicability rule R2 (CERT-In). It flagged only companies and LLPs, but CERT-In's FAQ on the
-- 2022 Directions (Q 25) takes "body corporate" from section 43A of the IT Act: any company, firm,
-- sole proprietorship or other association of individuals in commercial or professional activity.
-- Q 28 adds that the Directions apply to all entities as far as reporting a cyber incident goes.
-- So every business structure is flagged for review. seed.sql carries the same values for fresh
-- databases (migrations run before the seed, which skips existing rows).
update public.applicability_rule
   set value = '["proprietorship","partnership","LLP","company","opc","public_company","section8","trust","society","cooperative","other"]'::jsonb,
       reason_text = 'CERT-In''s Directions cover body corporate, which includes companies, firms and sole proprietorships, and incident reporting applies to every entity; confirm your scope in the official text',
       source_url = 'https://www.cert-in.org.in/PDF/FAQs_on_CyberSecurityDirections_May2022.pdf',
       version = '2'
 where rule_code = 'R2' and version = '1';
