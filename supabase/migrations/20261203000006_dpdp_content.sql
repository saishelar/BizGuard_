-- DPDP law library content: the Act (2023), the draft Rules (Jan 2025), the final Rules (Nov 2025)
-- and the Removal of Difficulties Order (Oct 2026), with each section or rule linked to the version
-- it replaced.
--
-- IMPORTANT: summaries are our own words, not the legal text, and every row starts as
-- DRAFT_UNVERIFIED. Prepared on 2026-12-03 from the official PDFs: the Act (Gazette, 11 Aug 2023),
-- draft Rules G.S.R. 02(E) (3 Jan 2025) and final Rules G.S.R. 846(E) (13 Nov 2025). Commencement
-- of Act sections follows G.S.R. 843(E) as reported by several firms; the 2026 Order comes from
-- secondary sources only. Check each row against the official text before marking it ACTIVE.

-- Migrations run before seed.sql on a fresh database, so make sure the framework row exists
-- (same values as seed.sql; seed.sql skips it if present).
insert into public.framework (code, name, category, type, description, placeholder) values
  ('DPDP', 'Digital Personal Data Protection Act, 2023', 'Data & Privacy', 'LEGAL',
   'Indian law on handling people''s personal data.', false)
on conflict (code) do nothing;

-- ---------- Versions ----------
insert into public.law_instrument (framework_code, slug, kind, title, short_title, gazette_ref, issued_on, status, is_current, summary, what_changed, source_url, replaces_slug, sort) values
  ('DPDP', 'dpdp-act-2023', 'ACT', 'Digital Personal Data Protection Act, 2023', 'DPDP Act 2023', 'Act No. 22 of 2023',
   '2023-08-11', 'PHASED', true,
   'India''s first general law on digital personal data. Parliament passed it and the President assented on 11 August 2023. It is being brought into force in three phases from 13 November 2025.',
   null,
   'https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf', null, 1),
  ('DPDP', 'dpdp-draft-rules-2025', 'DRAFT_RULES', 'Draft Digital Personal Data Protection Rules, 2025', 'Draft Rules (Jan 2025)', 'G.S.R. 02(E)',
   '2025-01-03', 'SUPERSEDED', false,
   'The first draft of the Rules, published for public comment until 18 February 2025. It never came into force: the final Rules of November 2025 replaced it.',
   null,
   'https://static.mygov.in/innovateindia/2025/01/03/mygov-999999999568142946.pdf', null, 2),
  ('DPDP', 'dpdp-rules-2025', 'RULES', 'Digital Personal Data Protection Rules, 2025', 'DPDP Rules (Nov 2025)', 'G.S.R. 846(E)',
   '2025-11-13', 'PHASED', true,
   'The final Rules under section 40 of the Act, made after a consultation that drew 6,915 inputs. Rules on the Data Protection Board apply at once, consent manager registration after 12 months, and the main business obligations after 18 months (13 May 2027).',
   'Fixed start dates in three phases. A 90-day upper limit for answering data requests and grievances. A new minimum one-year retention of processing logs for every business. Child and disability consent split into two rules. A simpler rule on transfers abroad. Tracking a child''s real-time location for safety added as an exemption.',
   'https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf', 'dpdp-draft-rules-2025', 3),
  ('DPDP', 'dpdp-rod-order-2026', 'ORDER', 'Digital Personal Data Protection (Removal of Difficulties) Order, 2026', 'Removal of Difficulties Order (Oct 2026)', 'S.O. 5458(E) (as reported)',
   '2026-10-05', 'IN_EFFECT', true,
   'An order under section 43 of the Act that fixes wording in sections 9(1) and 10(2)(c)(ii). It is an editorial fix: no new obligations and no change to start dates. Taken from secondary sources; the gazette text has not been reviewed yet.',
   'Two wording fixes to the Act: the consent clause for children and persons with disability, and "periodic audit" becomes "periodic data audit" for Significant Data Fiduciaries.',
   'https://www.legal500.com/intelligence/india/privacy/dpdp-(removal-of-difficulties)-order-2026-what-changes-in-sections-9-and-10-of-the-dpdp-act', 'dpdp-act-2023', 4)
on conflict (slug) do nothing;

