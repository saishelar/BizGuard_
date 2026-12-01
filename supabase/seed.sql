-- BizGuard demo library seed: frameworks, applicability rules R1-R5, requirements and evidence types.
--
-- IMPORTANT (documentation pack, sections 9 and 13): this content is a DRAFT written in our own words.
-- Every requirement is status DRAFT_UNVERIFIED with last_verified NULL. Before the content counts as
-- real, check each row against its official source, fix the wording, fill source_url, version and
-- last_verified, and set status to ACTIVE. Source URLs below point to the official site to start
-- from, not to a verified clause.
--
-- Safe to re-run: every insert skips rows that already exist.

-- ---------- Frameworks ----------
insert into public.framework (code, name, category, type, description, placeholder) values
  ('DPDP',    'Digital Personal Data Protection Act, 2023', 'Data & Privacy', 'LEGAL',
   'Indian law on handling people''s personal data.', false),
  ('CERTIN',  'CERT-In directions', 'India / Sector', 'LEGAL',
   'Cybersecurity agency directions, such as reporting certain cyber incidents quickly.', false),
  ('ISO27001','ISO/IEC 27001:2022', 'Standards', 'VOLUNTARY',
   'International standard for managing information security. Demo subset only.', false),
  ('MSME',    'General MSME registration checklist', 'India / Sector', 'CHECKLIST',
   'Udyam, GST, PAN and licences, as applicable.', false),
  ('PAYSEC',  'Payment security (placeholder)', 'Standards', 'VOLUNTARY',
   'Placeholder for card-payment security expectations; not modelled in Semester 1.', true),
  ('GDPR',    'GDPR (placeholder)',    'Data & Privacy', 'LEGAL',     'Library placeholder only.', true),
  ('SOC2',    'SOC 2 (placeholder)',   'Standards',      'VOLUNTARY', 'Library placeholder only.', true)
on conflict (code) do nothing;

-- ---------- Applicability rules (section 9 demo rows) ----------
insert into public.applicability_rule (rule_code, framework_id, field, operator, value, result, reason_text, source_url, version)
select r.rule_code, f.framework_id, r.field, r.operator, r.value::jsonb, r.result, r.reason_text, r.source_url, '1'
from (values
  ('R1', 'DPDP',     'handles_personal_data',   'equals', 'true',               'POTENTIALLY_APPLICABLE',
   'Your business handles personal data; review DPDP obligations', 'https://www.meity.gov.in/'),
  ('R2', 'CERTIN',   'legal_structure',         'in',     '["company","LLP"]',  'NEEDS_REVIEW',
   'Directions cover certain bodies corporate; confirm scope in the official text', 'https://www.cert-in.org.in/'),
  ('R3', 'ISO27001', 'handles_personal_data',   'equals', 'true',               'POTENTIALLY_APPLICABLE',
   'Voluntary standard; useful when you hold customer data', 'https://www.iso.org/standard/27001'),
  ('R4', 'MSME',     'udyam_registered',        'equals', 'false',              'APPLICABLE',
   'Udyam registration is not recorded for this business', 'https://udyamregistration.gov.in/'),
  ('R5', 'PAYSEC',   'accepts_online_payments', 'equals', 'true',               'NEEDS_REVIEW',
   'Confirm whether you handle card data or a payment provider does', null)
) as r(rule_code, fw, field, operator, value, result, reason_text, source_url)
join public.framework f on f.code = r.fw
on conflict (rule_code) do nothing;

