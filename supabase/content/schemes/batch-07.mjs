// Batch 7: more state schemes for TN, OD, KA, KL (seed grants, interest reimbursement, SC and self-employment loans).
// Writes migration 20261203000020_scheme_content_states_5.sql. Usage: node batch-07.mjs <out.sql>
// Sources were opened on the check date; a site that failed (error page, blocked, timeout) gets no link.
import { L, ageBetween, createBatch, incomeUpTo, msme, newUnit, noteNoLink, req, startup, women, writeBatch } from './lib.mjs';

const { S, st } = createBatch();
const sc = req('Founder from SC community', L('social_category', 'equals', 'sc'), 'The scheme is for Scheduled Caste entrepreneurs.');

st('TN', { code: 'TN_TANSEED', name: 'TANSEED (Tamil Nadu Startup Seed Grant Fund)', short: 'TANSEED', authority: 'StartupTN (Tamil Nadu Startup and Innovation Mission)', category: 'GRANT',
  groups: ['startup', 'women', 'rural'], stage: 'NEW', sort: 50,
  summary: 'Seed grant with a one-year accelerator for early-stage startups headquartered in Tamil Nadu.',
  benefits: 'Seed grant of up to ₹10 lakh, or up to ₹15 lakh for rural-impact, climate and women-led startups, linked to a small equity stake for StartupTN, with a one-year accelerator. Part of each year\'s allocation is set aside for women-led startups.',
  max: 'Up to ₹15 lakh',
  elig: 'Startups recognised by StartupTN and DPIIT, headquartered in Tamil Nadu, at an early stage.', how: 'Apply in a TANSEED call on the StartupTN portal.',
  src: 'https://startuptn.in/', checked: true, open: 'WINDOW', period: 'Runs in editions; check StartupTN for the current call.',
  criteria: [startup] });

st('TN', { code: 'TN_GTP', name: 'Gramam Thorum Puthozhil (startups in every village)', short: 'GTP', authority: 'StartupTN (Tamil Nadu Startup and Innovation Mission)', category: 'GRANT',
  groups: ['startup', 'rural'], stage: 'NEW', sort: 51,
  summary: 'An equity-free seed grant and incubation for rural startups and grassroots innovators in Tamil Nadu villages.',
  benefits: 'Equity-free seed grant of ₹1 lakh for selected rural startups, with capacity building, orientation and incubation support.',
  max: '₹1 lakh',
  elig: 'Rural startups and grassroots innovators in Tamil Nadu, selected under TANSEED criteria by an evaluation committee.', how: 'Apply on the GTP portal of StartupTN.',
  app: 'https://gtp.startuptn.in/', src: 'https://gtp.startuptn.in/', checked: true, open: 'WINDOW',
  criteria: [req('Rural business', L('area_type', 'equals', 'rural'), 'GTP is for startups based in rural Tamil Nadu.')] });

st('OD', { code: 'OD_MSME_POLICY_INTEREST', name: 'Odisha MSME Development Policy 2022: interest reimbursement', short: 'Odisha interest reimbursement', authority: 'MSME Department, Government of Odisha', category: 'INTEREST_SUBVENTION',
  groups: ['new_enterprise', 'existing_msme'], stage: 'NEW', sort: 50,
  summary: 'Half of the interest on term loans paid back for five years, for new MSMEs in Odisha.',
  benefits: 'Reimbursement of 50% of the interest paid on term loans from banks or public financial institutions for 5 years.',
  max: 'Up to ₹1 crore in total',
  elig: 'New micro, small and medium enterprises in Odisha set up under the 2022 policy; women, SC/ST and differently abled owners get extra support under the policy.',
  how: 'Apply to the District Industries Centre / MSME Department after starting production.',
  guide: 'https://msme.odisha.gov.in/sites/default/files/2024-01/Odisha%20MSME%20Development%20Policy-2022_3.pdf', checked: true, open: 'OPEN',
  criteria: [msme(['micro', 'small', 'medium']), newUnit] });

st('KA', { code: 'KA_ADCL_DIRECT_LOAN', name: 'Dr. B.R. Ambedkar Development Corporation: self-employment direct loan', short: 'ADCL direct loan', authority: 'Dr. B.R. Ambedkar Development Corporation, Government of Karnataka', category: 'SUBSIDY',
  groups: ['sc_st', 'youth'], stage: 'NEW', sort: 50,
  summary: 'Subsidy and a low-interest loan for unemployed Scheduled Caste youth starting a small business.',
  benefits: 'For small units such as fish or meat selling, livestock, poultry or fruit and vegetable carts: a unit cost of about ₹1 lakh, of which part is a subsidy and the rest a low-interest corporation loan.',
  elig: 'Unemployed Scheduled Caste persons in Karnataka within the corporation\'s age and income limits.',
  how: 'Apply online through the corporation (Seva Sindhu) when applications are invited.', open: 'WINDOW',
  note: noteNoLink('adcl.karnataka.gov.in, returned a server error'), criteria: [sc] });

