-- CERT-In law library: the legal basis of CERT-In (IT Act sections 70A and 70B, as inserted in 2008),
-- the 2009 notifications that brought it into force and appointed CERT-In, the 2013 Rules, the 2016
-- traffic-data authorisation, the Cyber Security Directions of 28 April 2022 with their FAQs and the
-- MSME extension, and every guideline CERT-In lists on its Guidelines page (2003 to 2026).
--
-- Read from CERT-In's own site (cert-in.org.in) on 2026-12-03: the Directions page, the
-- "Act/Rules/Regulations" page and the Guidelines list. Summaries are our own words and start as
-- DRAFT_UNVERIFIED like the rest of the law library. Notes on links:
--   * The PDFs on the Act/Rules/Regulations page open only when reached from that page, so those
--     instruments link to the page itself (it lists every one). The PDF it lists as "G.S.R 20 (E)"
--     returns "not found"; the Rules were read from the copy on the same page ("Addition of Mandated
--     Activity"), a scan of G.S.R. 20(E) dated 16 January 2014, including its Annexure.
--   * Guidelines whose PDF is served only through CERT-In's download servlet link to their page in
--     the Guidelines list.
--   * The first version of the SBOM guidelines (listed under CISG-2024-02, 3 October 2024) is no
--     longer published: CERT-In replaced it with version 2.0 (9 July 2025) under the same reference,
--     so we record that it existed and do not summarise it.

-- Migrations run before seed.sql on a fresh database, so make sure the framework row exists
-- (same values as seed.sql; seed.sql skips it if present).
insert into public.framework (code, name, category, type, description, placeholder) values
  ('CERTIN', 'CERT-In directions', 'India / Sector', 'LEGAL',
   'Cybersecurity agency directions, such as reporting certain cyber incidents quickly.', false)
on conflict (code) do nothing;

-- ---------- Wider value lists for a second law ----------
alter table public.law_instrument drop constraint law_instrument_kind_check;
alter table public.law_instrument add constraint law_instrument_kind_check
    check (kind in ('ACT', 'DRAFT_RULES', 'RULES', 'ORDER', 'NOTIFICATION', 'CORRIGENDUM',
                    'DIRECTIONS', 'GUIDELINES', 'FAQ', 'FORM'));

alter table public.law_instrument drop constraint law_instrument_status_check;
alter table public.law_instrument add constraint law_instrument_status_check
    check (status in ('IN_FORCE', 'PHASED', 'SUPERSEDED', 'IN_EFFECT', 'ARCHIVED'));

alter table public.law_provision drop constraint law_provision_topic_check;
alter table public.law_provision add constraint law_provision_topic_check
    check (topic in (
      -- DPDP
      'scope', 'notice-consent', 'consent-managers', 'legitimate-uses', 'security', 'breach', 'retention',
      'contact-grievance', 'children', 'sdf', 'rights', 'cross-border', 'exemptions', 'board',
      'appeals-penalties', 'government', 'general',
      -- CERT-In
      'certin-role', 'definitions', 'incident-reporting', 'contact-point', 'logs-records', 'clock-sync',
      'provider-records', 'info-requests', 'penalties', 'baseline-controls', 'access-passwords', 'patching',
      'backup-continuity', 'audit', 'app-security', 'supply-chain', 'ai-security', 'awareness',
      'sector-guidance'));

alter table public.law_provision drop constraint law_provision_applies_to_check;
alter table public.law_provision add constraint law_provision_applies_to_check
    check (applies_to in (
      'ALL_FIDUCIARIES', 'SDF', 'LARGE_PLATFORMS', 'CONSENT_MANAGERS', 'STATE', 'BOARD', 'GOVERNMENT',
      'INDIVIDUALS', 'GENERAL',
      'ALL_ENTITIES', 'MSME', 'CLOUD_VPN_DC', 'VIRTUAL_ASSET', 'GOVT_ENTITIES', 'AUDITORS', 'AUDITEES',
      'TECH_SUPPLIERS', 'CERT_IN'));

alter table public.law_provision drop constraint law_provision_starts_check;
alter table public.law_provision add constraint law_provision_starts_check
    check (starts in ('ON_ENACTMENT', 'ON_NOTIFICATION', 'AFTER_12_MONTHS', 'AFTER_18_MONTHS', 'NOT_ADOPTED',
                      'ON_PUBLICATION', 'ON_ISSUE', 'AFTER_60_DAYS'));

-- ---------- Instruments ----------
insert into public.law_instrument (framework_code, slug, kind, title, short_title, gazette_ref, issued_on, status, is_current, summary, what_changed, source_url, replaces_slug, sort) values
  -- The law
  ('CERTIN', 'it-act-certin-sections', 'ACT', 'Information Technology Act, 2000: sections 70A and 70B (inserted by the IT (Amendment) Act, 2008)', 'IT Act, ss. 70A-70B', 'Act No. 21 of 2000; inserted by Act No. 10 of 2009',
   '2009-10-27', 'IN_FORCE', true,
   'The two sections of the IT Act that set up India''s national cyber security agencies. Section 70B creates CERT-In, lists what it does and lets it demand information and give binding directions; section 70A creates the agency for critical information infrastructure. Both were added by the 2008 amendment and apply from 27 October 2009.',
   null, 'https://www.cert-in.org.in/s2cMainServlet?pageid=AUTHORITY', null, 1),
  ('CERTIN', 'certin-rules-2013', 'RULES', 'Information Technology (The Indian Computer Emergency Response Team and Manner of Performing Functions and Duties) Rules, 2013', 'CERT-In Rules 2013', 'G.S.R. 20(E)',
   '2014-01-16', 'IN_FORCE', true,
   'The Rules made under section 70B(5) that say how CERT-In works: its services, who it works with, the incident types that must be reported to it, how it may ask for information and give directions, the point of contact every organisation must name, and how non-compliance is handled. Called the 2013 Rules but notified on 16 January 2014.',
   null, 'https://www.cert-in.org.in/s2cMainServlet?pageid=AUTHORITY', null, 2),
  ('CERTIN', 'certin-directions-2022', 'DIRECTIONS', 'Directions under section 70B(6) of the IT Act relating to information security practices, procedure, prevention, response and reporting of cyber incidents for Safe & Trusted Internet', 'Cyber Security Directions 2022', 'No. 20(3)/2022-CERT-In',
   '2022-04-28', 'IN_FORCE', true,
   'CERT-In''s binding directions of 28 April 2022 to service providers, intermediaries, data centres, body corporate and government organisations. They set the 6-hour incident reporting deadline, a 180-day log retention rule, clock synchronisation with Indian time servers, a named point of contact, and record-keeping duties for cloud, VPN, data centre and virtual asset providers. In effect 60 days after issue; for MSMEs from 25 September 2022.',
   'Turns the 2013 Rules'' "report within a reasonable time" into a fixed 6-hour deadline, doubles the list of incident types to report from 10 to 20, and adds new duties on logs, clocks and customer records.',
   'https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf', null, 3),
  ('CERTIN', 'certin-directions-extension-2022', 'ORDER', 'Extension of timelines for enforcement of the Cyber Security Directions of 28 April 2022 for MSMEs and for validation of subscriber details by data centres, VPS, cloud and VPN providers', 'Extension for MSMEs (Jun 2022)', 'No. 20(3)/2022-CERT-In',
   '2022-06-27', 'IN_EFFECT', true,
   'Gives Micro, Small and Medium Enterprises (as classified by the MSME Ministry''s notification S.O. 1702(E) of 1 June 2020) until 25 September 2022 to comply with the Directions. Gives data centres, VPS, cloud and VPN providers the same date for validating customer names, addresses and contact numbers.',
   'Moves the start date of the Directions to 25 September 2022 for MSMEs, and of paragraph (v) items a and f for data centre, VPS, cloud and VPN providers.',
   'https://www.cert-in.org.in/PDF/CERT-In_directions_extension_MSMEs_and_validation_27.06.2022.pdf', 'certin-directions-2022', 4),

  -- Guidelines with obligations or a clear business audience (own tabs on the guidelines page)
  ('CERTIN', 'certin-msme-controls-2025', 'GUIDELINES', '15 Elemental Cyber Defense Controls for Micro, Small and Medium Enterprises (MSMEs)', '15 controls for MSMEs (2025)', 'CISG-2025-03, Version 1.0',
   '2025-09-01', 'IN_EFFECT', true,
   'CERT-In''s minimum cyber security baseline written for MSMEs: 15 controls broken into 45 practical recommendations, from asset lists and firewalls to backups, passwords and yearly vulnerability checks. MSMEs can use it to assess themselves and may get a yearly baseline audit from a CERT-In empanelled auditor. It is a baseline, not a full programme.',
   null, 'https://www.cert-in.org.in/PDF/Elemental_Cyber_Defense_Controls_for_MSME.pdf', null, 10),
  ('CERTIN', 'certin-audit-policy-2025', 'GUIDELINES', 'Comprehensive Cyber Security Audit Policy Guidelines', 'Audit policy guidelines (2025)', 'CISG-2025-02, Version 1.0',
   '2025-07-25', 'IN_EFFECT', true,
   'How cyber security audits should be run in India. Issued under CERT-In''s section 70B powers and stated to be binding on CERT-In empanelled auditors and on the auditee organisations covered. Sets a minimum of one comprehensive audit a year, an audit after every major change, duties for the organisation being audited, and a 5-day deadline for auditors to share audit data with CERT-In.',
   null, 'https://www.cert-in.org.in/PDF/Comprehensive_Cyber_Security_Audit_Policy_Guidelines.pdf', null, 11),
  ('CERTIN', 'certin-govt-guidelines-2023', 'GUIDELINES', 'Guidelines on Information Security Practices for Government Entities', 'Government entities (2023)', 'CISG-2023-01',
   '2023-06-29', 'IN_EFFECT', true,
   'A baseline of security practices for central ministries, departments, their attached offices, public sector enterprises and other government agencies, issued under section 70B(4)(e). Covers 14 areas from policy and network security to hardening, monitoring and audits. Private businesses that supply government often meet these expectations in contracts.',
   null, 'https://www.cert-in.org.in/PDF/guidelinesgovtentities.pdf', null, 12),
  ('CERTIN', 'certin-secure-app-2024', 'GUIDELINES', 'Guidelines for Secure Application Design, Development, Implementation and Operations', 'Secure applications (2024)', 'CISG-2024-01',
   '2024-01-25', 'IN_EFFECT', true,
   'Security practices for organisations that build applications or outsource their development, especially for the government sector, in four phases: secure design, secure development, testing for flaws, and secure deployment and operations.',
   null, 'https://www.cert-in.org.in/s2cMainServlet?pageid=GUIDLNVIEW02&refcode=CISG-2024-01', null, 13),
  ('CERTIN', 'certin-sbom-2024', 'GUIDELINES', 'Technical Guidelines on Software Bill of Materials (SBOM), Version 1.0', 'SBOM guidelines v1 (2024)', 'CISG-2024-02',
   '2024-10-03', 'SUPERSEDED', false,
   'The first version of CERT-In''s SBOM guidelines, dated 3 October 2024 in CERT-In''s Guidelines list. CERT-In now publishes only version 2.0 under the same reference, so the earlier text is no longer available on its site and we do not summarise it.',
   null, null, null, 14),
  ('CERTIN', 'certin-sbom-2025', 'GUIDELINES', 'Technical Guidelines on SBOM, QBOM and CBOM, AIBOM and HBOM, Version 2.0', 'SBOM, QBOM, AIBOM, HBOM v2 (2025)', 'CISG-2024-02, Version 2.0',
   '2025-07-09', 'IN_EFFECT', true,
   'Technical guidance on "bills of materials": machine-readable lists of the components inside software (SBOM), cryptography and quantum-vulnerable algorithms (CBOM and QBOM), AI systems (AIBOM) and hardware (HBOM). Aimed mainly at government, public sector, essential services and software exporters, as buyers, developers and integrators.',
   'Version 2.0 replaces the 2024 SBOM guidelines and extends them beyond software to cryptography (QBOM and CBOM), AI systems (AIBOM) and hardware (HBOM), each with its own minimum elements.',
   'https://www.cert-in.org.in/PDF/TechnicalGuidelines-on-SBOM,QBOM&CBOM,AIBOM_and_HBOM_ver2.0.pdf', 'certin-sbom-2024', 15),
  ('CERTIN', 'certin-oem-ai-2026', 'GUIDELINES', 'Guidelines regarding AI-Accelerated Vulnerability Protection and Response Requirements for Original Equipment Manufacturers (OEMs) and Technology Providers', 'OEMs and tech providers: AI-era vulnerabilities (2026)', 'CISG-2026-03, Version 1.0',
   '2026-06-10', 'IN_EFFECT', true,
   'Recommendations for every OEM and technology provider supplying products or services to Indian organisations (software vendors, hardware makers, cloud and managed service providers, integrators): continuous vulnerability testing including AI-assisted testing, immediate disclosure of critical and high flaws to customers and CERT-In, faster patching, and bills of materials for customers.',
   null, 'https://www.cert-in.org.in/s2cMainServlet?pageid=GUIDLNVIEW02&refcode=CISG-2026-03', null, 16),
  ('CERTIN', 'certin-ai-blueprint-2026', 'GUIDELINES', 'Blueprint for Reducing Exposure and Defending against AI-Assisted Vulnerabilities Exploitation in Digital Infrastructure', 'Defending against AI-assisted attacks (2026)', 'CISG-2026-02, Version 1.0',
   '2026-05-25', 'IN_EFFECT', true,
   'A practical framework for organisations to cut their exposure to attacks that use AI for reconnaissance, phishing, malware and exploitation, with defensive principles, controls, monitoring, patching, incident response, safe AI adoption and a phased roadmap starting with steps for the first week.',
   null, 'https://www.cert-in.org.in/PDF/Blueprint_for_Defending_against_AI_Assisted_Exploitation.pdf', null, 17),
  ('CERTIN', 'certin-ai-audit-2026', 'GUIDELINES', 'Artificial Intelligence (AI) Security Auditing Guidelines', 'AI security auditing (2026)', 'CISG-2026-04, Version 1.0',
   '2026-11-04', 'IN_EFFECT', true,
   'A framework for auditing AI systems, whether built in-house, bought, used through APIs or based on open-source models. AI systems are put in risk tiers that decide how deep and how often the audit is, and audits cover nine core domains plus extra checks for generative, agentic and other advanced AI.',
   null, 'https://www.cert-in.org.in/PDF/AI_Security_Auditing_Guidelines.pdf', null, 18),
  ('CERTIN', 'certin-smart-city-2025', 'GUIDELINES', 'Cyber Security Guidelines for Smart City Infrastructure', 'Smart city infrastructure (2025)', 'CISG-2025-01',
   '2025-02-17', 'IN_EFFECT', true,
   'Cyber security guidance across the life of a smart city project, from planning to operation: architecture, networks, identity, data, command and control centres, IoT, AI, APIs, continuity, incident response, supply chain and audits.',
   null, 'https://www.cert-in.org.in/PDF/Guidelines_for_Smart_City_Infrastructure.pdf', null, 19),
  ('CERTIN', 'certin-space-2026', 'GUIDELINES', 'Cyber Security Framework and Guidelines for Space including Satellite Communication', 'Space and satellite communication (2026)', 'CISG-2026-01',
   '2026-02-26', 'IN_EFFECT', true,
   'A framework for securing space systems and satellite communication, developed by CERT-In with the SatCom Industry Association (SIA-India): principles, controls for each segment, incident response, risk management, governance, security testing and certification, with a self-assessment checklist.',
   null, 'https://www.cert-in.org.in/PDF/CyberSecurityFrameworkGuideline_for_space.pdf', null, 20),
  ('CERTIN', 'certin-guidelines-2003-2011', 'GUIDELINES', 'Older CERT-In security guidelines, 2003 to 2011', 'Older guidelines (2003-2011)', 'CISG-2003-01 to CISG-2011-03',
   '2011-11-25', 'ARCHIVED', false,
   'The 21 technical guidelines CERT-In published between 2003 and 2011, still listed on its site. Many cover products and versions that are long out of support, so read them as background, not current practice.',
   null, 'https://www.cert-in.org.in/s2cMainServlet?pageid=GUIDLNVIEW01', null, 30),

  -- Supporting documents
  ('CERTIN', 'it-amendment-commencement-2009', 'NOTIFICATION', 'Commencement of the Information Technology (Amendment) Act, 2008', 'Amendment in force (Oct 2009)', 'S.O. 2689(E)',
   '2009-10-27', 'IN_EFFECT', true,
   'Issued under section 1(2) of the IT (Amendment) Act, 2008. Brings the whole amending Act, including the new sections 70A and 70B, into force on 27 October 2009.',
   null, 'https://www.cert-in.org.in/s2cMainServlet?pageid=AUTHORITY', null, 40),
  ('CERTIN', 'certin-appointment-2009', 'NOTIFICATION', 'Appointment of the Indian Computer Emergency Response Team under section 70B(1)', 'CERT-In appointed (Oct 2009)', 'S.O. 2690(E)',
   '2009-10-27', 'IN_EFFECT', true,
   'Issued under section 70B(1). Appoints the Indian Computer Emergency Response Team, then part of the Department of Information Technology at Electronics Niketan, New Delhi, as the agency for the purposes of the IT Act.',
   null, 'https://www.cert-in.org.in/s2cMainServlet?pageid=AUTHORITY', null, 41),
  ('CERTIN', 'certin-nomenclature-2009', 'NOTIFICATION', 'Changes in the nomenclature of CERT-In and the post of Director', 'Name and Director General (Dec 2009)', 'No. 1(5)/2007-Pers.I',
   '2009-12-01', 'IN_EFFECT', true,
   'A Department of Information Technology notification following the 2008 amendment. The body known as Computer Emergency Response Team - India becomes the Indian Computer Emergency Response Team and serves as the nodal agency for cyber security; its head becomes the Director General.',
   null, 'https://www.cert-in.org.in/s2cMainServlet?pageid=AUTHORITY', null, 42),
  ('CERTIN', 'certin-traffic-data-2016', 'NOTIFICATION', 'Authorisation of CERT-In to monitor and collect traffic data under section 69B(1)', 'Traffic data authorisation (Apr 2016)', 'S.O. 1581(E)',
   '2016-04-26', 'IN_EFFECT', true,
   'Issued under section 69B(1) of the IT Act. Authorises CERT-In, to enhance cyber security and to identify, analyse and prevent intrusion or the spread of computer contaminants, to monitor and collect traffic data or information in any computer resource. Rule 14(2) of the 2013 Rules refers to this power.',
   null, 'https://www.cert-in.org.in/s2cMainServlet?pageid=AUTHORITY', null, 43),
  ('CERTIN', 'certin-directions-faq-2022', 'FAQ', 'Frequently Asked Questions on the Cyber Security Directions of 28 April 2022', 'FAQs on the Directions (May 2022)', null,
   '2022-05-18', 'IN_EFFECT', true,
   'CERT-In''s 44 answers explaining the Directions, with an annexure describing each incident type. The FAQ says it is not a legal document and does not change the Act, the Rules or the Directions. The date is the one in the PDF file; the document itself says May 2022.',
   null, 'https://www.cert-in.org.in/PDF/FAQs_on_CyberSecurityDirections_May2022.pdf', null, 44),
  ('CERTIN', 'certin-incident-form', 'FORM', 'CERT-In Incident Reporting Form', 'Incident reporting form', null,
   '2022-04-28', 'IN_EFFECT', true,
   'The form CERT-In publishes for reporting a cyber security incident: who is reporting, the affected entity, the incident type (the same 20 types as the 2022 Directions), and incident details. The Directions say methods and formats of reporting are published on CERT-In''s website. The date shown is the Directions'' date: the form itself carries none.',
   null, 'https://www.cert-in.org.in/PDF/certinirform.pdf', null, 45),
  ('CERTIN', 'certin-vulnerability-form', 'FORM', 'CERT-In Vulnerability Report Form', 'Vulnerability report form', null,
   '2014-01-16', 'IN_EFFECT', true,
   'The form for reporting a software or hardware vulnerability to CERT-In: reporter details, vulnerability type, affected system, description, consequences and suggested fix. Rule 12(1)(b) says vulnerability reporting formats are published on CERT-In''s website; per the FAQ, reporting a vulnerability on its own is voluntary. The date shown is the Rules'' date: the form carries none.',
   null, 'https://www.cert-in.org.in/PDF/Vul_Report.pdf', null, 46)
on conflict (slug) do nothing;

-- ---------- Provisions ----------
insert into public.law_provision (instrument_id, ref, label, title, chapter, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, sort)
select i.instrument_id, v.ref, v.label, v.title, v.chapter, v.topic, v.applies_to, v.summary, v.msme_note, v.starts, v.effective_on::date, v.change_type, v.change_note, v.sort
from public.law_instrument i
join (values
  -- IT Act
  ('it-act-certin-sections', 's-70a', 'Section 70A', 'National agency for critical information infrastructure', 'Cyber security agencies', 'certin-role', 'GOVERNMENT',
   'The Central Government may designate a government organisation as the national nodal agency for protecting Critical Information Infrastructure. That agency is responsible for all protection measures, including research and development.',
   null, 'ON_NOTIFICATION', '2009-10-27', null, null, 1),
  ('it-act-certin-sections', 's-70b-1', 'Section 70B(1)-(3)', 'CERT-In is created', 'Cyber security agencies', 'certin-role', 'GOVERNMENT',
   'The Central Government appoints a government agency called the Indian Computer Emergency Response Team, headed by a Director-General, with staff and service terms set by rules.',
   null, 'ON_NOTIFICATION', '2009-10-27', null, null, 2),
  ('it-act-certin-sections', 's-70b-4', 'Section 70B(4)', 'What CERT-In does', 'Cyber security agencies', 'certin-role', 'CERT_IN',
   'CERT-In is the national agency for:
- collecting, analysing and sharing information on cyber incidents
- forecasts and alerts of cyber security incidents
- emergency measures for handling incidents
- coordinating incident response
- issuing guidelines, advisories, vulnerability notes and white papers on security practices, prevention, response and reporting
- other cyber security functions set by rules',
   'CERT-In advisories and guidelines come from clause (e). Following them is good practice and is often asked for by customers and auditors.', 'ON_NOTIFICATION', '2009-10-27', null, null, 3),
  ('it-act-certin-sections', 's-70b-6', 'Section 70B(6)', 'Power to call for information and give directions', 'Cyber security agencies', 'info-requests', 'ALL_ENTITIES',
   'To carry out its functions, CERT-In may call for information from, and give directions to, service providers, intermediaries, data centres, body corporate and any other person.',
   'This is the power behind the 2022 Directions. "Body corporate" includes companies, firms and sole proprietorships doing business, so it reaches small businesses too.', 'ON_NOTIFICATION', '2009-10-27', null, null, 4),
  ('it-act-certin-sections', 's-70b-7', 'Section 70B(7)-(8)', 'Penalty for not complying', 'Cyber security agencies', 'penalties', 'ALL_ENTITIES',
   'Not providing information CERT-In calls for, or not following its directions under sub-section (6), is punishable with imprisonment of up to one year, a fine of up to one lakh rupees, or both. A court acts only on a complaint by an officer CERT-In authorises.',
   'The penalty applies to the Directions as well. CERT-In''s FAQ says it will use this power reasonably, when non-compliance is deliberate.', 'ON_NOTIFICATION', '2009-10-27', null, null, 5),

  -- 2013 Rules
  ('certin-rules-2013', 'r-1', 'Rule 1', 'Name and start', null, 'general', 'GENERAL',
   'Names the Rules and brings them into force on publication in the Gazette (16 January 2014).', null, 'ON_PUBLICATION', '2014-01-16', null, null, 1),
  ('certin-rules-2013', 'r-2', 'Rule 2', 'Definitions', null, 'definitions', 'GENERAL',
   'Defines the key terms. In short:
- cyber security incident: a real or suspected adverse event that breaks a security policy and leads to unauthorised access, disruption, misuse of a computer resource or unauthorised changes to data
- cyber incident: a wider term covering events that harm critical services, public safety, public confidence or the economy
- cyber security breach: unauthorised acquisition or use of data that compromises its confidentiality, integrity or availability
- vulnerability: a flaw in hardware or software that can be exploited
- security policy: documented rules and processes for protecting information',
   'An incident counts even if it is only suspected. The 2022 Directions use the same meanings.', 'ON_PUBLICATION', '2014-01-16', null, null, 2),
  ('certin-rules-2013', 'r-3-7', 'Rules 3 to 7', 'Where CERT-In sits and whom it serves', null, 'certin-role', 'CERT_IN',
   'CERT-In works under the IT department of the Ministry (now MeitY) at Electronics Niketan, New Delhi, runs 24 hours a day every day, is advised by an Advisory Committee chaired by the department''s Secretary, and serves the Indian cyber community.',
   null, 'ON_PUBLICATION', '2014-01-16', null, null, 3),
  ('certin-rules-2013', 'r-8-9', 'Rules 8 and 9', 'Functions and services', null, 'certin-role', 'CERT_IN',
   'CERT-In is the trusted referral agency for cyber users in India. Its services are incident response, prediction and prevention, analysis and forensics, security assurance and audits, awareness, training, and scanning cyberspace for vulnerabilities and malicious activity.',
   'Rule 9''s "security assurance and audits" is the basis for CERT-In''s empanelled auditors.', 'ON_PUBLICATION', '2014-01-16', null, null, 4),
  ('certin-rules-2013', 'r-10', 'Rule 10', 'Stakeholders', null, 'certin-role', 'CERT_IN',
   'CERT-In works with sectoral CERTs, intermediaries, registries and domain registrars, industry, IT vendors, academia, law enforcement, individuals, international CERTs, the critical infrastructure agency and the Department of Telecommunications.',
   null, 'ON_PUBLICATION', '2014-01-16', null, null, 5),
  ('certin-rules-2013', 'r-11', 'Rule 11', 'Priorities and support', null, 'certin-role', 'CERT_IN',
   'CERT-In handles all incident types but prioritises threats to human safety first, then severe attacks on public information infrastructure, then large-scale or frequent incidents, then compromised user accounts. The owner of a computer resource stays responsible for its security.',
   'CERT-In helps, but securing your systems remains your job.', 'ON_PUBLICATION', '2014-01-16', null, null, 6),
  ('certin-rules-2013', 'r-12', 'Rule 12', 'Reporting incidents to CERT-In', null, 'incident-reporting', 'ALL_ENTITIES',
   'Anyone affected by a cyber security incident may report it. The incident types in the Annexure must be reported as early as possible; service providers, intermediaries, data centres and body corporate must report them within a reasonable time of the incident or of noticing it. Reporting methods and formats are published on CERT-In''s website. CERT-In shares critical-sector information with the critical infrastructure agency.',
   'The 2022 Directions replaced "a reasonable time" with a firm 6 hours.', 'ON_PUBLICATION', '2014-01-16', null, null, 7),
  ('certin-rules-2013', 'r-13', 'Rule 13', 'What CERT-In may disclose', null, 'incident-reporting', 'GENERAL',
   'CERT-In keeps incident information confidential. It does not reveal who was affected or who reported without written consent or a court order, but may publish general trends and may share information with stakeholders for national security, public order or cyber security reasons.',
   'A report to CERT-In is not published under your name.', 'ON_PUBLICATION', '2014-01-16', null, null, 8),
  ('certin-rules-2013', 'r-14', 'Rule 14', 'Requests for information', null, 'info-requests', 'ALL_ENTITIES',
   'An officer of at least Deputy Secretary rank may ask service providers, intermediaries, data centres, body corporate and others for information. The answer must come in the time and format the request sets, through channels such as signed email, fax, registered post or a secure upload. CERT-In may also monitor traffic data under section 69B.',
   'Answer on time and in the format asked for. A late or missing answer counts as non-compliance.', 'ON_PUBLICATION', '2014-01-16', null, null, 9),
  ('certin-rules-2013', 'r-15', 'Rule 15', 'Directions for compliance', null, 'info-requests', 'ALL_ENTITIES',
   'An officer of at least Director rank, designated by the Director General, may issue directions or advisories by signed email, fax or registered post. Recipients must comply and report back within the time and manner given.',
   null, 'ON_PUBLICATION', '2014-01-16', null, null, 10),
  ('certin-rules-2013', 'r-16', 'Rule 16', 'Non-compliance report', null, 'penalties', 'CERT_IN',
   'If a direction is not followed in time, the officer reports it to the Director General within two days of the deadline.', null, 'ON_PUBLICATION', '2014-01-16', null, null, 11),
  ('certin-rules-2013', 'r-17', 'Rule 17', 'Point of contact', null, 'contact-point', 'ALL_ENTITIES',
   'Service providers, intermediaries, data centres and body corporate must name a Point of Contact for CERT-In, send the details in CERT-In''s format and keep them updated. CERT-In sends its requests and directions to that person.',
   'Pick one person (and a backup) and send their details to CERT-In.', 'ON_PUBLICATION', '2014-01-16', null, null, 12),
  ('certin-rules-2013', 'r-18-20', 'Rules 18 to 20', 'Review Committee and prosecution', null, 'penalties', 'GOVERNMENT',
   'Cases of non-compliance go to a Review Committee chaired by the department''s Secretary, which can treat them as an offence under section 70B(7). On that basis the Director General authorises an officer to file a complaint in court.',
   null, 'ON_PUBLICATION', '2014-01-16', null, null, 13),
  ('certin-rules-2013', 'annex', 'Annexure', 'Incident types that must be reported', null, 'incident-reporting', 'ALL_ENTITIES',
   'Ten incident types must be reported to CERT-In:
- targeted scanning or probing of critical networks or systems
- compromise of critical systems or information
- unauthorised access to IT systems or data
- website defacement or intrusion, such as inserting malicious code or links
- malicious code attacks (virus, worm, Trojan, botnets, spyware)
- attacks on servers (database, mail, DNS) and network devices such as routers
- identity theft, spoofing and phishing
- denial of service and distributed denial of service attacks
- attacks on critical infrastructure, SCADA systems and wireless networks
- attacks on applications such as e-governance and e-commerce',
   'The 2022 Directions extended this list to 20 types.', 'ON_PUBLICATION', '2014-01-16', null, null, 14),

  -- 2022 Directions
  ('certin-directions-2022', 'p-i', 'Paragraph (i)', 'Synchronise clocks', null, 'clock-sync', 'ALL_ENTITIES',
   'Connect all ICT systems to the time servers of the National Informatics Centre (NIC) or the National Physical Laboratory (NPL), or to servers traceable to them. Entities spread across countries may use another accurate standard time source, as long as it does not drift from NIC and NPL time.',
   'Point your network''s time server, router or domain controller at samay1.nic.in, samay2.nic.in or time.nplindia.org (servers named in the FAQ). Cloud customers may keep the cloud''s own time service.', 'AFTER_60_DAYS', '2022-06-28', 'NEW', 'Not in the 2013 Rules.', 1),
  ('certin-directions-2022', 'p-ii', 'Paragraph (ii)', 'Report incidents within 6 hours', null, 'incident-reporting', 'ALL_ENTITIES',
   'Service providers, intermediaries, data centres, body corporate and government organisations must report the incidents listed in Annexure I to CERT-In within 6 hours of noticing them or being told about them, by email (incident@cert-in.org.in), phone (1800-11-4949) or fax (1800-11-6969).',
   'Write an incident response plan that names who calls CERT-In and keep the reporting form ready. Report what you know within 6 hours and send the rest later.', 'AFTER_60_DAYS', '2022-06-28', 'CHANGED', 'The 2013 Rules said "within a reasonable time". The Directions fix it at 6 hours and add government organisations.', 2),
  ('certin-directions-2022', 'p-iii', 'Paragraph (iii)', 'Help CERT-In and name a point of contact', null, 'contact-point', 'ALL_ENTITIES',
   'When CERT-In orders it for incident response or prevention, take the action or give the information or help asked for, in the format and time set (up to near real-time); otherwise it counts as non-compliance. Name a Point of Contact and send the details to CERT-In (info@cert-in.org.in) in the Annexure II format: name, designation, organisation, address, email, mobile, office phone and fax.',
   'Send your point-of-contact details to info@cert-in.org.in and update them when the person changes.', 'AFTER_60_DAYS', '2022-06-28', 'CHANGED', 'Rule 17 already required a point of contact. The Directions add a fixed format, extend it to government organisations and tie it to a duty to act on CERT-In''s orders.', 3),
  ('certin-directions-2022', 'p-iv', 'Paragraph (iv)', 'Keep logs for 180 days', null, 'logs-records', 'ALL_ENTITIES',
   'Enable logs on all ICT systems and keep them securely for a rolling 180 days within Indian jurisdiction. Give them to CERT-In with an incident report or when ordered.',
   'Turn on logging for firewalls, servers, email, VPN and key applications, and keep at least 180 days. The FAQ allows copies outside India if you can produce them to CERT-In in reasonable time.', 'AFTER_60_DAYS', '2022-06-28', 'NEW', 'Not in the 2013 Rules.', 4),
  ('certin-directions-2022', 'p-v', 'Paragraph (v)', 'Customer records for data centres, VPS, cloud and VPN providers', null, 'provider-records', 'CLOUD_VPN_DC',
   'Data centres, virtual private server, cloud and VPN service providers must register and keep, for 5 years (or longer if a law says so) after a customer leaves:
- a. validated customer names
- b. period of hire with dates
- c. IPs allotted or used
- d. email, IP address and time stamp used at sign-up
- e. purpose of hiring the service
- f. validated address and contact numbers
- g. ownership pattern of the customer',
   'Only for businesses that sell hosting, cloud or public VPN services. Corporate VPNs for your own staff are not covered (FAQ Q34).', 'AFTER_60_DAYS', '2022-06-28', 'NEW', 'Not in the 2013 Rules.', 5),
  ('certin-directions-2022', 'p-vi', 'Paragraph (vi)', 'KYC and transaction records for virtual asset providers', null, 'provider-records', 'VIRTUAL_ASSET',
   'Virtual asset service providers, exchanges and custodian wallet providers must keep KYC information and financial transaction records for five years, detailed enough to rebuild each transaction (parties, IP addresses with time stamps and time zones, transaction ID, keys or addresses, nature, date and amount). Annexure III lists the accepted KYC documents.',
   'Only for crypto and other virtual asset businesses.', 'AFTER_60_DAYS', '2022-06-28', 'NEW', 'Not in the 2013 Rules.', 6),
  ('certin-directions-2022', 'p-start', 'Closing paragraphs', 'Meanings, non-compliance and start date', null, 'penalties', 'ALL_ENTITIES',
   'Terms have the meanings in the IT Act and the 2013 Rules. Entities must give CERT-In the details it asks for after any incident; failure or non-compliance may lead to action under section 70B(7) and other laws. The Directions take effect 60 days after issue.',
   'MSMEs got until 25 September 2022 (see the June 2022 extension).', 'AFTER_60_DAYS', '2022-06-28', null, null, 7),
  ('certin-directions-2022', 'annex-1', 'Annexure I', 'The 20 incident types to report', null, 'incident-reporting', 'ALL_ENTITIES',
   'The ten types from the 2013 Rules, widened (ransomware and cryptominers added to malicious code; operational technology added to critical infrastructure attacks), plus ten more:
- data breach and data leak
- attacks on IoT devices and their systems
- attacks affecting digital payment systems
- attacks through malicious mobile apps, and fake mobile apps
- unauthorised access to social media accounts
- attacks on cloud systems
- attacks on systems for big data, blockchain, virtual assets, robotics, 3D/4D printing, additive manufacturing and drones
- attacks on AI and machine learning systems',
   'A data breach, ransomware, a hacked website or a taken-over company social media account all have to be reported within 6 hours.', 'AFTER_60_DAYS', '2022-06-28', 'CHANGED', 'The Rules'' Annexure had 10 types; the Directions list 20.', 8),
  ('certin-directions-2022', 'annex-2', 'Annexure II', 'Point of contact format', null, 'contact-point', 'ALL_ENTITIES',
   'The details to send: name, designation, organisation name, office address, email, mobile number, office phone and office fax.', null, 'AFTER_60_DAYS', '2022-06-28', null, null, 9),
  ('certin-directions-2022', 'annex-3', 'Annexure III', 'KYC documents', null, 'provider-records', 'VIRTUAL_ASSET',
   'Accepted identity documents follow the RBI KYC Directions 2016, the SEBI circular of 24 April 2020 and the DoT notice of 21 September 2021 (passport, driving licence, proof of Aadhaar, voter ID, NREGA job card, NPR letter, validated phone number, trading and bank account details). For business customers, the RBI customer due diligence documents apply.',
   null, 'AFTER_60_DAYS', '2022-06-28', null, null, 10),

  -- Extension order
  ('certin-directions-extension-2022', 'p-1', 'Paragraph 1', 'MSMEs: Directions apply from 25 September 2022', null, 'general', 'MSME',
   'For micro, small and medium enterprises classified under the MSME Ministry''s notification S.O. 1702(E) of 1 June 2020, the Directions take effect on 25 September 2022, to give time to build capacity.',
   'If your business is an MSME, the Directions have applied to you since 25 September 2022.', 'ON_ISSUE', '2022-09-25', 'AMENDED', 'Start date for MSMEs moved from 60 days after issue to 25 September 2022.', 1),
  ('certin-directions-extension-2022', 'p-2', 'Paragraph 2', 'Validated customer names and addresses: from 25 September 2022', null, 'provider-records', 'CLOUD_VPN_DC',
   'For data centres, VPS, cloud and VPN providers, the duty to register and keep validated customer names (item a) and validated addresses and contact numbers (item f) under paragraph (v) takes effect on 25 September 2022.',
   null, 'ON_ISSUE', '2022-09-25', 'AMENDED', 'Items a and f of paragraph (v) start on 25 September 2022 instead of 60 days after issue.', 2),

  -- 15 controls for MSMEs
  ('certin-msme-controls-2025', 'c-01', 'Control 1', 'Effective asset management', 'The 15 controls', 'baseline-controls', 'MSME',
   'Keep one up-to-date inventory of all hardware, software and information assets, labelled and classified, and track each asset from purchase to secure disposal.', 'Start with a spreadsheet of devices, software and data, with an owner for each.', 'ON_ISSUE', '2025-09-01', null, null, 1),
  ('certin-msme-controls-2025', 'c-02', 'Control 2', 'Network and email security', 'The 15 controls', 'baseline-controls', 'MSME',
   'Use perimeter and host firewalls, secure Wi-Fi (WPA2/WPA3, no default passwords, separate guest network), encrypted VPN with MFA for remote work, and SPF, DKIM and DMARC on email.', 'Ask your email provider to switch on SPF, DKIM and DMARC for your domain.', 'ON_ISSUE', '2025-09-01', null, null, 2),
  ('certin-msme-controls-2025', 'c-03', 'Control 3', 'Endpoint and mobile security', 'The 15 controls', 'baseline-controls', 'MSME',
   'Licensed antivirus or endpoint protection on every device, built-in OS protections left on, no pirated software, installs limited to authorised staff, alerts from CERT-In''s Cyber Swachhta Kendra, and control of USB drives.', null, 'ON_ISSUE', '2025-09-01', null, null, 3),
  ('certin-msme-controls-2025', 'c-04', 'Control 4', 'Secure configurations', 'The 15 controls', 'baseline-controls', 'MSME',
   'Apply approved baseline configurations to servers, endpoints, network devices and software; switch off unused ports, services and features; remove unused software and change default passwords before use.', null, 'ON_ISSUE', '2025-09-01', null, null, 4),
  ('certin-msme-controls-2025', 'c-05', 'Control 5', 'Patch management', 'The 15 controls', 'patching', 'MSME',
   'Apply security updates to operating systems, applications and firmware regularly, and follow vendor and CERT-In advisories.', 'Turn on automatic updates wherever you can.', 'ON_ISSUE', '2025-09-01', null, null, 5),
  ('certin-msme-controls-2025', 'c-06', 'Control 6', 'Incident management', 'The 15 controls', 'incident-reporting', 'MSME',
   'Write and test an incident response plan, and follow the 2022 Directions, including reporting incidents to CERT-In within 6 hours.', 'BizGuard''s CERTIN-01 requirement tracks evidence for this.', 'ON_ISSUE', '2025-09-01', null, null, 6),
  ('certin-msme-controls-2025', 'c-07', 'Control 7', 'Logging and monitoring', 'The 15 controls', 'logs-records', 'MSME',
   'Log all key ICT systems and keep system and application logs for at least 180 days, stored securely in India; monitor network and privileged-user activity; consider monitoring tools.', null, 'ON_ISSUE', '2025-09-01', null, null, 7),
  ('certin-msme-controls-2025', 'c-08', 'Control 8', 'Awareness and training', 'The 15 controls', 'awareness', 'MSME',
   'Basic security awareness training at least twice a year for all staff and contractors (phishing, passwords, social engineering, BYOD, safe internet use), and take part in CERT-In workshops and drills.', null, 'ON_ISSUE', '2025-09-01', null, null, 8),
  ('certin-msme-controls-2025', 'c-09', 'Control 9', 'Third-party risk management', 'The 15 controls', 'supply-chain', 'MSME',
   'Check vendors according to the risk they bring, and hold them to at least the same security standard as yourself.', null, 'ON_ISSUE', '2025-09-01', null, null, 9),
  ('certin-msme-controls-2025', 'c-10', 'Control 10', 'Data protection, backup and recovery', 'The 15 controls', 'backup-continuity', 'MSME',
   'Regular encrypted backups kept off-site and offline, tested restores, a minimum business continuity plan for critical applications, and secure disposal of media.', 'Keep at least one backup copy that is disconnected from your network.', 'ON_ISSUE', '2025-09-01', null, null, 10),
  ('certin-msme-controls-2025', 'c-11', 'Control 11', 'Governance and compliance', 'The 15 controls', 'contact-point', 'MSME',
   'Name a security in-charge as the single point of contact for CERT-In and regulators, adopt and periodically review an information security policy, and follow CERT-In and regulator guidelines and directions.', null, 'ON_ISSUE', '2025-09-01', null, null, 11),
  ('certin-msme-controls-2025', 'c-12', 'Control 12', 'Robust password policy', 'The 15 controls', 'access-passwords', 'MSME',
   'Strong unique passwords (8 to 12 characters or more, mixed character types), lock-out after 3 to 5 failed attempts, MFA on critical systems, admin accounts and remote access, and passwords stored hashed.', null, 'ON_ISSUE', '2025-09-01', null, null, 12),
  ('certin-msme-controls-2025', 'c-13', 'Control 13', 'Access control and identity management', 'The 15 controls', 'access-passwords', 'MSME',
   'One user ID per person, role-based access with least privilege, access reviews at least quarterly and on every role change or exit, and admin rights only where essential.', null, 'ON_ISSUE', '2025-09-01', null, null, 13),
  ('certin-msme-controls-2025', 'c-14', 'Control 14', 'Physical security', 'The 15 controls', 'baseline-controls', 'MSME',
   'Control and monitor physical access to server rooms and network equipment, and collect ID cards, laptops and drives from every leaver.', null, 'ON_ISSUE', '2025-09-01', null, null, 14),
  ('certin-msme-controls-2025', 'c-15', 'Control 15', 'Vulnerability audits and assessments', 'The 15 controls', 'audit', 'MSME',
   'An independent third-party vulnerability assessment of business-critical assets and applications at least once a year, timely fixes, and periodic risk assessments.', 'A CERT-In empanelled auditor can do the yearly assessment and a baseline audit against these controls.', 'ON_ISSUE', '2025-09-01', null, null, 15),
  ('certin-msme-controls-2025', 'use', 'Section 2', 'How to use the controls', 'About the document', 'audit', 'MSME',
   'MSMEs may self-assess against the 45 recommendations and may get a baseline audit from a CERT-In empanelled auditor at least once a year. Auditors must say the audit was against minimum requirements. The controls are a starting point: each business should add measures for its own risks.',
   null, 'ON_ISSUE', '2025-09-01', null, null, 16),

  -- Audit policy
  ('certin-audit-policy-2025', 'scope', 'Sections 2 and 4', 'Authority and who it binds', null, 'audit', 'AUDITEES',
   'Issued under CERT-In''s section 70B powers and stated to be binding on CERT-In empanelled auditing organisations and on auditee organisations covered by it, in both public and private sectors.',
   'Applies when you are audited by a CERT-In empanelled auditor.', 'ON_ISSUE', '2025-07-25', null, null, 1),
  ('certin-audit-policy-2025', 'freq', 'Sections 6 and 13.1.2', 'How often to audit', null, 'audit', 'AUDITEES',
   'A comprehensive audit of all ICT systems at least once a year, as a minimum; sectoral regulators may require more. Every major change (overhauls, migrations, configuration changes touching sensitive data or critical systems) needs a security audit before it goes live; minor changes go through normal change control.', null, 'ON_ISSUE', '2025-07-25', null, null, 2),
  ('certin-audit-policy-2025', 'auditee', 'Section 9', 'Duties of the organisation being audited', null, 'audit', 'AUDITEES',
   'In short:
- top management approves the audit programme, scope and fixes, in a time-bound way
- the head of the organisation signs off on accepted risks and exceptions
- fix reported vulnerabilities quickly and run follow-up audits
- run continuous internal assessments and require secure-by-design in development contracts
- keep version control, and do not change code after the audit certificate is issued
- own the whole audit process yourself; it cannot be delegated
- keep an asset inventory, patch, configure securely, apply least privilege and use MFA for remote access',
   null, 'ON_ISSUE', '2025-07-25', null, null, 3),
  ('certin-audit-policy-2025', 'critical', 'Section 13.1.3', 'Critical assets in scope', null, 'audit', 'AUDITEES',
   'The auditee identifies its critical databases and applications and makes sure they are inside the audit scope.', null, 'ON_ISSUE', '2025-07-25', null, null, 4),
  ('certin-audit-policy-2025', 'scoring', 'Section 5', 'Severity scoring', null, 'audit', 'AUDITORS',
   'Auditors rate findings with CVSS for severity and add EPSS for the likelihood of real-world exploitation.', null, 'ON_ISSUE', '2025-07-25', null, null, 5),
  ('certin-audit-policy-2025', 'share', 'Section 10.6', 'Audit data goes to CERT-In within 5 days', null, 'audit', 'AUDITORS',
   'Empanelled auditors must send audit information to CERT-In in its format within 5 days of finishing an audit, and must tell the auditee about this before starting. CERT-In keeps the data confidential.',
   'Expect your auditor to share audit metadata and reports with CERT-In.', 'ON_ISSUE', '2025-07-25', null, null, 6),
  ('certin-audit-policy-2025', 'sign', 'Section 9.5', 'Who signs the report', null, 'audit', 'AUDITORS',
   'Reports are signed by the auditors declared to CERT-In who did the work, reviewed by a reviewer outside the audit team, and authorised by the head of the auditing organisation. The certificate is signed by the lead auditor and that head.', null, 'ON_ISSUE', '2025-07-25', null, null, 7),
  ('certin-audit-policy-2025', 'conduct', 'Sections 10 and 19', 'Auditor conduct and consequences', null, 'audit', 'AUDITORS',
   'Empanelled auditors must keep audit information confidential, must not sub-let or outsource audits or break into systems, and face consequences under the terms of empanelment if they breach the guidelines.', null, 'ON_ISSUE', '2025-07-25', null, null, 8),

  -- Government entities
  ('certin-govt-guidelines-2023', 'scope', 'Section 2', 'Who it applies to', null, 'sector-guidance', 'GOVT_ENTITIES',
   'All central ministries, departments, secretariats and offices in the Allocation of Business Rules, their attached and subordinate offices, and government institutions, public sector enterprises and agencies under them.', null, 'ON_ISSUE', '2023-06-29', null, null, 1),
  ('certin-govt-guidelines-2023', 's-3', 'Section 3', 'Policy measures and the CISO', null, 'contact-point', 'GOVT_ENTITIES',
   'Each entity nominates a Chief Information Security Officer as its point of contact with CERT-In, backed by a dedicated cyber security team separate from IT operations, and puts security policies in place.', null, 'ON_ISSUE', '2023-06-29', null, null, 2),
  ('certin-govt-guidelines-2023', 's-4-10', 'Sections 4 to 10', 'Technical controls', null, 'baseline-controls', 'GOVT_ENTITIES',
   'Controls for network and infrastructure security, identity and access (complex passwords changed at least every 120 days, MFA, MFA for remote access), application security, data security, third-party access and outsourcing, cloud services, and hardening of systems (including NIC time servers on office systems).', null, 'ON_ISSUE', '2023-06-29', null, null, 3),
  ('certin-govt-guidelines-2023', 's-11-12', 'Sections 11 and 12', 'Training and social media', null, 'awareness', 'GOVT_ENTITIES',
   'User awareness and training, and rules for the secure use of official social media accounts.', null, 'ON_ISSUE', '2023-06-29', null, null, 4),
  ('certin-govt-guidelines-2023', 's-13-14', 'Sections 13 and 14', 'Patching, monitoring and incidents', null, 'incident-reporting', 'GOVT_ENTITIES',
   'Vulnerability and patch management, security monitoring with logs kept for a rolling 180 days, and reporting cyber incidents to CERT-In within 6 hours under the 2022 Directions.', null, 'ON_ISSUE', '2023-06-29', null, null, 5),
  ('certin-govt-guidelines-2023', 's-15', 'Section 15', 'Security audits', null, 'audit', 'GOVT_ENTITIES',
   'Internal information security audits at least once every 6 months, and third-party audits at least once a year, using CERT-In empanelled auditors.', null, 'ON_ISSUE', '2023-06-29', null, null, 6),
  ('certin-govt-guidelines-2023', 'annex-1', 'Annexure 1', 'Guidance for CISOs and employees', null, 'awareness', 'GOVT_ENTITIES',
   'Do''s and don''ts for central government CISOs and employees.', null, 'ON_ISSUE', '2023-06-29', null, null, 7),

  -- Secure applications
  ('certin-secure-app-2024', 'ph-1', 'Phase I', 'Security in design', null, 'app-security', 'TECH_SUPPLIERS',
   'Build security in from the start: security by design, a secure software development life cycle, and designers and developers trained in security.', null, 'ON_ISSUE', '2024-01-25', null, null, 1),
  ('certin-secure-app-2024', 'ph-2', 'Phase II', 'Secure development practices', null, 'app-security', 'TECH_SUPPLIERS',
   'Practices including sound authentication and session handling, cryptography, version control, input validation, threat modelling, a secure build environment, care with third-party and open-source components, trust boundaries and least privilege.', null, 'ON_ISSUE', '2024-01-25', null, null, 2),
  ('certin-secure-app-2024', 'ph-3', 'Phase III', 'Finding flaws', null, 'audit', 'TECH_SUPPLIERS',
   'Source code review, vulnerability assessment by CERT-In empanelled auditors, penetration testing, and logging and audit trails built into the application.', null, 'ON_ISSUE', '2024-01-25', null, null, 3),
  ('certin-secure-app-2024', 'ph-4', 'Phase IV', 'Secure deployment and operations', null, 'patching', 'TECH_SUPPLIERS',
   'No changes to an application after its audit, documented patch and update processes, and secure update and release practices to guard against supply-chain attacks.', null, 'ON_ISSUE', '2024-01-25', null, null, 4),

  -- SBOM v1 (not summarised)
  ('certin-sbom-2024', 'note', 'Note', 'Text no longer published', null, 'supply-chain', 'GENERAL',
   'CERT-In replaced this version with version 2.0 under the same reference. Read version 2.0.', null, 'ON_ISSUE', '2024-10-03', null, null, 1),

  -- SBOM v2
  ('certin-sbom-2025', 'scope', 'Section 2', 'Who should use it', null, 'supply-chain', 'TECH_SUPPLIERS',
   'Software consumers, software developers and system integrators or resellers, especially in government, the public sector, essential services and the software export and services industry. Government, public sector and essential services buyers are advised to require SBOMs in every software purchase.',
   'If you sell software to government or large companies, expect to be asked for an SBOM.', 'ON_ISSUE', '2025-07-09', null, null, 1),
  ('certin-sbom-2025', 'sbom', 'SBOM', 'Software bill of materials', null, 'supply-chain', 'TECH_SUPPLIERS',
   'A list of the components and dependencies inside a piece of software, in a standard format, with minimum elements set out in the guidelines, used for vulnerability tracking, licence checks and vendor risk.', null, 'ON_ISSUE', '2025-07-09', 'CHANGED', 'Carried over from version 1.0 and expanded.', 2),
  ('certin-sbom-2025', 'qbom', 'QBOM and CBOM', 'Cryptography bill of materials', null, 'supply-chain', 'TECH_SUPPLIERS',
   'An inventory of the cryptographic assets and algorithms a system uses, so that weak or quantum-vulnerable cryptography can be found and replaced.', null, 'ON_ISSUE', '2025-07-09', 'NEW', 'Not in version 1.0.', 3),
  ('certin-sbom-2025', 'aibom', 'AIBOM', 'AI bill of materials', null, 'ai-security', 'TECH_SUPPLIERS',
   'An inventory of the models, data sets and other components that make up an AI system.', null, 'ON_ISSUE', '2025-07-09', 'NEW', 'Not in version 1.0.', 4),
  ('certin-sbom-2025', 'hbom', 'HBOM', 'Hardware bill of materials', null, 'supply-chain', 'TECH_SUPPLIERS',
   'An inventory of the hardware components in a device or system.', null, 'ON_ISSUE', '2025-07-09', 'NEW', 'Not in version 1.0.', 5),

  -- OEM AI guidelines
  ('certin-oem-ai-2026', 's-2', 'Section 2', 'Continuous and AI-assisted vulnerability testing', null, 'patching', 'TECH_SUPPLIERS',
   'Test all products continuously, with traditional and AI-assisted methods (code and dependency analysis, threat modelling, penetration testing), assess the risk of AI features, keep bills of materials for hardware, software, cryptography and AI, share them with Indian customers and CERT-In, and keep evidence of AI-assisted security testing.', null, 'ON_ISSUE', '2026-06-10', null, null, 1),
  ('certin-oem-ai-2026', 's-2-1', 'Section 2.1', 'Tell customers and CERT-In immediately', null, 'incident-reporting', 'TECH_SUPPLIERS',
   'Report critical (CVSS 9.0 to 10.0) and high (7.0 to 8.9) vulnerabilities, zero-days and active exploitation to affected organisations and CERT-In immediately, with interim mitigations, indicators of compromise and timelines.', null, 'ON_ISSUE', '2026-06-10', null, null, 2),
  ('certin-oem-ai-2026', 's-3', 'Section 3', 'Faster patching', null, 'patching', 'TECH_SUPPLIERS',
   'Start validating a vulnerability as soon as it is found and patch within indicative timelines by severity, with shorter timelines for flaws likely to be exploited with AI and separate timelines for IT and operational technology. Set up automatic patch notices to customers and CERT-In.',
   'If you buy from such vendors, ask them how they meet these timelines.', 'ON_ISSUE', '2026-06-10', null, null, 3),

  -- AI blueprint
  ('certin-ai-blueprint-2026', 'principles', 'Sections 4 and 5', 'Threats and defensive principles', null, 'ai-security', 'ALL_ENTITIES',
   'Explains how attackers use AI for reconnaissance, phishing, malware and exploitation, and sets principles such as assuming a breach has happened.', null, 'ON_ISSUE', '2026-05-25', null, null, 1),
  ('certin-ai-blueprint-2026', 'controls', 'Sections 6 to 11', 'Governance, controls and response', null, 'ai-security', 'ALL_ENTITIES',
   'Governance and readiness, technical controls, AI-aware monitoring, vulnerability and patch management, incident response and resilience, and continuous security testing (where applicable by CERT-In empanelled auditors).', null, 'ON_ISSUE', '2026-05-25', null, null, 2),
  ('certin-ai-blueprint-2026', 'adoption', 'Section 12', 'Using AI safely', null, 'ai-security', 'ALL_ENTITIES',
   'Guardrails for an organisation''s own AI systems, such as human oversight, monitoring and logging, and reviewing dependencies, to prevent prompt injection, data leakage and misuse.', 'If staff use AI tools, set rules on what data may go into them.', 'ON_ISSUE', '2026-05-25', null, null, 3),
  ('certin-ai-blueprint-2026', 'roadmap', 'Section 13', 'Roadmap', null, 'ai-security', 'ALL_ENTITIES',
   'A phased, risk-based plan that starts with immediate risk reduction in the first week (governance and cutting exposure) and builds up controls, monitoring and resilience after that.', null, 'ON_ISSUE', '2026-05-25', null, null, 4),

  -- AI audit
  ('certin-ai-audit-2026', 'tiers', 'Risk tiers', 'Audit depth follows risk', null, 'ai-security', 'ALL_ENTITIES',
   'Each AI system gets a risk tier based on impact, autonomy, data sensitivity, scale, criticality, adversarial exposure and explainability. The tier sets audit depth, frequency, independence and documentation.', null, 'ON_ISSUE', '2026-11-04', null, null, 1),
  ('certin-ai-audit-2026', 'domains', 'Core audit domains', 'Nine domains', null, 'ai-security', 'ALL_ENTITIES',
   'The nine domains:
- governance and accountability
- data lifecycle, quality and privacy
- model risk management
- ethics, bias and fairness
- explainability and transparency
- security, adversarial resilience and incident reporting
- monitoring, drift and validation
- human oversight
- third-party and AI supply chain',
   null, 'ON_ISSUE', '2026-11-04', null, null, 2),
  ('certin-ai-audit-2026', 'advanced', 'Supplementary requirements', 'Generative and agentic AI', null, 'ai-security', 'ALL_ENTITIES',
   'Extra checks for generative AI, retrieval-augmented generation, agentic and multi-agent AI, multimodal and autonomous systems, covering risks like prompt injection, excessive agency, data poisoning and unsafe tool use.', null, 'ON_ISSUE', '2026-11-04', null, null, 3),
  ('certin-ai-audit-2026', 'who', 'Audience', 'Who it is for', null, 'audit', 'AUDITORS',
   'Government and public sector bodies, critical infrastructure operators, regulated and private organisations, AI developers and providers, internal and external auditors including CERT-In empanelled auditors.', null, 'ON_ISSUE', '2026-11-04', null, null, 4),

  -- Smart city
  ('certin-smart-city-2025', 'areas', 'Sections 1 to 19', 'What it covers', null, 'sector-guidance', 'GOVT_ENTITIES',
   'Threats to smart cities, standards, architecture and segmentation, networks, identity, data and privacy, command and control centres, IoT, AI, disaster recovery, legal compliance, APIs, training, incident response, monitoring, supply chain and SBOM, penetration testing and audits.',
   'Relevant if you supply systems or services to a smart city project.', 'ON_ISSUE', '2025-02-17', null, null, 1),

  -- Space
  ('certin-space-2026', 'areas', 'Sections 1 to 10', 'What it covers', null, 'sector-guidance', 'TECH_SUPPLIERS',
   'Regulatory context, threats to space systems, security principles, controls by segment (including ground networks and user access), incident detection and recovery, risk management, governance and compliance, and security testing and certification across the mission life cycle.', null, 'ON_ISSUE', '2026-02-26', null, null, 1),
  ('certin-space-2026', 'annex', 'Annexures A to D', 'Checklists and contacts', null, 'sector-guidance', 'TECH_SUPPLIERS',
   'Key threats and mitigations, a self-assessment maturity checklist, CERT-In''s incident reporting format, and CERT-In contacts.', null, 'ON_ISSUE', '2026-02-26', null, null, 2),

  -- Notifications
  ('it-amendment-commencement-2009', 'p-1', 'Notification', 'In force from 27 October 2009', null, 'general', 'GENERAL',
   'The IT (Amendment) Act, 2008 (10 of 2009), including sections 70A and 70B, comes into force on 27 October 2009.', null, 'ON_NOTIFICATION', '2009-10-27', null, null, 1),
  ('certin-appointment-2009', 'p-1', 'Notification', 'CERT-In appointed', null, 'certin-role', 'GOVERNMENT',
   'The Central Government appoints the Indian Computer Emergency Response Team as the agency under section 70B(1).', null, 'ON_NOTIFICATION', '2009-10-27', null, null, 1),
  ('certin-nomenclature-2009', 'p-1', 'Clause (i)', 'New name', null, 'certin-role', 'GOVERNMENT',
   'Computer Emergency Response Team - India becomes the Indian Computer Emergency Response Team, the nodal agency for cyber security.', null, 'ON_NOTIFICATION', '2009-12-01', null, null, 1),
  ('certin-nomenclature-2009', 'p-2', 'Clause (ii)', 'Director General', null, 'certin-role', 'GOVERNMENT',
   'The post of Director is renamed Director General.', null, 'ON_NOTIFICATION', '2009-12-01', null, null, 2),
  ('certin-traffic-data-2016', 'p-1', 'Notification', 'Traffic data monitoring', null, 'info-requests', 'GOVERNMENT',
   'CERT-In may monitor and collect traffic data or information generated, sent, received or stored in any computer resource, for cyber security purposes.', null, 'ON_NOTIFICATION', '2016-04-26', null, null, 1),

  -- FAQ
  ('certin-directions-faq-2022', 'q-7', 'Q 7, 25, 26', 'Who the Directions cover', null, 'general', 'ALL_ENTITIES',
   'Service providers, intermediaries, data centres, body corporate (any company, firm, sole proprietorship or association in business), cloud, VPS and VPN providers, virtual asset businesses and government organisations, including foreign entities serving Indian users. Individual citizens are not covered.',
   'Being a sole proprietor or partnership does not take you out of scope.', 'ON_ISSUE', '2022-05-18', null, null, 1),
  ('certin-directions-faq-2022', 'q-13', 'Q 13, 22, 31', 'The reporting duty cannot be passed on', null, 'incident-reporting', 'ALL_ENTITIES',
   'Whoever notices an incident must report it; the duty cannot be transferred, contracted away or waived, and it overrides confidentiality clauses in contracts. It also covers your data held on a third party''s systems.', 'If your IT vendor finds an incident affecting you, you still need to make sure CERT-In is told.', 'ON_ISSUE', '2022-05-18', null, null, 2),
  ('certin-directions-faq-2022', 'q-30', 'Q 30', 'What must be reported within 6 hours', null, 'incident-reporting', 'ALL_ENTITIES',
   'Report what is known within 6 hours and the rest within a reasonable time. The 6-hour deadline applies to listed incidents that are severe attacks on public information infrastructure, data breaches or leaks, large-scale or frequent intrusions, or incidents affecting human safety.', null, 'ON_ISSUE', '2022-05-18', null, null, 3),
  ('certin-directions-faq-2022', 'q-15', 'Q 15', 'Reporting vulnerabilities', null, 'incident-reporting', 'ALL_ENTITIES',
   'Reporting a vulnerability on its own, not linked to an incident, is not mandatory.', null, 'ON_ISSUE', '2022-05-18', null, null, 4),
  ('certin-directions-faq-2022', 'q-35', 'Q 35 to 38', 'Logs', null, 'logs-records', 'ALL_ENTITIES',
   'Logs may also be stored outside India if they can be given to CERT-In in reasonable time (though Q 36 says service providers serving Indian users should keep logs in India). Which logs depends on the sector: firewall, IPS, SIEM, web, database, mail, proxy, application, VPN and similar, recording both successful and failed events. Only an officer of at least Deputy Secretary rank may ask for them.', null, 'ON_ISSUE', '2022-05-18', null, null, 5),
  ('certin-directions-faq-2022', 'q-40', 'Q 39 to 43', 'Clocks', null, 'clock-sync', 'ALL_ENTITIES',
   'Clocks need not be set to IST: NTP gives UTC and the time zone should be recorded. Other accurate sources and native cloud time services are fine if they do not drift from NIC and NPL. NIC servers: samay1.nic.in and samay2.nic.in; NPL: time.nplindia.org.', null, 'ON_ISSUE', '2022-05-18', null, null, 6),
  ('certin-directions-faq-2022', 'q-34', 'Q 33 and 34', 'Provider records', null, 'provider-records', 'CLOUD_VPN_DC',
   '"Ownership pattern" means the customer type (individual, partnership, company and so on) with brief details of key management. The VPN duty covers providers of proxy-like VPN services to the public, not enterprise or corporate VPNs.', null, 'ON_ISSUE', '2022-05-18', null, null, 7),
  ('certin-directions-faq-2022', 'q-23', 'Q 23', 'Penalties', null, 'penalties', 'ALL_ENTITIES',
   'Non-compliance may attract section 70B(7). CERT-In says this power will be used reasonably, where non-compliance is deliberate.', null, 'ON_ISSUE', '2022-05-18', null, null, 8),

  -- Forms
  ('certin-incident-form', 'p-1', 'Form', 'What the form asks', null, 'incident-reporting', 'ALL_ENTITIES',
   'Reporter details, the affected entity, the incident type from the list of 20, and details of the incident and systems affected. Send it to incident@cert-in.org.in.', 'Keep a filled-in template with your company details ready, so only incident details are left during an incident.', 'ON_ISSUE', '2022-04-28', null, null, 1),
  ('certin-vulnerability-form', 'p-1', 'Form', 'What the form asks', null, 'incident-reporting', 'GENERAL',
   'Reporter contact details, date and time found, vulnerability type (input validation, buffer overflow, configuration error and others), CWE if known, affected application, OS or hardware with versions, description, consequences, suggested solution and other agencies told.', null, 'ON_ISSUE', '2014-01-16', null, null, 1)
) as v(slug, ref, label, title, chapter, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, sort)
  on v.slug = i.slug
on conflict (instrument_id, ref) do nothing;

-- Older guidelines, one item each (titles and dates as listed by CERT-In).
insert into public.law_provision (instrument_id, ref, label, title, chapter, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, sort)
select i.instrument_id, lower(v.code), v.code, v.title, null, v.topic, 'GENERAL',
       'Listed by CERT-In with the date ' || to_char(v.d::date, 'FMDD FMMonth YYYY') || '. Older technical guidance; check that the products and versions it covers are still in use.',
       null, 'ON_ISSUE', v.d::date, null, null, v.sort
from public.law_instrument i
join (values
  ('CISG-2011-03', '2011-11-25', 'Securing wireless access points and routers', 'baseline-controls', 1),
  ('CISG-2011-02', '2011-09-20', 'Safety measures for using credit cards', 'awareness', 2),
  ('CISG-2011-01', '2011-09-20', 'Safety tips for using email', 'awareness', 3),
  ('CISG-2010-01', '2010-11-26', 'Securing IIS 7.0 web server', 'baseline-controls', 4),
  ('CISG-2008-01', '2008-12-31', 'Guidelines for auditing and logging', 'logs-records', 5),
  ('CISG-2006-01', '2006-10-11', 'Securing IIS 6.0 web server', 'baseline-controls', 6),
  ('CISG-2005-03', '2005-12-31', 'Securing home computers', 'awareness', 7),
  ('CISG-2005-02', '2005-05-18', 'Red Hat Enterprise Linux 3.0 minimisation and hardening', 'baseline-controls', 8),
  ('CISG-2005-01', '2005-03-01', 'Microsoft SQL Server security guidelines', 'baseline-controls', 9),
  ('CISG-2004-04', '2004-08-17', 'Web server security guidelines', 'baseline-controls', 10),
  ('CISG-2004-03', '2004-06-28', 'Central logging server using syslog-ng', 'logs-records', 11),
  ('CISG-2004-02', '2004-06-11', 'Cisco router security best practices', 'baseline-controls', 12),
  ('CISG-2004-01', '2004-06-04', 'Securing Red Hat Linux 9.0 as a web server', 'baseline-controls', 13),
  ('CISG-2003-09', '2003-10-21', 'Microsoft Windows 2000 Advanced Server', 'baseline-controls', 14),
  ('CISG-2003-08', '2003-10-21', 'Cisco router security guidelines', 'baseline-controls', 15),
  ('CISG-2003-07', '2003-10-21', 'Database server security guidelines', 'baseline-controls', 16),
  ('CISG-2003-06', '2003-08-25', 'Intrusion detection systems', 'logs-records', 17),
  ('CISG-2003-05', '2003-08-13', 'Anti-virus policy: best practices', 'baseline-controls', 18),
  ('CISG-2003-04', '2003-07-04', 'System security guidelines', 'baseline-controls', 19),
  ('CISG-2003-03', '2003-07-04', 'Hacking: how attackers do it', 'awareness', 20),
  ('CISG-2003-02', '2003-07-04', 'IT security policy', 'baseline-controls', 21),
  ('CISG-2003-01', '2003-06-06', 'Security for stand-alone and networked computers', 'baseline-controls', 22)
) as v(code, d, title, topic, sort) on i.slug = 'certin-guidelines-2003-2011'
on conflict (instrument_id, ref) do nothing;

-- ---------- Links to the version each one builds on ----------
update public.law_provision p
   set previous_provision_id = old.provision_id
  from (values
    ('certin-directions-2022', 'p-ii', 'certin-rules-2013', 'r-12'),
    ('certin-directions-2022', 'p-iii', 'certin-rules-2013', 'r-17'),
    ('certin-directions-2022', 'annex-1', 'certin-rules-2013', 'annex'),
    ('certin-directions-extension-2022', 'p-1', 'certin-directions-2022', 'p-start'),
    ('certin-directions-extension-2022', 'p-2', 'certin-directions-2022', 'p-v'),
    ('certin-sbom-2025', 'sbom', 'certin-sbom-2024', 'note')
  ) as m(new_slug, new_ref, old_slug, old_ref)
  join public.law_instrument ni on ni.slug = m.new_slug
  join public.law_instrument oi on oi.slug = m.old_slug
  join public.law_provision old on old.instrument_id = oi.instrument_id and old.ref = m.old_ref
 where p.instrument_id = ni.instrument_id and p.ref = m.new_ref and p.previous_provision_id is null;

-- ---------- Timeline ----------
insert into public.law_event (framework_code, happened_on, title, detail, instrument_slug, verified)
select 'CERTIN', v.happened_on::date, v.title, v.detail, v.slug, true
from (values
  ('2009-10-27', 'CERT-In becomes statutory', 'The IT (Amendment) Act, 2008 comes into force (S.O. 2689(E)) and CERT-In is appointed under section 70B (S.O. 2690(E)).', 'it-act-certin-sections'),
  ('2014-01-16', 'CERT-In Rules notified', 'G.S.R. 20(E): how CERT-In works, mandatory reporting of 10 incident types, point of contact.', 'certin-rules-2013'),
  ('2016-04-26', 'Traffic data authorisation', 'S.O. 1581(E) authorises CERT-In to monitor and collect traffic data under section 69B.', 'certin-traffic-data-2016'),
  ('2022-04-28', 'Cyber Security Directions issued', '6-hour reporting, 180-day logs, clock sync, point of contact, provider records.', 'certin-directions-2022'),
  ('2022-06-28', 'Directions in force', 'The Directions apply 60 days after issue, except where extended.', 'certin-directions-2022'),
  ('2022-09-25', 'Directions apply to MSMEs', 'Extended start date for MSMEs and for validated customer details at data centre, VPS, cloud and VPN providers.', 'certin-directions-extension-2022'),
  ('2023-06-29', 'Government entity guidelines', 'Baseline security practices for central government bodies.', 'certin-govt-guidelines-2023'),
  ('2025-07-25', 'Audit policy guidelines', 'At least one comprehensive security audit a year; audit data to CERT-In within 5 days.', 'certin-audit-policy-2025'),
  ('2025-09-01', '15 controls for MSMEs', 'CERT-In''s minimum cyber security baseline for MSMEs.', 'certin-msme-controls-2025'),
  ('2026-06-10', 'AI-era vulnerability rules for OEMs', 'Immediate disclosure and faster patching for technology providers.', 'certin-oem-ai-2026')
) as v(happened_on, title, detail, slug)
where not exists (select 1 from public.law_event e where e.framework_code = 'CERTIN' and e.title = v.title);