-- ---------- Requirements (weights: Critical 3, High 2, Medium 1) ----------
insert into public.requirement (framework_id, code, title, summary, weight, source_url)
select f.framework_id, q.code, q.title, q.summary, q.weight, q.source_url
from (values
  -- DPDP (own-words summaries; verify against the Act and Rules on meity.gov.in)
  ('DPDP', 'DPDP-01', 'Privacy notice',
   'Tell people, in clear language, what personal data you collect, why, and how they can exercise their rights.', 3, 'https://www.meity.gov.in/'),
  ('DPDP', 'DPDP-02', 'Consent records',
   'Keep a record of when and how each person agreed to the use of their personal data, and let them withdraw it.', 2, 'https://www.meity.gov.in/'),
  ('DPDP', 'DPDP-03', 'Data correction and deletion procedure',
   'A written procedure for handling requests to correct, complete or erase personal data.', 2, 'https://www.meity.gov.in/'),
  ('DPDP', 'DPDP-04', 'Breach response procedure',
   'A written plan for detecting a personal data breach and informing the people and authority who must be told.', 3, 'https://www.meity.gov.in/'),
  ('DPDP', 'DPDP-05', 'Grievance contact',
   'Publish a contact through which people can raise complaints about how their data is handled.', 1, 'https://www.meity.gov.in/'),
  ('DPDP', 'DPDP-06', 'Retention and erasure schedule',
   'Decide how long each kind of personal data is kept and erase it when it is no longer needed.', 2, 'https://www.meity.gov.in/'),
  -- CERT-In (verify each item and time limit against the directions PDF on cert-in.org.in)
  ('CERTIN', 'CERTIN-01', 'Cyber incident reporting procedure',
   'A procedure for reporting the incident types listed in the directions to CERT-In within the stated time limit.', 3, 'https://www.cert-in.org.in/'),
  ('CERTIN', 'CERTIN-02', 'Log retention',
   'Keep system logs for the period the directions require and be able to provide them on request.', 3, 'https://www.cert-in.org.in/'),
  ('CERTIN', 'CERTIN-03', 'Clock synchronisation',
   'Synchronise system clocks with the time sources named in the directions so logs line up.', 2, 'https://www.cert-in.org.in/'),
  ('CERTIN', 'CERTIN-04', 'Designated point of contact',
   'Name a person who liaises with CERT-In and share their details as the directions require.', 2, 'https://www.cert-in.org.in/'),
  -- ISO/IEC 27001:2022 subset (control themes only; the standard itself is paid, so no copied text)
  ('ISO27001', 'ISO-01', 'Information security policy',
   'An approved policy that sets the direction and responsibilities for information security.', 3, 'https://www.iso.org/standard/27001'),
  ('ISO27001', 'ISO-02', 'Risk assessment and treatment',
   'Identify information security risks, rate them, and record how each will be treated.', 3, 'https://www.iso.org/standard/27001'),
  ('ISO27001', 'ISO-03', 'Asset inventory',
   'A maintained list of information assets and who owns each one.', 2, 'https://www.iso.org/standard/27001'),
  ('ISO27001', 'ISO-04', 'Access control',
   'Rules for granting, reviewing and removing access to systems and data.', 3, 'https://www.iso.org/standard/27001'),
  ('ISO27001', 'ISO-05', 'Incident management procedure',
   'A process for reporting, handling and learning from security incidents.', 2, 'https://www.iso.org/standard/27001'),
  ('ISO27001', 'ISO-06', 'Backup and recovery',
   'Regular backups of important data, with restores tested.', 2, 'https://www.iso.org/standard/27001'),
  ('ISO27001', 'ISO-07', 'Security awareness training',
   'Staff receive security awareness training, and attendance is recorded.', 1, 'https://www.iso.org/standard/27001'),
  -- General MSME checklist
  ('MSME', 'MSME-01', 'Udyam registration',
   'Register the enterprise on the Udyam portal and keep the certificate.', 3, 'https://udyamregistration.gov.in/'),
  ('MSME', 'MSME-02', 'GST registration (if applicable)',
   'Hold GST registration when turnover or business type requires it.', 2, 'https://www.gst.gov.in/')
) as q(fw, code, title, summary, weight, source_url)
join public.framework f on f.code = q.fw
on conflict (code) do nothing;

-- ---------- Evidence types (what proof satisfies each requirement) ----------
insert into public.evidence_type (requirement_id, name, description)
select r.requirement_id, e.name, e.description
from (values
  ('DPDP-01', 'Published privacy notice', 'Copy or link of the notice shown to customers'),
  ('DPDP-02', 'Consent log export', 'Records showing consent date, purpose and channel'),
  ('DPDP-03', 'Data rights procedure', 'Approved procedure document'),
  ('DPDP-04', 'Breach response plan', 'Approved plan with contacts and steps'),
  ('DPDP-05', 'Grievance contact page', 'Screenshot or copy of the published contact'),
  ('DPDP-06', 'Retention schedule', 'Table of data types and retention periods'),
  ('CERTIN-01', 'Incident reporting SOP', 'Procedure naming who reports, how and when'),
  ('CERTIN-02', 'Log retention configuration', 'Settings or policy showing retention period'),
  ('CERTIN-03', 'NTP configuration', 'Screenshot or config of time synchronisation'),
  ('CERTIN-04', 'Point of contact record', 'Designation letter or record of shared details'),
  ('ISO-01', 'Signed security policy', 'Policy approved by management'),
  ('ISO-02', 'Risk register', 'Register with ratings and treatment decisions'),
  ('ISO-03', 'Asset register', 'List of assets with owners'),
  ('ISO-04', 'Access control policy and review', 'Policy plus last access review record'),
  ('ISO-05', 'Incident procedure', 'Approved incident management procedure'),
  ('ISO-06', 'Backup and restore test record', 'Backup schedule and last restore test'),
  ('ISO-07', 'Training attendance record', 'Attendance sheet or LMS export'),
  ('MSME-01', 'Udyam certificate', 'Certificate downloaded from the portal'),
  ('MSME-02', 'GST registration certificate', 'Certificate from the GST portal')
) as e(req_code, name, description)
join public.requirement r on r.code = e.req_code
where not exists (
  select 1 from public.evidence_type x where x.requirement_id = r.requirement_id and x.name = e.name
);
