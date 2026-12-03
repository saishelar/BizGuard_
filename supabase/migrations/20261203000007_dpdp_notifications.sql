-- DPDP supporting notifications: the three notifications issued with the Rules on 13 Nov 2025
-- (commencement, Board established, Board size) and the corrigendum to the Rules (10 Dec 2025).
--
-- Read from the official e-Gazette PDFs on 2026-12-03 (links below). Summaries are our own words
-- and start as DRAFT_UNVERIFIED like the rest of the law library. The Removal of Difficulties
-- Order stays marked as secondary-source only: its gazette copy has not been found yet.

-- New kinds: a stand-alone notification, and a corrigendum that corrects another instrument.
alter table public.law_instrument drop constraint law_instrument_kind_check;
alter table public.law_instrument add constraint law_instrument_kind_check
    check (kind in ('ACT', 'DRAFT_RULES', 'RULES', 'ORDER', 'NOTIFICATION', 'CORRIGENDUM'));

-- ---------- Instruments ----------
insert into public.law_instrument (framework_code, slug, kind, title, short_title, gazette_ref, issued_on, status, is_current, summary, what_changed, source_url, replaces_slug, sort) values
  ('DPDP', 'dpdp-commencement-2025', 'NOTIFICATION', 'Commencement of the Digital Personal Data Protection Act, 2023', 'Commencement notification (Nov 2025)', 'G.S.R. 843(E)',
   '2025-11-13', 'IN_EFFECT', true,
   'Issued under section 1(2) of the Act. It sets the three dates on which the sections of the Act come into force: the day of publication, one year later, and eighteen months later.',
   null, 'https://egazette.gov.in/WriteReadData/2025/267647.pdf', null, 5),
  ('DPDP', 'dpdp-board-established-2025', 'NOTIFICATION', 'Establishment of the Data Protection Board of India', 'Board established (Nov 2025)', 'G.S.R. 844(E)',
   '2025-11-13', 'IN_EFFECT', true,
   'Issued under section 18 of the Act. It sets up the Data Protection Board of India from the day of publication and places its head office in the National Capital Region.',
   null, 'https://egazette.gov.in/WriteReadData/2025/267648.pdf', null, 6),
  ('DPDP', 'dpdp-board-size-2025', 'NOTIFICATION', 'Number of members of the Data Protection Board', 'Board size (Nov 2025)', 'G.S.R. 845(E)',
   '2025-11-13', 'IN_EFFECT', true,
   'Issued under section 19(1) of the Act. It fixes the Data Protection Board at four members.',
   null, 'https://egazette.gov.in/WriteReadData/2025/267649.pdf', null, 7),
  ('DPDP', 'dpdp-rules-corrigendum-2025', 'CORRIGENDUM', 'Corrigendum to the Digital Personal Data Protection Rules, 2025', 'Rules corrigendum (Dec 2025)', 'G.S.R. 892(E)',
   '2025-12-10', 'IN_EFFECT', true,
   'Corrects printing errors in the Rules (G.S.R. 846(E)). Eight fixes in five places. None changes an obligation, a rule number or a start date. Published in the Gazette on 11 December 2025.',
   'Typing and cross-reference fixes in Rule 1, Rule 13, Rule 23, the First Schedule and the Fourth Schedule.',
   'https://egazette.gov.in/WriteReadData/2025/268455.pdf', 'dpdp-rules-2025', 8)
on conflict (slug) do nothing;

