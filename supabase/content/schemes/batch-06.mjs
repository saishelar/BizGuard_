// Batch 6: state startup policies (TS, HP, UK, JK, NL, SK, ML), taken from Startup India's state-policy pages.
// Writes migration 20261203000019_scheme_content_startups_4.sql. Usage: node batch-06.mjs <out.sql>
import { CHECKED, L, createBatch, pref, startup, writeBatch } from './lib.mjs';

const { S, st } = createBatch();
const NOTE_SI = `Startup India's state-policy page opened on ${CHECKED}. It can show an older version of the state policy: confirm current amounts with the state startup cell before applying.`;
const si = (slug) => `https://www.startupindia.gov.in/content/sih/en/state-startup-policies/${slug}-state-policy.html`;
const priorityPref = (text) => pref(text, { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st']), L('pwd_owner', 'equals', true)] });
const base = (slug) => ({ groups: ['startup'], stage: 'ANY', sort: 45, src: si(slug), checked: true, open: 'OPEN', note: NOTE_SI });

st('TS', { ...base('Telangana'), code: 'TS_STARTUP_POLICY', name: 'Telangana Innovation Policy: startup incentives', short: 'Telangana startups', authority: 'ITE&C Department, Government of Telangana', category: 'INCENTIVE_PACKAGE',
  summary: 'Tax refunds, marketing, patent, hiring and growth incentives for startups in Telangana.',
  benefits: 'State GST reimbursement for the first three years (turnover up to ₹1 crore a year); 30% of international trade-show costs up to ₹5 lakh a year; patent costs up to ₹2 lakh per Indian patent; ₹10,000 per employee hired in the first year; and a performance grant of 5% of turnover (up to ₹10 lakh) for 15% yearly growth.',
  elig: 'Startups recognised under the Telangana policy, many incentives for incubated startups.', how: 'Apply through T-Hub / the Telangana startup cell.',
  criteria: [startup] });

st('HP', { ...base('Himachal-Pradesh'), code: 'HP_STARTUP_POLICY', name: 'Himachal Pradesh Startup/Innovation Projects scheme', short: 'HP startups', authority: 'Department of Industries, Government of Himachal Pradesh', category: 'GRANT',
  summary: 'A monthly allowance, marketing help, interest subvention and concessions for innovative projects and startups in Himachal Pradesh.',
  benefits: '₹25,000 a month for one year for approved innovative projects; marketing or commercialisation help of up to ₹10 lakh; patent cost reimbursement up to ₹2 lakh; 5% interest subvention for new micro startups (investment up to ₹25 lakh, at least 5 employees); land at 50% rates in some areas and concessional stamp duty.',
  max: 'Allowance ₹3 lakh a year; marketing up to ₹10 lakh',
  elig: 'Projects recommended by a host institution and approved by the state empowered committee; each benefit has its own conditions.', how: 'Apply through a host institution (incubator) to the Department of Industries.',
  criteria: [] });

st('UK', { ...base('Uttarakhand'), code: 'UK_STARTUP_POLICY', name: 'Uttarakhand Startup Policy incentives', short: 'Startup Uttarakhand', authority: 'Department of Industrial Development, Government of Uttarakhand', category: 'GRANT',
  summary: 'A monthly allowance, marketing money and cost reimbursements for startups recognised by the Uttarakhand Startup Council.',
  benefits: '₹10,000 a month for a year (₹15,000 for SC/ST, women or physically challenged founders, or Category-A regions); marketing help up to ₹5 lakh; patent fee reimbursement (up to ₹1 lakh Indian, ₹5 lakh foreign); stamp duty exemption; SGST reimbursement on in-state sales; need-based help up to ₹5 lakh for materials.',
  elig: 'Startups recognised by the Uttarakhand Startup Council, incorporated within the last seven years.', how: 'Apply to the Startup Council through the Startup Uttarakhand portal.',
  criteria: [startup, priorityPref('SC/ST, women and physically challenged founders get a higher allowance')] });

st('JK', { ...base('Jammu-and-Kashmir'), code: 'JK_STARTUP_SEED', name: 'J&K Startup Policy: seed funding', short: 'JKEDI startup seed', authority: 'J&K Entrepreneurship Development Institute (JKEDI)', category: 'GRANT', stage: 'NEW',
  summary: 'One-time seed money for startups recognised by JKEDI to build a prototype or launch a product.',
  benefits: 'One-time assistance of up to ₹20 lakh in four equal instalments for product research and development, marketing and publicity.',
  max: 'Up to ₹20 lakh',
  elig: 'Startups recognised by JKEDI under the J&K startup policy.', how: 'Apply to JKEDI for recognition and seed funding.',
  criteria: [startup] });

st('NL', { ...base('Nagaland'), code: 'NL_STARTUP_POLICY', name: 'Nagaland Startup Policy incentives', short: 'Startup Nagaland', authority: 'Department of Industries and Commerce, Government of Nagaland', category: 'INCENTIVE_PACKAGE',
  summary: 'Tax, power, digital and marketing support for startups selected under the Nagaland policy.',
  benefits: 'State GST reimbursement for 3 years (up to ₹5 lakh a year); 100% stamp duty and registration fees on the first deed; 50% of digital equipment costs up to ₹5 lakh; 50% power subsidy up to ₹10 lakh a year for 5 years; patent costs up to ₹2 lakh; 50% of marketing and promotion costs.',
  elig: 'Startups selected under the Nagaland startup policy.', how: 'Apply through Startup Nagaland.',
  criteria: [startup] });

st('SK', { ...base('Sikkim'), code: 'SK_STARTUP_POLICY', name: 'Sikkim Startup Policy incentives', short: 'Startup Sikkim', authority: 'Commerce and Industries Department, Government of Sikkim', category: 'INCENTIVE_PACKAGE',
  summary: 'Tax, power, digital and marketing support for startups in Sikkim.',
  benefits: 'State GST reimbursement for 3 years (up to ₹5 lakh); 100% stamp duty and registration fees on the first deed; 50% of computer and software costs up to ₹1 lakh; 50% power subsidy up to ₹10 lakh a year for 5 years; patent costs up to ₹1 lakh (domestic) or ₹5 lakh (international); 50% of marketing costs.',
  elig: 'Startups holding a valid recognition certificate under the Sikkim policy.', how: 'Apply through the Sikkim startup cell.',
  criteria: [startup] });

st('ML', { ...base('Meghalaya'), code: 'ML_STARTUP_POLICY', name: 'Meghalaya Startup Policy incentives', short: 'Startup Meghalaya', authority: 'Commerce and Industries Department, Government of Meghalaya', category: 'INCENTIVE_PACKAGE',
  summary: 'Tax, power, digital and patent support for startups in Meghalaya.',
  benefits: 'State GST reimbursement for 7 years (up to ₹7 lakh a year); 100% stamp duty and registration fees on the first deed; 50% of computer and software costs up to ₹2 lakh; 50% power subsidy up to ₹10 lakh a year for 5 years; patent costs up to ₹2 lakh (domestic).',
  elig: 'Startups recognised under the Meghalaya policy.', how: 'Apply through the Meghalaya startup cell.',
  criteria: [startup] });

writeBatch(S, process.argv[2], { header: 'Scheme content batch 6: state startup policies.' });