st('KA', { code: 'KA_ADCL_ISB', name: 'Dr. B.R. Ambedkar Development Corporation: Industries, Services and Business (ISB) scheme', short: 'ADCL ISB', authority: 'Dr. B.R. Ambedkar Development Corporation, Government of Karnataka', category: 'SUBSIDY',
  groups: ['sc_st'], stage: 'NEW', sort: 51,
  summary: 'Subsidy with a bank loan for Scheduled Caste entrepreneurs starting an industry, service or trading unit.',
  benefits: 'Subsidy of up to ₹2 lakh on a bank-financed self-employment project.', max: 'Subsidy up to ₹2 lakh',
  elig: 'Scheduled Caste persons in Karnataka within the corporation\'s limits, with a bank willing to lend.',
  how: 'Apply online through the corporation (Seva Sindhu) when applications are invited.', open: 'WINDOW',
  note: noteNoLink('adcl.karnataka.gov.in, returned a server error'), criteria: [sc] });

st('KL', { code: 'KL_KESRU', name: 'Kerala Self Employment Scheme for the Registered Unemployed (KESRU)', short: 'KESRU', authority: 'Department of Employment and Training, Government of Kerala', category: 'SUBSIDY',
  groups: ['youth', 'new_enterprise'], stage: 'NEW', sort: 50,
  summary: 'A bank loan with a 20% subsidy for people on the employment exchange register starting their own venture.',
  benefits: 'Bank loan of up to ₹1 lakh, of which 20% is reimbursed as a government subsidy.', max: 'Loan up to ₹1 lakh',
  elig: 'Unemployed persons on the live register of an Employment Exchange in Kerala, aged 21 to 50, family income up to ₹1 lakh a year; students are excluded.',
  how: 'Apply at your Employment Exchange.', open: 'OPEN',
  note: noteNoLink('employment.kerala.gov.in, refused our automated check'),
  criteria: [ageBetween(21, 50), incomeUpTo(1), newUnit] });

st('KL', { code: 'KL_SARANYA', name: 'Saranya self-employment scheme for women', short: 'Saranya', authority: 'Department of Employment and Training, Government of Kerala', category: 'SUBSIDY',
  groups: ['women', 'new_enterprise'], stage: 'NEW', sort: 51,
  summary: 'Interest-free loans with a 50% subsidy for destitute women (such as widows, divorced or abandoned women and unmarried women over 30) to start a venture.',
  benefits: 'Interest-free loan of up to ₹50,000, half of it (up to ₹25,000) reimbursed as a subsidy.', max: '₹50,000 loan, ₹25,000 subsidy',
  elig: 'Women in Kerala in the listed categories who are registered with an Employment Exchange, within the scheme\'s age and income limits.',
  how: 'Apply at your Employment Exchange.', open: 'OPEN',
  note: noteNoLink('employment.kerala.gov.in, refused our automated check'), criteria: [women] });

st('KL', { code: 'KL_KSWDC_SELF_EMPLOYMENT', name: 'Kerala Women\'s Development Corporation: self-employment loan', short: 'KSWDC self-employment loan', authority: "Kerala State Women's Development Corporation (KSWDC)", category: 'CREDIT',
  groups: ['women'], stage: 'ANY', sort: 52,
  summary: 'Low-interest loans for women in Kerala to start or grow a small business.',
  benefits: 'Self-employment loans of up to about ₹5 lakh at a concessional rate (around 8%) over 5 years, plus smaller loans for street vendors, small traders and single mothers.',
  max: 'Up to about ₹5 lakh',
  elig: 'Women in Kerala aged 18 to 60 with family income within the corporation\'s limit (about ₹8 lakh for the general loan).',
  how: 'Apply to KSWDC when it invites self-employment loan applications.', open: 'WINDOW',
  note: noteNoLink('the KSWDC scheme page was not confirmed'), criteria: [women, ageBetween(18, 60)] });

writeBatch(S, process.argv[2], { header: 'Scheme content batch 7: more state schemes (TN, OD, KA, KL).' });