-- ---------- Paragraphs ----------
insert into public.law_provision (instrument_id, ref, label, title, chapter, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, sort)
select i.instrument_id, v.ref, v.label, v.title, null, v.topic, v.applies_to, v.summary, v.msme_note, 'ON_PUBLICATION', v.effective_on::date, null, null, v.sort
from public.law_instrument i
join (values
  ('dpdp-commencement-2025', 'p-a', 'Clause (a)', 'In force from 13 November 2025', 'board', 'GENERAL',
   'From the day of publication: section 1(2), the definitions in section 2, the Data Protection Board (sections 18 to 26), and sections 35, 38 to 43, 44(1) and 44(3).',
   'Nothing to do yet: this phase sets up the Board and the legal framework.', '2025-11-13', 1),
  ('dpdp-commencement-2025', 'p-b', 'Clause (b)', 'In force from 13 November 2026', 'consent-managers', 'CONSENT_MANAGERS',
   'One year after publication: section 6(9), registration of consent managers with the Board, and section 27(1)(d), the Board''s power to act on a breach of a consent manager''s registration conditions.',
   'Only matters if you plan to run a consent manager platform.', '2026-11-13', 2),
  ('dpdp-commencement-2025', 'p-c', 'Clause (c)', 'In force from 13 May 2027', 'scope', 'ALL_FIDUCIARIES',
   'Eighteen months after publication: everything else, including sections 3 to 5, section 6 (except 6(9)), sections 7 to 17, section 27 (except 27(1)(d)), sections 28 to 34, 36, 37 and 44(2).',
   'This is the main date for your business: notice, consent, security, breach reporting, children''s data, rights and penalties all apply from here.', '2027-05-13', 3),
  ('dpdp-board-established-2025', 'p-1', 'Paragraph 1', 'The Board is established', 'board', 'BOARD',
   'The Data Protection Board of India exists from the day of publication, with the powers and functions the Act gives it.',
   null, '2025-11-13', 1),
  ('dpdp-board-established-2025', 'p-2', 'Paragraph 2', 'Head office', 'board', 'BOARD',
   'The Board''s head office is in the National Capital Region.',
   null, '2025-11-13', 2),
  ('dpdp-board-size-2025', 'p-1', 'Notification', 'Four members', 'board', 'BOARD',
   'The Board has four members.', null, '2025-11-13', 1),
  ('dpdp-rules-corrigendum-2025', 'r-1', 'Rule 1', 'Commencement wording', 'general', 'GENERAL',
   'In the commencement sub-rules, "of this Gazette" is corrected to "in the Official Gazette".', null, '2025-12-10', 1),
  ('dpdp-rules-corrigendum-2025', 'r-13', 'Rule 13', 'Departments', 'sdf', 'SDF',
   '"Department" is corrected to "Departments" in the description of the committee''s members.', null, '2025-12-10', 2),
  ('dpdp-rules-corrigendum-2025', 'r-23', 'Rule 23', 'Missing word', 'government', 'GOVERNMENT',
   '"given in such" is corrected to "given in such order".', null, '2025-12-10', 3),
  ('dpdp-rules-corrigendum-2025', 'sch-1', 'First Schedule', 'Two typing errors', 'consent-managers', 'CONSENT_MANAGERS',
   '"everybody corporate" is corrected to "every body corporate", and "(18 or 2013)" to "(18 of 2013)" in the reference to the Companies Act.', null, '2025-12-10', 4),
  ('dpdp-rules-corrigendum-2025', 'sch-4', 'Fourth Schedule', 'Definitions relettered', 'children', 'ALL_FIDUCIARIES',
   'The definitions at the end of the Schedule are relettered (a) to (g), and a full stop becomes a semicolon.', null, '2025-12-10', 5)
) as v(slug, ref, label, title, topic, applies_to, summary, msme_note, effective_on, sort) on v.slug = i.slug
on conflict (instrument_id, ref) do nothing;

-- Corrections are later versions of the rules they correct, like the Order's changes to the Act.
update public.law_provision c
set previous_provision_id = r.provision_id, change_type = 'AMENDED',
    change_note = 'Printing correction only; the meaning is unchanged.'
from public.law_instrument ci, public.law_instrument ri, public.law_provision r
where c.instrument_id = ci.instrument_id and ci.slug = 'dpdp-rules-corrigendum-2025'
  and ri.slug = 'dpdp-rules-2025' and r.instrument_id = ri.instrument_id and r.ref = c.ref
  and c.previous_provision_id is null;

-- ---------- Timeline ----------
update public.law_event
set title = 'Corrigendum to the Rules', happened_on = '2025-12-10',
    detail = 'G.S.R. 892(E) corrects eight printing errors in the Rules. Published in the Gazette on 11 December 2025.',
    instrument_slug = 'dpdp-rules-corrigendum-2025', verified = true
where framework_code = 'DPDP' and title = 'Corrigendum to the Rules (reported)';

update public.law_event
set detail = 'The final Rules (G.S.R. 846(E)) are notified. The same day, G.S.R. 843(E) sets the three start dates, G.S.R. 844(E) sets up the Data Protection Board and G.S.R. 845(E) fixes it at four members.'
where framework_code = 'DPDP' and title = 'Final Rules notified, phase 1 starts';

update public.law_event
set detail = 'Rule 4, section 6(9) and section 27(1)(d) apply: consent managers can register with the Board. MeitY reportedly opened the application portal on 14 November 2026.'
where framework_code = 'DPDP' and title = 'Phase 2: consent managers';