-- ---------- The Act, 2023 ----------
insert into public.law_provision (instrument_id, ref, label, title, chapter, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, sort)
select i.instrument_id, v.ref, v.label, v.title, v.chapter, v.topic, v.applies_to, v.summary, v.msme_note, v.starts, v.effective_on::date, v.change_type, v.change_note, v.sort
from public.law_instrument i,
(values
  ('s-1', 'Section 1', 'Short title and commencement', 'I. Preliminary', 'general', 'GENERAL',
   'Names the Act and lets the Government bring different parts into force on different dates.', null,
   'ON_ENACTMENT', '2023-08-11', null, null, 1),
  ('s-2', 'Section 2', 'Definitions', 'I. Preliminary', 'general', 'GENERAL',
   'Defines the key terms. A Data Fiduciary decides why and how personal data is processed. A Data Principal is the person the data is about (for a child, this includes the parent). A Data Processor processes data for a fiduciary. A child is anyone under 18. The section also defines personal data breach and Consent Manager.',
   'For customer and employee data, your business is the Data Fiduciary. Vendors who handle that data for you (payroll, cloud, CRM) are your Data Processors.',
   'ON_NOTIFICATION', '2025-11-13', null, null, 2),
  ('s-3', 'Section 3', 'Application of the Act', 'I. Preliminary', 'scope', 'ALL_FIDUCIARIES',
   'Covers personal data processed in India that is collected in digital form, or collected on paper and digitised later. Also covers processing abroad when it is for offering goods or services to people in India. Personal or household use is outside it, as is data the person made public themselves or that is public under a law.',
   'Paper registers fall under it once you scan or type them in. Most MSMEs with customer phone numbers, emails or employee records are covered.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 3),
  ('s-4', 'Section 4', 'Grounds for processing personal data', 'II. Obligations of Data Fiduciary', 'notice-consent', 'ALL_FIDUCIARIES',
   'Personal data may be processed only for a lawful purpose, and only with the person''s consent or for one of the "legitimate uses" in section 7.',
   'Every way you use personal data needs one of these two bases. List your data uses and note the basis for each.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 4),
  ('s-5', 'Section 5', 'Notice', 'II. Obligations of Data Fiduciary', 'notice-consent', 'ALL_FIDUCIARIES',
   'Each request for consent must come with a notice saying what data is collected and why, how to withdraw consent, how to use the person''s rights and how to complain to the Board. People who consented before the Act must get such a notice as soon as reasonably practicable. The notice can be read in English or any language in the Eighth Schedule of the Constitution.',
   'Check forms, sign-up pages, WhatsApp flows and existing customer lists. Customers who signed up earlier also need a notice.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 5),
  ('s-6', 'Section 6', 'Consent', 'II. Obligations of Data Fiduciary', 'notice-consent', 'ALL_FIDUCIARIES',
   'Consent must be free, specific, informed, unconditional and unambiguous, given by a clear affirmative action, and limited to the data needed. It can be withdrawn as easily as it was given. The business must be able to prove consent was taken. People may give and manage consent through a registered Consent Manager.',
   'Pre-ticked boxes and "by using this site you agree" will not do. Keep a record of when, how and for what each consent was given. Sub-section (9) on consent managers applies from 13 Nov 2026; the rest from 13 May 2027.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 6),
  ('s-7', 'Section 7', 'Certain legitimate uses', 'II. Obligations of Data Fiduciary', 'legitimate-uses', 'ALL_FIDUCIARIES',
   'Lists situations where consent is not needed. These include: data the person gave voluntarily for a specific purpose without objecting; State benefits and services; meeting a legal duty; court orders; medical emergencies; disasters and public order; and employment purposes.',
   'Employee data used for payroll, attendance and statutory filings can usually rely on the employment use instead of consent.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 7),
  ('s-8', 'Section 8', 'General obligations of Data Fiduciary', 'II. Obligations of Data Fiduciary', 'security', 'ALL_FIDUCIARIES',
   'The business stays responsible even when a processor works for it. It must:
- keep data accurate when the data is used for decisions or shared;
- put technical and organisational measures in place;
- take reasonable security safeguards;
- tell the Board and each affected person about a breach;
- erase data once the purpose is served or consent is withdrawn, unless a law needs it kept, and make its processors erase it too;
- publish a contact person;
- run a grievance system.',
   'This is the core checklist: security, breach response, erasure, a published contact, and grievance handling. The highest penalties in the Act are tied to sub-sections (5) and (6).',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 8),
  ('s-9', 'Section 9', 'Processing of personal data of children', 'II. Obligations of Data Fiduciary', 'children', 'ALL_FIDUCIARIES',
   'Before processing a child''s data, the business needs verifiable consent from a parent. For a person with disability who has a lawful guardian, it needs the guardian''s consent. It must not process data in ways likely to harm a child''s well-being, and must not track, behaviourally monitor or target ads at children. Some classes and purposes can be exempted by the Rules.',
   'Relevant if you run a school, coaching class, crèche, kids'' products or an app used by under-18s.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 9),
  ('s-10', 'Section 10', 'Additional obligations of Significant Data Fiduciary', 'II. Obligations of Data Fiduciary', 'sdf', 'SDF',
   'The Government can notify a business as a Significant Data Fiduciary, based on factors like the volume and sensitivity of its data and the risk to people. Such a business must appoint a Data Protection Officer based in India and an independent data auditor. It must also carry out periodic impact assessments and audits.',
   'Most MSMEs will not be notified as significant. It matters only if the Government names your business or class of business.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 10),
  ('s-11', 'Section 11', 'Right to access information about personal data', 'III. Rights and duties of Data Principal', 'rights', 'ALL_FIDUCIARIES',
   'A person can ask for a summary of their data and how it is processed, and who else it has been shared with.',
   'Have a simple way to answer "what do you hold about me?" requests.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 11),
  ('s-12', 'Section 12', 'Right to correction and erasure', 'III. Rights and duties of Data Principal', 'rights', 'ALL_FIDUCIARIES',
   'A person can ask to correct, complete or update their data, or to erase it unless keeping it is needed for the purpose or by law.',
   'Know where customer data sits (billing, CRM, spreadsheets) so you can correct or delete it everywhere.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 12),
  ('s-13', 'Section 13', 'Right of grievance redressal', 'III. Rights and duties of Data Principal', 'contact-grievance', 'ALL_FIDUCIARIES',
   'The business must offer an easy way to raise grievances. A person must use it before going to the Board.',
   'Publish a grievance contact. Rule 14 caps the response time at 90 days.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 13),
  ('s-14', 'Section 14', 'Right to nominate', 'III. Rights and duties of Data Principal', 'rights', 'ALL_FIDUCIARIES',
   'A person can nominate someone to use their rights if they die or become unable to act.', null,
   'AFTER_18_MONTHS', '2027-05-13', null, null, 14),
  ('s-15', 'Section 15', 'Duties of Data Principal', 'III. Rights and duties of Data Principal', 'rights', 'INDIVIDUALS',
   'People must follow the law and must not impersonate others, hide material facts when giving data for official documents, or file false or frivolous complaints. A breach can cost up to Rs 10,000.', null,
   'AFTER_18_MONTHS', '2027-05-13', null, null, 15),
  ('s-16', 'Section 16', 'Processing of personal data outside India', 'IV. Special provisions', 'cross-border', 'ALL_FIDUCIARIES',
   'The Government can restrict transfers to countries it notifies. Sector laws that are stricter (for example RBI rules) still apply.',
   'Using cloud tools hosted abroad is allowed unless the country is restricted or your sector regulator says otherwise.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 16),
  ('s-17', 'Section 17', 'Exemptions', 'IV. Special provisions', 'exemptions', 'GENERAL',
   'Most obligations do not apply in some cases. These include enforcing legal rights, courts and tribunals, preventing or investigating offences, approved mergers and schemes, and checking loan defaulters. The Government can exempt State bodies and research. It can also exempt startups or other classes of business from some duties.',
   'Watch for any notification under sub-section (3) that eases duties for startups or small businesses.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 17),
  ('s-18', 'Section 18', 'Establishment of Board', 'V. Data Protection Board of India', 'board', 'BOARD',
   'Sets up the Data Protection Board of India.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 18),
  ('s-19', 'Section 19', 'Composition and qualifications of Board', 'V. Data Protection Board of India', 'board', 'BOARD',
   'The Board has a Chairperson and members appointed by the Government, in numbers it notifies. The Government says the Board will have four members.', null,
   'ON_NOTIFICATION', '2025-11-13', null, null, 19),
  ('s-20', 'Section 20', 'Salary, allowances and term of office', 'V. Data Protection Board of India', 'board', 'BOARD',
   'Terms of service for members; the details are in the Rules (Fifth Schedule).', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 20),
  ('s-21', 'Section 21', 'Disqualifications for Members', 'V. Data Protection Board of India', 'board', 'BOARD',
   'Grounds on which a person cannot be or stay a member.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 21),
  ('s-22', 'Section 22', 'Resignation and filling of vacancy', 'V. Data Protection Board of India', 'board', 'BOARD',
   'How members resign and how vacancies are filled.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 22),
  ('s-23', 'Section 23', 'Proceedings of Board', 'V. Data Protection Board of India', 'board', 'BOARD',
   'The Board sets its own procedure, including digital working.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 23),
  ('s-24', 'Section 24', 'Officers and employees of Board', 'V. Data Protection Board of India', 'board', 'BOARD',
   'The Board may appoint staff with Government approval.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 24),
  ('s-25', 'Section 25', 'Members to be public servants', 'V. Data Protection Board of India', 'board', 'BOARD',
   'Members and staff are treated as public servants.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 25),
  ('s-26', 'Section 26', 'Powers of Chairperson', 'V. Data Protection Board of India', 'board', 'BOARD',
   'The Chairperson oversees the Board''s work and may authorise members for tasks.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 26),
  ('s-27', 'Section 27', 'Powers and functions of Board', 'VI. Powers, functions and procedure of Board', 'board', 'BOARD',
   'The Board acts on breach reports, complaints and references. It can order urgent steps after a breach, inquire into breaches and impose penalties. It also enforces the conditions on consent managers.',
   'Clause (1)(d) on consent managers applies from 13 Nov 2026; the rest from 13 May 2027.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 27),
  ('s-28', 'Section 28', 'Procedure to be followed by Board', 'VI. Powers, functions and procedure of Board', 'board', 'BOARD',
   'The Board works as an independent digital office. It decides whether there are grounds to inquire, can close weak complaints, and can pass interim orders.', null,
   'AFTER_18_MONTHS', '2027-05-13', null, null, 28),
  ('s-29', 'Section 29', 'Appeal to Appellate Tribunal', 'VII. Appeal and alternate dispute resolution', 'appeals-penalties', 'GENERAL',
   'Board orders can be appealed to the Telecom Disputes Settlement and Appellate Tribunal (TDSAT) within 60 days. TDSAT should try to decide within six months.', null,
   'AFTER_18_MONTHS', '2027-05-13', null, null, 29),
  ('s-30', 'Section 30', 'Orders of Appellate Tribunal executable as decree', 'VII. Appeal and alternate dispute resolution', 'appeals-penalties', 'GENERAL',
   'TDSAT orders can be enforced like a civil court decree.', null, 'AFTER_18_MONTHS', '2027-05-13', null, null, 30),
  ('s-31', 'Section 31', 'Alternate dispute resolution', 'VII. Appeal and alternate dispute resolution', 'appeals-penalties', 'GENERAL',
   'The Board may send a complaint to mediation if it thinks the dispute can be settled that way.', null, 'AFTER_18_MONTHS', '2027-05-13', null, null, 31),
  ('s-32', 'Section 32', 'Voluntary undertaking', 'VII. Appeal and alternate dispute resolution', 'appeals-penalties', 'ALL_FIDUCIARIES',
   'A business can offer the Board an undertaking (for example, to fix a problem by a date). If the Board accepts it, proceedings on that matter stop. Breaking the undertaking is itself penalised.',
   'A practical route to settle with the Board early.', 'AFTER_18_MONTHS', '2027-05-13', null, null, 32),
  ('s-33', 'Section 33', 'Penalties', 'VIII. Penalties and adjudication', 'appeals-penalties', 'ALL_FIDUCIARIES',
   'After an inquiry, the Board may impose penalties up to the amounts in the Schedule. It weighs the nature, gravity and duration of the breach, whether it was repeated, any gain or loss, and the steps taken to limit harm.',
   'Up to Rs 250 crore for failing to take security safeguards; up to Rs 200 crore for not reporting a breach or for breaking the child rules. The amount is decided case by case.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 33),
  ('s-34', 'Section 34', 'Crediting penalties to Consolidated Fund of India', 'VIII. Penalties and adjudication', 'appeals-penalties', 'GENERAL',
   'Penalty money goes to the Consolidated Fund of India.', null, 'AFTER_18_MONTHS', '2027-05-13', null, null, 34),
  ('s-35', 'Section 35', 'Protection of action taken in good faith', 'IX. Miscellaneous', 'general', 'GENERAL',
   'No suits against the Government or the Board for things done in good faith under the Act.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 35),
  ('s-36', 'Section 36', 'Power to call for information', 'IX. Miscellaneous', 'government', 'GOVERNMENT',
   'The Government can require the Board, any business or any intermediary to give it information for the Act''s purposes (detailed in Rule 23).', null,
   'AFTER_18_MONTHS', '2027-05-13', null, null, 36),
  ('s-37', 'Section 37', 'Power of Central Government to issue directions', 'IX. Miscellaneous', 'government', 'GOVERNMENT',
   'On the Board''s advice, after repeated penalties against a business, the Government can order public access to that business''s online service to be blocked.', null,
   'AFTER_18_MONTHS', '2027-05-13', null, null, 37),
  ('s-38', 'Section 38', 'Consistency with other laws', 'IX. Miscellaneous', 'general', 'GENERAL',
   'The Act adds to other laws. Where it conflicts with another law, this Act prevails.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 38),
  ('s-39', 'Section 39', 'Bar of jurisdiction', 'IX. Miscellaneous', 'general', 'GENERAL',
   'Civil courts cannot hear matters the Board is empowered to decide.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 39),
  ('s-40', 'Section 40', 'Power to make rules', 'IX. Miscellaneous', 'general', 'GENERAL',
   'Lets the Government make Rules under the Act. The DPDP Rules, 2025 were made under this section.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 40),
  ('s-41', 'Section 41', 'Laying of rules before Parliament', 'IX. Miscellaneous', 'general', 'GENERAL',
   'Rules and certain notifications are placed before Parliament.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 41),
  ('s-42', 'Section 42', 'Power to amend Schedule', 'IX. Miscellaneous', 'general', 'GENERAL',
   'The Government can change the penalty Schedule, but no penalty can go above twice its original amount.', null, 'ON_NOTIFICATION', '2025-11-13', null, null, 42),
  ('s-43', 'Section 43', 'Power to remove difficulties', 'IX. Miscellaneous', 'general', 'GENERAL',
   'The Government can issue orders to remove difficulties in applying the Act, for up to three years after it commences. The 2026 Order was made under this section.', null,
   'ON_NOTIFICATION', '2025-11-13', null, null, 43),
  ('s-44', 'Section 44', 'Amendments to certain Acts', 'IX. Miscellaneous', 'general', 'GENERAL',
   'Changes three other laws:
- TDSAT becomes the appeal body under this Act.
- Section 43A of the IT Act (compensation for failing to protect sensitive data) is removed.
- The RTI Act exemption for personal information is widened.',
   'The IT Act changes in sub-section (2) apply from 13 May 2027. Until then, the old IT Act section 43A and the SPDI Rules still apply.',
   'ON_NOTIFICATION', '2025-11-13', null, null, 44),
  ('sch', 'Schedule', 'Penalties', 'Schedule', 'appeals-penalties', 'ALL_FIDUCIARIES',
   'Maximum penalties under section 33:
- failing to take security safeguards: Rs 250 crore;
- not reporting a breach to the Board or affected people: Rs 200 crore;
- breaking the child rules: Rs 200 crore;
- breaking Significant Data Fiduciary duties: Rs 150 crore;
- a person breaking their own duties: Rs 10,000;
- breaking an accepted undertaking: the same as the original breach;
- anything else: Rs 50 crore.',
   'These are ceilings, not fixed fines. The Board considers size, gravity and mitigation.',
   'AFTER_18_MONTHS', '2027-05-13', null, null, 45)
) as v(ref, label, title, chapter, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, sort)
where i.slug = 'dpdp-act-2023'
on conflict (instrument_id, ref) do nothing;

-- ---------- Draft Rules, January 2025 (never in force) ----------
insert into public.law_provision (instrument_id, ref, label, title, chapter, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, sort)
select i.instrument_id, v.ref, v.label, v.title, null, v.topic, v.applies_to, v.summary, null, 'NOT_ADOPTED', null, null, null, v.sort
from public.law_instrument i,
(values
  ('r-1', 'Rule 1', 'Short title and commencement', 'general', 'GENERAL', 'Proposed that Rules 3 to 15, 21 and 22 start on a date left blank, and the rest on publication. No phase lengths were given.', 1),
  ('r-2', 'Rule 2', 'Definitions', 'general', 'GENERAL', 'Only pointed to the definitions in the Act.', 2),
  ('r-3', 'Rule 3', 'Notice given by Data Fiduciary', 'notice-consent', 'ALL_FIDUCIARIES', 'A stand-alone, plain-language notice. It had to list the data item by item, give the specified purpose, give an itemised description of the goods, services or uses, and link to ways to withdraw consent, use rights and complain.', 3),
  ('r-4', 'Rule 4', 'Registration and obligations of Consent Manager', 'consent-managers', 'CONSENT_MANAGERS', 'Consent managers register with the Board if they meet the First Schedule conditions. The Board can direct, suspend or cancel them.', 4),
  ('r-5', 'Rule 5', 'Processing by the State for subsidies, benefits and licences', 'legitimate-uses', 'STATE', 'Said the State may process data under section 7(b) to give benefits, services, certificates, licences or permits, following the Second Schedule standards.', 5),
  ('r-6', 'Rule 6', 'Reasonable security safeguards', 'security', 'ALL_FIDUCIARIES', 'Set minimum safeguards: encryption, masking or tokens; access control; logs and monitoring; backups; one-year log retention; security terms in processor contracts; organisational measures.', 6),
  ('r-7', 'Rule 7', 'Intimation of personal data breach', 'breach', 'ALL_FIDUCIARIES', 'Tell each affected person without delay, including the location of the breach. Tell the Board without delay, then send a detailed report within 72 hours (extendable on request).', 7),
  ('r-8', 'Rule 8', 'Erasure when the purpose is no longer served', 'retention', 'LARGE_PLATFORMS', 'Large e-commerce, gaming and social media platforms erase data after three years of inactivity, with a 48-hour warning first.', 8),
  ('r-9', 'Rule 9', 'Contact information for questions about processing', 'contact-grievance', 'ALL_FIDUCIARIES', 'Publish the DPO''s or a contact person''s details on the website or app and in every reply to a rights request.', 9),
  ('r-10', 'Rule 10', 'Verifiable consent for a child or a person with disability', 'children', 'ALL_FIDUCIARIES', 'One rule for both groups: check that the parent is an identifiable adult (from details already held, from ID or age details, or from a DigiLocker token), and check that a guardian of a person with disability was properly appointed.', 10),
  ('r-11', 'Rule 11', 'Exemptions for processing children''s data', 'children', 'ALL_FIDUCIARIES', 'Exempted certain classes of business and purposes, listed in the Fourth Schedule, from the parental consent and no-tracking duties.', 11),
  ('r-12', 'Rule 12', 'Additional obligations of Significant Data Fiduciary', 'sdf', 'SDF', 'Yearly impact assessment and audit with a report to the Board; checks on algorithmic software; keeping specified data in India.', 12),
  ('r-13', 'Rule 13', 'Rights of Data Principals', 'rights', 'ALL_FIDUCIARIES', 'Publish how to make access and erasure requests and how to nominate. Each business could set and publish its own grievance response period, with no upper limit.', 13),
  ('r-14', 'Rule 14', 'Processing of personal data outside India', 'cross-border', 'ALL_FIDUCIARIES', 'Transfers abroad of data processed in India, or processed abroad for offering goods or services in India, must meet any Government requirements on making data available to foreign States.', 14),
  ('r-15', 'Rule 15', 'Exemption for research, archiving or statistics', 'exemptions', 'GENERAL', 'The Act does not apply to such processing if it follows the Second Schedule standards.', 15),
  ('r-16', 'Rule 16', 'Appointment of Chairperson and Members', 'board', 'BOARD', 'Search-cum-selection committees recommend Board appointments.', 16),
  ('r-17', 'Rule 17', 'Salary and terms of Chairperson and Members', 'board', 'BOARD', 'Terms set out in the Fifth Schedule.', 17),
  ('r-18', 'Rule 18', 'Board meetings and authentication of orders', 'board', 'BOARD', 'Meeting procedure; quorum of one third; inquiries finished within six months, extendable by three months at a time.', 18),
  ('r-19', 'Rule 19', 'Board as a digital office', 'board', 'BOARD', 'The Board works digitally and need not require anyone to attend in person.', 19),
  ('r-20', 'Rule 20', 'Officers and employees of Board', 'board', 'BOARD', 'Staff appointed with Government approval, in a manner the Government specifies; terms in the Sixth Schedule.', 20),
  ('r-21', 'Rule 21', 'Appeal to Appellate Tribunal', 'appeals-penalties', 'GENERAL', 'Appeals filed digitally with a fee like that under the TRAI Act, payable by UPI.', 21),
  ('r-22', 'Rule 22', 'Calling for information', 'government', 'GOVERNMENT', 'The Government may call for information for Seventh Schedule purposes and bar disclosure on security grounds. Giving it counted as meeting section 36.', 22),
  ('sch-1', 'First Schedule', 'Consent Manager conditions and obligations', 'consent-managers', 'CONSENT_MANAGERS', 'Indian company, net worth of at least Rs 2 crore, independent certification, no conflicts of interest, records kept for seven years.', 31),
  ('sch-2', 'Second Schedule', 'Standards for State processing and research', 'legitimate-uses', 'STATE', 'Lawful, purpose-limited, minimal, accurate, retention-limited, secure and accountable processing.', 32),
  ('sch-3', 'Third Schedule', 'Inactivity periods before erasure', 'retention', 'LARGE_PLATFORMS', 'Three years for e-commerce with 2 crore or more users, online gaming with 50 lakh or more, and social media with 2 crore or more.', 33),
  ('sch-4', 'Fourth Schedule', 'Exemptions for children''s data', 'children', 'ALL_FIDUCIARIES', 'Part A covered healthcare, education, crèches and school transport. Part B covered purposes such as email-only accounts, blocking harmful information and age checks.', 34),
  ('sch-5', 'Fifth Schedule', 'Terms of service of Board members', 'board', 'BOARD', 'Chairperson Rs 4.5 lakh a month; members Rs 4 lakh.', 35),
  ('sch-6', 'Sixth Schedule', 'Terms of service of Board staff', 'board', 'BOARD', 'Staff on deputation; Central Government service rules apply.', 36),
  ('sch-7', 'Seventh Schedule', 'Purposes for calling for information', 'government', 'GOVERNMENT', 'Security of the State, legal functions, and assessing whether to notify a Significant Data Fiduciary.', 37)
) as v(ref, label, title, topic, applies_to, summary, sort)
where i.slug = 'dpdp-draft-rules-2025'
on conflict (instrument_id, ref) do nothing;

-- ---------- Final Rules, November 2025 ----------
insert into public.law_provision (instrument_id, ref, label, title, chapter, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, sort)
select i.instrument_id, v.ref, v.label, v.title, null, v.topic, v.applies_to, v.summary, v.msme_note, v.starts, v.effective_on::date, v.change_type, v.change_note, v.sort
from public.law_instrument i,
(values
  ('r-1', 'Rule 1', 'Short title and commencement', 'general', 'GENERAL',
   'Rules 1, 2 and 17 to 21 apply from 13 Nov 2025. Rule 4 (consent managers) applies one year later. Rules 3, 5 to 16, 22 and 23 apply 18 months later, which is when most business duties start.',
   'Your main deadline is 13 May 2027.', 'ON_NOTIFICATION', '2025-11-13', 'CHANGED',
   'The draft left the start date blank. The final Rules set three phases: immediately, after 12 months and after 18 months.', 1),
  ('r-2', 'Rule 2', 'Definitions', 'general', 'GENERAL',
   'Defines "user account" (any profile, handle, email or phone number used to reach the service), "verifiable consent" and "techno-legal measures"; other terms follow the Act.', null,
   'ON_NOTIFICATION', '2025-11-13', 'CHANGED', 'The draft only pointed to the Act. The "user account" definition moved here from draft Rules 7 and 8.', 2),
  ('r-3', 'Rule 3', 'Notice given by Data Fiduciary', 'notice-consent', 'ALL_FIDUCIARIES',
   'The consent notice must make sense on its own, in clear and plain language. It must list the data item by item, state the purpose or purposes, and describe the goods, services or uses. It must also give a link and other ways to withdraw consent (as easily as it was given), use rights and complain to the Board.',
   'Rewrite your privacy notice and consent screens before 13 May 2027: one clear notice per purpose, not a long policy.',
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED',
   'Allows more than one specified purpose ("purpose or purposes"). The "itemised description" of goods or services became a "specific description".', 3),
  ('r-4', 'Rule 4', 'Registration and obligations of Consent Manager', 'consent-managers', 'CONSENT_MANAGERS',
   'An Indian company meeting the First Schedule conditions can apply to the Board to register as a Consent Manager. The Board can direct, suspend or cancel a registration.',
   'Only relevant if you want to become a consent manager or to accept consents through one.',
   'AFTER_12_MONTHS', '2026-11-13', 'UNCHANGED', 'Same as the draft. It now has a fixed start: one year after notification.', 4),
  ('r-5', 'Rule 5', 'Processing by the State for subsidies, benefits and licences', 'legitimate-uses', 'STATE',
   'When the State processes data to give a benefit, service, certificate, licence or permit, it must follow the Second Schedule standards.', null,
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED', 'Draft sub-rule (1), which restated the State''s power to process, was dropped. Only the standards remain.', 5),
  ('r-6', 'Rule 6', 'Reasonable security safeguards', 'security', 'ALL_FIDUCIARIES',
   'Minimum safeguards for data you hold or a processor holds for you:
- encryption, masking or tokens;
- access control;
- logs, monitoring and review to detect misuse;
- backups so work can continue after an incident;
- keeping those logs and data for one year;
- security terms in processor contracts;
- organisational measures to make all of this work.',
   'This is the security baseline behind the Rs 250 crore penalty ceiling. Start with access control, logs and backups.',
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED',
   'Small wording changes. The examples are now illustrative ("such as" instead of "including"), and access control and processor contract terms apply "wherever applicable".', 6),
  ('r-7', 'Rule 7', 'Intimation of personal data breach', 'breach', 'ALL_FIDUCIARIES',
   'Tell each affected person without delay, in plain language, through their account or registered contact. Explain what happened, the likely consequences, what you are doing, what they can do, and who to contact. Tell the Board without delay. Within 72 hours, send the Board a detailed report: facts, causes, mitigation, who caused it, steps to prevent a repeat, and the notices sent. The Board can allow more time on a written request.',
   'Keep a breach response plan with a 72-hour clock, a message template and named contacts.',
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED',
   'Mostly unchanged; the 72-hour report to the Board is the same. The notice to affected people no longer has to give the breach location (the Board report still does).', 7),
  ('r-8', 'Rule 8', 'Erasure after inactivity, and minimum retention of logs', 'retention', 'ALL_FIDUCIARIES',
   'Large e-commerce, gaming and social media platforms must erase data after three years of inactivity, warning the person 48 hours before. Separately, every business must keep personal data, traffic data and processing logs for at least one year from the processing, for the Seventh Schedule purposes. After that it should erase them unless another law needs longer.',
   'Keep order, payment and access logs for at least one year, then delete them unless GST, income tax or other law needs longer.',
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED',
   'New sub-rule (3): a minimum one-year retention of data and logs for every business, not only large platforms. The erasure periods for platforms are unchanged.', 8),
  ('r-9', 'Rule 9', 'Contact information for questions about processing', 'contact-grievance', 'ALL_FIDUCIARIES',
   'Publish, prominently on your website or app, the contact of your DPO (if you have one) or of someone who can answer questions about your use of personal data. Mention it in every reply to a rights request.',
   'A named email and phone on your website footer and in your replies.',
   'AFTER_18_MONTHS', '2027-05-13', 'UNCHANGED', 'Same as the draft.', 9),
  ('r-10', 'Rule 10', 'Verifiable consent for processing a child''s data', 'children', 'ALL_FIDUCIARIES',
   'Before processing a child''s data, get the parent''s verifiable consent and check that the parent is an identifiable adult. Use identity and age details you already hold, or details or a virtual token from an authorised entity, including DigiLocker.',
   'If children use your service, plan a parent-check step at sign-up.',
   'AFTER_18_MONTHS', '2027-05-13', 'SPLIT',
   'The draft covered children and persons with disability in one rule; disability moved to Rule 11. The examples now require checking that the parent is an identifiable adult in every case, including when the parent is already a user.', 10),
  ('r-11', 'Rule 11', 'Verifiable consent for a person with disability who has a lawful guardian', 'children', 'ALL_FIDUCIARIES',
   'When someone says they are the lawful guardian of a person with disability, check that a court, a designated authority or a local level committee appointed them under the guardianship law.', null,
   'AFTER_18_MONTHS', '2027-05-13', 'SPLIT',
   'New stand-alone rule, taken from draft Rule 10(2). The definition of person with disability now also says the person is unable to take legally binding decisions in both limbs.', 11),
  ('r-12', 'Rule 12', 'Exemptions for processing children''s data', 'children', 'ALL_FIDUCIARIES',
   'Classes of business (healthcare, education, crèches, school transport) and purposes in the Fourth Schedule are exempt from the parental consent and no-tracking duties, within stated limits.',
   'Schools and clinics may be partly exempt, but only for the listed uses.',
   'AFTER_18_MONTHS', '2027-05-13', 'RENUMBERED', 'Was draft Rule 11; the text is the same. See the Fourth Schedule for what changed in the list.', 12),
  ('r-13', 'Rule 13', 'Additional obligations of Significant Data Fiduciary', 'sdf', 'SDF',
   'Every 12 months: a data protection impact assessment and an audit, with a report of significant findings to the Board. Check that technical measures, including algorithms, do not put people''s rights at risk. Keep specified data, and its traffic data, in India when the Government so decides on a committee''s advice.', null,
   'AFTER_18_MONTHS', '2027-05-13', 'RENUMBERED',
   'Was draft Rule 12. "Algorithmic software" widened to "technical measures including algorithmic software", and the committee is now defined.', 13),
  ('r-14', 'Rule 14', 'Rights of Data Principals', 'rights', 'ALL_FIDUCIARIES',
   'Prominently publish how people can make rights requests and what identifier they need (an account ID, email or mobile number). Answer grievances within a period you publish, which cannot exceed 90 days, and put systems in place to meet it. Let people nominate someone.',
   'Set up one inbox or form for data requests and grievances, and track a 90-day maximum.',
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED',
   'Was draft Rule 13. New: a 90-day upper limit (the draft let each business pick any period). The rule now covers all rights, not only access and erasure. Details must be published "prominently". Identifiers now include email and mobile number.', 14),
  ('r-15', 'Rule 15', 'Transfer of personal data outside India', 'cross-border', 'ALL_FIDUCIARIES',
   'Personal data may be transferred abroad. The business must meet any requirements the Government sets, by order, on making data available to a foreign State or entities it controls.',
   'Overseas cloud and SaaS tools are fine unless a Government order says otherwise for your case.',
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED',
   'Was draft Rule 14. Simpler wording that says plainly transfers "may" happen; the draft''s two-part description of which data is covered was dropped.', 15),
  ('r-16', 'Rule 16', 'Exemption for research, archiving or statistics', 'exemptions', 'GENERAL',
   'The Act does not apply to processing needed for research, archiving or statistics, if it follows the Second Schedule standards.', null,
   'AFTER_18_MONTHS', '2027-05-13', 'RENUMBERED', 'Was draft Rule 15; same text.', 16),
  ('r-17', 'Rule 17', 'Appointment of Chairperson and Members', 'board', 'BOARD',
   'Two search-cum-selection committees recommend the Chairperson and the other members; the Government appoints them.', null,
   'ON_NOTIFICATION', '2025-11-13', 'RENUMBERED', 'Was draft Rule 16; same text.', 17),
  ('r-18', 'Rule 18', 'Salary and terms of Chairperson and Members', 'board', 'BOARD',
   'Terms of service are in the Fifth Schedule.', null, 'ON_NOTIFICATION', '2025-11-13', 'RENUMBERED', 'Was draft Rule 17; same text.', 18),
  ('r-19', 'Rule 19', 'Board meetings and authentication of orders', 'board', 'BOARD',
   'Meeting procedure, a quorum of one third, and the casting vote. The Board must finish an inquiry within six months, extendable by three months at a time with reasons.', null,
   'ON_NOTIFICATION', '2025-11-13', 'RENUMBERED', 'Was draft Rule 18; same text.', 19),
  ('r-20', 'Rule 20', 'Board as a digital office', 'board', 'BOARD',
   'The Board works as a digital office and can run proceedings without anyone attending in person.', null,
   'ON_NOTIFICATION', '2025-11-13', 'RENUMBERED', 'Was draft Rule 19; same text.', 20),
  ('r-21', 'Rule 21', 'Officers and employees of Board', 'board', 'BOARD',
   'The Board appoints staff with Government approval; terms are in the Sixth Schedule.', null,
   'ON_NOTIFICATION', '2025-11-13', 'RENUMBERED', 'Was draft Rule 20. The words saying the Government specifies the manner of appointment were dropped.', 21),
  ('r-22', 'Rule 22', 'Appeal to Appellate Tribunal', 'appeals-penalties', 'GENERAL',
   'Appeals against the Board go to TDSAT in digital form, with the same fee as TRAI Act appeals, payable by UPI. TDSAT also works as a digital office.', null,
   'AFTER_18_MONTHS', '2027-05-13', 'RENUMBERED', 'Was draft Rule 21; small wording changes only.', 22),
  ('r-23', 'Rule 23', 'Calling for information from Data Fiduciary or intermediary', 'government', 'GOVERNMENT',
   'For the Seventh Schedule purposes, the Government can require a business or intermediary to provide information within a set time. Where security requires, it can bar the business from telling anyone without permission.',
   'Rare for an MSME, but a request must be answered on time.',
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED',
   'Was draft Rule 22. Split into sub-rules, and the line saying compliance counts as meeting section 36 was dropped.', 23),
  ('sch-1', 'First Schedule', 'Consent Manager conditions and obligations', 'consent-managers', 'CONSENT_MANAGERS',
   'An Indian company with a net worth of at least Rs 2 crore, sound management and independent certification of its platform. It must keep consent records for at least seven years, must not read the data it routes, and must avoid conflicts of interest. It cannot subcontract its duties, and needs the Board''s approval for a change of control.', null,
   'AFTER_12_MONTHS', '2026-11-13', 'UNCHANGED', 'Same as the draft.', 31),
  ('sch-2', 'Second Schedule', 'Standards for State processing and research', 'legitimate-uses', 'STATE',
   'Processing must be lawful, limited to the stated use, minimal, kept complete, accurate and consistent, retained only as needed, secure and accountable. People must be told about State processing under section 7(b).', null,
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED', 'Small change: "accuracy" became "completeness, accuracy and consistency".', 32),
  ('sch-3', 'Third Schedule', 'Inactivity periods before erasure', 'retention', 'LARGE_PLATFORMS',
   'Three years from the person''s last contact (or from commencement, if later) for e-commerce platforms with 2 crore or more users in India, online gaming with 50 lakh or more, and social media with 2 crore or more. Account access and stored wallet value are kept.',
   'Does not apply to most MSMEs. A seller on a marketplace is not counted as the e-commerce entity.',
   'AFTER_18_MONTHS', '2027-05-13', 'UNCHANGED', 'Same thresholds and period as the draft.', 33),
  ('sch-4', 'Fourth Schedule', 'Exemptions for children''s data', 'children', 'ALL_FIDUCIARIES',
   'Part A lists the exempt classes: clinics and health professionals, allied health professionals, educational institutions, crèches and day care, and school transport, each limited to stated uses. Part B lists the exempt purposes: legal functions for a child; State benefits; email-only accounts; real-time location for a child''s safety; keeping harmful content, services or ads away from children; and checking that a user is not a child.',
   'Schools may track attendance and safety, and school buses may track location, without separate parental consent for those uses.',
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED',
   'Part B adds a new purpose: tracking a child''s real-time location for safety. The harmful-content purpose now covers services and advertisements, not just information.', 34),
  ('sch-5', 'Fifth Schedule', 'Terms of service of Board members', 'board', 'BOARD',
   'Chairperson Rs 4.5 lakh a month and members Rs 4 lakh, without house or car. Pension and gratuity are not payable; leave and travel follow Central Government levels.', null,
   'ON_NOTIFICATION', '2025-11-13', 'UNCHANGED', 'Same as the draft.', 35),
  ('sch-6', 'Sixth Schedule', 'Terms of service of Board staff', 'board', 'BOARD',
   'Staff join on deputation for up to five years, with Central Government service and conduct rules.', null,
   'ON_NOTIFICATION', '2025-11-13', 'UNCHANGED', 'Same as the draft.', 36),
  ('sch-7', 'Seventh Schedule', 'Purposes for calling for information and keeping logs', 'government', 'GOVERNMENT',
   'Security and integrity of India; State functions and legal disclosures; and assessing whether to notify a Significant Data Fiduciary. Each purpose has a named authorised officer.', null,
   'AFTER_18_MONTHS', '2027-05-13', 'CHANGED',
   'Now also used by Rule 8(3): the one-year minimum retention of logs is for these purposes.', 37)
) as v(ref, label, title, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, sort)
where i.slug = 'dpdp-rules-2025'
on conflict (instrument_id, ref) do nothing;

-- ---------- Removal of Difficulties Order, October 2026 ----------
insert into public.law_provision (instrument_id, ref, label, title, chapter, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, sort)
select i.instrument_id, v.ref, v.label, v.title, null, v.topic, v.applies_to, v.summary, v.msme_note, 'ON_PUBLICATION', '2026-10-06'::date, 'AMENDED', v.change_note, v.sort
from public.law_instrument i,
(values
  ('s-9', 'Section 9(1) fix', 'Consent for children and persons with disability', 'children', 'ALL_FIDUCIARIES',
   'Clarifies that the verifiable consent clause in section 9(1) applies in parallel to the data of a child and to the data of a person with disability who has a lawful guardian.',
   'No new duty. Check that consent wording and flows treat both groups clearly. Section 9 itself starts on 13 May 2027.',
   'Inserts the word "of" before "a person with disability", so the clause reads "of a child or of a person with disability".', 1),
  ('s-10', 'Section 10(2)(c)(ii) fix', 'Significant Data Fiduciary audit', 'sdf', 'SDF',
   'Makes the periodic audit a Significant Data Fiduciary must run a "data audit", matching the independent data auditor in section 10(2)(b).',
   'Only for businesses notified as significant: update audit scopes and auditor contracts to say "data audit".',
   '"Periodic audit" becomes "periodic data audit".', 2)
) as v(ref, label, title, topic, applies_to, summary, msme_note, change_note, sort)
where i.slug = 'dpdp-rod-order-2026'
on conflict (instrument_id, ref) do nothing;

-- ---------- Links to the version each one replaced ----------
update public.law_provision p
   set previous_provision_id = old.provision_id
  from (values
    ('dpdp-rules-2025', 'r-1', 'dpdp-draft-rules-2025', 'r-1'),
    ('dpdp-rules-2025', 'r-2', 'dpdp-draft-rules-2025', 'r-2'),
    ('dpdp-rules-2025', 'r-3', 'dpdp-draft-rules-2025', 'r-3'),
    ('dpdp-rules-2025', 'r-4', 'dpdp-draft-rules-2025', 'r-4'),
    ('dpdp-rules-2025', 'r-5', 'dpdp-draft-rules-2025', 'r-5'),
    ('dpdp-rules-2025', 'r-6', 'dpdp-draft-rules-2025', 'r-6'),
    ('dpdp-rules-2025', 'r-7', 'dpdp-draft-rules-2025', 'r-7'),
    ('dpdp-rules-2025', 'r-8', 'dpdp-draft-rules-2025', 'r-8'),
    ('dpdp-rules-2025', 'r-9', 'dpdp-draft-rules-2025', 'r-9'),
    ('dpdp-rules-2025', 'r-10', 'dpdp-draft-rules-2025', 'r-10'),
    ('dpdp-rules-2025', 'r-11', 'dpdp-draft-rules-2025', 'r-10'),
    ('dpdp-rules-2025', 'r-12', 'dpdp-draft-rules-2025', 'r-11'),
    ('dpdp-rules-2025', 'r-13', 'dpdp-draft-rules-2025', 'r-12'),
    ('dpdp-rules-2025', 'r-14', 'dpdp-draft-rules-2025', 'r-13'),
    ('dpdp-rules-2025', 'r-15', 'dpdp-draft-rules-2025', 'r-14'),
    ('dpdp-rules-2025', 'r-16', 'dpdp-draft-rules-2025', 'r-15'),
    ('dpdp-rules-2025', 'r-17', 'dpdp-draft-rules-2025', 'r-16'),
    ('dpdp-rules-2025', 'r-18', 'dpdp-draft-rules-2025', 'r-17'),
    ('dpdp-rules-2025', 'r-19', 'dpdp-draft-rules-2025', 'r-18'),
    ('dpdp-rules-2025', 'r-20', 'dpdp-draft-rules-2025', 'r-19'),
    ('dpdp-rules-2025', 'r-21', 'dpdp-draft-rules-2025', 'r-20'),
    ('dpdp-rules-2025', 'r-22', 'dpdp-draft-rules-2025', 'r-21'),
    ('dpdp-rules-2025', 'r-23', 'dpdp-draft-rules-2025', 'r-22'),
    ('dpdp-rules-2025', 'sch-1', 'dpdp-draft-rules-2025', 'sch-1'),
    ('dpdp-rules-2025', 'sch-2', 'dpdp-draft-rules-2025', 'sch-2'),
    ('dpdp-rules-2025', 'sch-3', 'dpdp-draft-rules-2025', 'sch-3'),
    ('dpdp-rules-2025', 'sch-4', 'dpdp-draft-rules-2025', 'sch-4'),
    ('dpdp-rules-2025', 'sch-5', 'dpdp-draft-rules-2025', 'sch-5'),
    ('dpdp-rules-2025', 'sch-6', 'dpdp-draft-rules-2025', 'sch-6'),
    ('dpdp-rules-2025', 'sch-7', 'dpdp-draft-rules-2025', 'sch-7'),
    ('dpdp-rod-order-2026', 's-9', 'dpdp-act-2023', 's-9'),
    ('dpdp-rod-order-2026', 's-10', 'dpdp-act-2023', 's-10')
  ) as m(new_slug, new_ref, old_slug, old_ref)
  join public.law_instrument ni on ni.slug = m.new_slug
  join public.law_instrument oi on oi.slug = m.old_slug
  join public.law_provision old on old.instrument_id = oi.instrument_id and old.ref = m.old_ref
 where p.instrument_id = ni.instrument_id and p.ref = m.new_ref and p.previous_provision_id is null;

-- ---------- Timeline ----------
insert into public.law_event (framework_code, happened_on, title, detail, instrument_slug, verified)
select 'DPDP', v.happened_on::date, v.title, v.detail, v.slug, v.verified
from (values
  ('2023-08-11', 'Act passed', 'The President assents to the Digital Personal Data Protection Act, 2023.', 'dpdp-act-2023', true),
  ('2025-01-03', 'Draft Rules published', 'MeitY publishes the draft Rules (G.S.R. 02(E)) for public comment.', 'dpdp-draft-rules-2025', true),
  ('2025-02-18', 'Consultation closes', 'Last date for comments on the draft Rules. 6,915 inputs were received.', 'dpdp-draft-rules-2025', true),
  ('2025-11-13', 'Final Rules notified, phase 1 starts', 'The final Rules (G.S.R. 846(E)) are notified. Board provisions of the Act and Rules apply from today.', 'dpdp-rules-2025', true),
  ('2025-12-11', 'Corrigendum to the Rules (reported)', 'A corrigendum, G.S.R. 892(E), is reported by one source. Not reviewed.', 'dpdp-rules-2025', false),
  ('2026-10-05', 'Removal of Difficulties Order', 'Wording fixes to sections 9(1) and 10(2)(c)(ii) of the Act. Gazette date reported as 6 or 7 October.', 'dpdp-rod-order-2026', false),
  ('2026-11-13', 'Phase 2: consent managers', 'Rule 4, section 6(9) and section 27(1)(d) apply: consent managers can register with the Board.', 'dpdp-rules-2025', true),
  ('2027-05-13', 'Phase 3: main obligations apply', 'Notice, consent, security, breach reporting, retention, children, rights, grievances and penalties all apply.', 'dpdp-rules-2025', true)
) as v(happened_on, title, detail, slug, verified)
where not exists (select 1 from public.law_event e where e.framework_code = 'DPDP' and e.title = v.title);
