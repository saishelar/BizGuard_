// Batch 4: more state/UT schemes (AP, BR, HR, MP, JK, GA, CG).
// Writes migration 20261203000017_scheme_content_states_2.sql. Usage: node batch-04.mjs <out.sql>
// Sources were opened on the check date; a site that failed (certificate, timeout, error page) gets no link.
import { L, ageBetween, createBatch, msme, pref, req, startup, women, writeBatch } from './lib.mjs';

const { S, st } = createBatch();
const womenOrScstPref = (text) => pref(text, { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st'])] });

st('AP', { code: 'AP_STARTUP_POLICY_4', name: 'Andhra Pradesh Innovation and Startup Policy 4.0: grants for special-category founders', short: 'AP startup grant', authority: 'ITE&C Department, Government of Andhra Pradesh', category: 'GRANT',
  groups: ['startup', 'women', 'sc_st', 'minority', 'pwd'], stage: 'ANY', sort: 40,
  summary: 'Phased grants for startups with a founder who is a woman, from a backward class, SC/ST or minority community, or a person with disability.',
  benefits: 'Grant of up to ₹20 lakh, released in phases against milestones, under the 2024-29 startup policy.',
  max: 'Up to ₹20 lakh',
  elig: 'Startups in Andhra Pradesh with at least one founder from the listed groups; other policy conditions (recognition, incubation) apply.',
  how: 'Apply through the state startup body named in the policy (APIS / ITE&C Department).',
  guide: 'https://apit.ap.gov.in/assets/files/2025ITC_36424_MS9_E.pdf', checked: true, open: 'UNKNOWN',
  criteria: [req('Founder is a woman, BC/SC/ST, minority or a person with disability', { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st', 'obc']), L('minority_owner', 'equals', true), L('pwd_owner', 'equals', true)] },
    'This grant is for founders from the listed groups.')] });

st('BR', { code: 'BR_MAHILA_ROJGAR', name: 'Mukhyamantri Mahila Rojgar Yojana', authority: 'Rural Development Department, Government of Bihar (JEEViKA)', category: 'GRANT',
  groups: ['women', 'rural', 'new_enterprise'], stage: 'NEW', sort: 40,
  summary: 'Money for one woman in each family to start an occupation or small business of her choice.',
  benefits: 'An initial ₹10,000 transferred to the woman\'s bank account; after a review about six months later, further support of up to ₹2 lakh can follow if the venture is doing well.',
  max: 'Up to about ₹2 lakh in total',
  elig: 'One woman per family in Bihar, generally through the JEEViKA self-help group network.',
  how: 'Apply through the JEEViKA self-help group / village organisation, or the scheme portal announced by the state.',
  src: 'https://www.pmindia.gov.in/en/news_updates/pm-launches-bihars-mukhyamantri-mahila-rojgar-yojana/', checked: true, open: 'UNKNOWN',
  criteria: [women] });

st('HR', { code: 'HR_MSE_INTEREST_SUBSIDY', name: 'Haryana interest subsidy for micro and small enterprises', short: 'HR interest subsidy', authority: 'Department of Industries and Commerce, Government of Haryana', category: 'INTEREST_SUBVENTION',
  groups: ['existing_msme', 'new_enterprise', 'women'], stage: 'ANY', sort: 40,
  summary: 'Part of the interest on term loans paid back for five years, for micro and small units in eligible blocks.',
  benefits: 'Interest subsidy of 5% a year on term loans for micro and small units, and 6% for women-led micro units, for 5 years, up to ₹20 lakh a year, in the block categories named in the notification.',
  max: 'Up to ₹20 lakh a year',
  elig: 'Micro and small enterprises in eligible block categories of Haryana with a term loan for plant, machinery or building.',
  how: 'Apply on the Haryana Invest (HEPC) single-window portal with bank interest certificates.',
  guide: 'https://haryanaindustries.gov.in/themes/backend/uploads/Uploads/Interest%20subsidy.pdf', checked: true, open: 'UNKNOWN',
  criteria: [msme(['micro', 'small']), pref('Women-led micro units get 6% instead of 5%', L('women_led', 'equals', true))] });

st('HR', { code: 'HR_STARTUP_POLICY', name: 'Haryana Startup Policy incentives', short: 'Haryana startups', authority: 'Department of Industries and Commerce, Government of Haryana', category: 'INCENTIVE_PACKAGE',
  groups: ['startup', 'women'], stage: 'ANY', sort: 41,
  summary: 'Lease rent, incubation and other support for startups in Haryana, with extra help for women-founded startups.',
  benefits: 'Reimbursement of office lease rent, incubation support and other incentives; startups with only women founders can get 45% lease rent reimbursement up to ₹5 lakh for one year.',
  elig: 'DPIIT-recognised startups based in Haryana; sector-agnostic.',
  how: 'Register on the Startup Haryana portal and apply for each incentive.',
  src: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies/Haryana-state-policy.html', checked: true, open: 'OPEN',
  criteria: [startup, pref('Women-founded startups get extra support', L('women_led', 'equals', true))] });

st('MP', { code: 'MP_STARTUP_POLICY', name: 'Madhya Pradesh Startup Policy incentives', short: 'MP startups', authority: 'Department of MSME, Government of Madhya Pradesh', category: 'INTEREST_SUBVENTION',
  groups: ['startup', 'women', 'sc_st'], stage: 'ANY', sort: 40,
  summary: 'Interest subsidy and other support for startups in Madhya Pradesh, with higher rates for women and SC/ST/OBC founders.',
  benefits: 'Interest subsidy of 5% (6% for SC/ST/OBC- or women-owned startups) on loans, up to ₹5 lakh a year for 7 years, plus other assistance such as event and patent support; women-founded startups get extra assistance.',
  max: 'Interest subsidy up to ₹5 lakh a year',
  elig: 'DPIIT-recognised startups registered in Madhya Pradesh.',
  how: 'Register on the MP Startup portal and apply for each incentive.',
  src: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies/Madhya-Pradesh-state-policy.html', checked: true, open: 'OPEN',
  criteria: [startup, pref('SC/ST/OBC or women founders get 6% instead of 5%', { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st', 'obc'])] })] });

st('JK', { code: 'JK_TEJASWINI', name: 'Tejaswini (Mission Youth)', short: 'Tejaswini', authority: 'Mission Youth, Government of Jammu and Kashmir', category: 'CREDIT',
  groups: ['women', 'youth', 'new_enterprise'], stage: 'NEW', sort: 40,
  summary: 'Help for young women in J&K to start a manufacturing, service, trading or small business unit with a bank loan.',
  benefits: 'Facilitation of a Mudra loan from J&K Bank of up to ₹5 lakh for the venture.',
  max: 'Loan up to ₹5 lakh',
  elig: 'Women domiciled in J&K, registered with Mission Youth, aged about 18 to 35; enterprises must be at least 50% woman-owned.',
  how: 'Apply online through Mission Youth J&K when applications are invited.',
  src: 'https://missionyouth.jk.gov.in/FAQ', checked: true, open: 'WINDOW', period: 'Applications are invited in rounds by Mission Youth.',
  criteria: [women, ageBetween(18, 35)] });

st('GA', { code: 'GA_STARTUP_SCHEMES', name: 'Goa Startup Policy schemes', short: 'Startup Goa', authority: 'Department of Information Technology, Electronics and Communication, Government of Goa', category: 'GRANT',
  groups: ['startup', 'women'], stage: 'ANY', sort: 40,
  summary: 'Seed capital and other grants for startups in Goa, including a monthly stipend for young women-led startups.',
  benefits: 'One-time seed capital grant of up to ₹10 lakh for startups with a promising minimum viable product; women-led startups (majority woman-owned, up to 12 months old) can get ₹20,000 a month for up to 12 months under the 2025 policy. Other schemes cover lease rent, patents and events.',
  max: 'Seed capital up to ₹10 lakh',
  elig: 'Startups registered with the Startup Promotion Cell of Goa; each scheme has its own conditions and yearly limits.',
  how: 'Register with Startup Goa and apply for each scheme.',
  src: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies/Goa-state-policy.html', checked: true, open: 'OPEN',
  note: 'Startup India state-policy page opened on the check date; the Goa IT department site (dit.goa.gov.in) had an expired certificate. Confirm amounts and current scheme names with Startup Goa before applying.',
  criteria: [pref('Women-led startups have a monthly stipend scheme', L('women_led', 'equals', true))] });

st('CG', { code: 'CG_STARTUP_POLICY', name: 'Chhattisgarh Innovation and Startup Promotion Policy 2025-30', short: 'CG startups', authority: 'Commerce and Industries Department, Government of Chhattisgarh', category: 'GRANT',
  groups: ['startup', 'women', 'sc_st'], stage: 'ANY', sort: 40,
  summary: 'Seed funding, performance incentives and employment subsidy for startups in Chhattisgarh, with 10% more for women and special-category founders.',
  benefits: 'Seed funding of up to ₹10 lakh to build a minimum viable product, a performance incentive of 20% of funds raised (up to ₹10 lakh), and an employment subsidy per employee (more for women employees) up to ₹5 lakh. Startups with a woman or special-category founder holding over 51% get 10% more on incentives and reserved incubator seats.',
  max: 'Seed funding up to ₹10 lakh',
  elig: 'Startups recognised under the Chhattisgarh policy, usually with a proof of concept for seed funding.',
  how: 'Register on the Startup Chhattisgarh portal and apply for each incentive.',
  src: 'https://invest.cg.gov.in/startup', guide: 'https://invest.cg.gov.in/storage/pdfs/Chhattisgarh%20Innovation%20and%20Startup%20Promotion%20Policy%202025-2030.pdf', checked: true, open: 'OPEN',
  criteria: [womenOrScstPref('Women and special-category founders get 10% more')] });

writeBatch(S, process.argv[2], { header: 'Scheme content batch 4: more state/UT schemes.' });
