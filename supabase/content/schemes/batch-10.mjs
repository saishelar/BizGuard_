// Batch 10: Gujarat cottage-industry schemes, Maharashtra women startups and backward-class loans, central silk scheme.
// Writes migration 20261203000023_scheme_content_mixed_7.sql. Usage: node batch-10.mjs <out.sql>
import { L, ageBetween, createBatch, incomeUpTo, pref, req, startup, women, writeBatch } from './lib.mjs';

const { S, add, st } = createBatch();
const priorityPref = (text) => pref(text, { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st']), L('ex_serviceman', 'equals', true), L('pwd_owner', 'equals', true)] });

st('GJ', { code: 'GJ_VAJPAYEE_BANKABLE', name: 'Shri Vajpayee Bankable Yojana', short: 'Vajpayee Bankable', authority: 'Commissioner of Cottage and Rural Industries, Government of Gujarat', category: 'SUBSIDY',
  groups: ['artisan', 'new_enterprise', 'women', 'sc_st', 'pwd', 'ex_serviceman', 'rural'], stage: 'NEW', sort: 60,
  summary: 'Subsidy on bank loans for unemployed people in Gujarat starting a small industry, service or trading business.',
  benefits: 'Subsidy of 25% (rural) or 20% (urban) of the loan for general applicants, and 40% (rural) or 30% (urban) for SC/ST, women, ex-servicemen and persons with 40% or more disability. Under the latest cottage industries policy, loans go up to about ₹25 lakh with subsidy up to about ₹3.75 lakh (₹5 lakh for SC/ST and disabled applicants); older pages show lower limits.',
  max: 'Subsidy up to about ₹3.75 lakh (₹5 lakh for priority groups)',
  elig: 'Residents of Gujarat aged 18 to 65 with no income limit, starting an eligible business with a bank loan; persons with disability are eligible.',
  how: 'Apply online on the Gujarat Bankable Loan Portal; the District Industries Centre forwards it to the bank.',
  app: 'https://blp.gujarat.gov.in/', src: 'https://cottage.gujarat.gov.in/Home-5E25726C3B65-214079-282472242566-5E2572', checked: true, open: 'OPEN',
  criteria: [ageBetween(18, 65), priorityPref('SC/ST, women, ex-servicemen and disabled applicants get a higher subsidy'), pref('Rural location gets a higher rate', L('area_type', 'equals', 'rural'))] });

st('GJ', { code: 'GJ_MANAV_KALYAN', name: 'Manav Kalyan Yojana (toolkits)', short: 'Manav Kalyan', authority: 'Commissioner of Cottage and Rural Industries, Government of Gujarat', category: 'GRANT',
  groups: ['artisan', 'new_enterprise'], stage: 'ANY', sort: 61,
  summary: 'Free toolkits, given as e-vouchers, for people from weaker sections starting small trades such as tailoring, beauty parlour, plumbing, vehicle servicing or papad making.',
  benefits: 'Toolkit assistance through an e-voucher for the listed trades.',
  elig: 'Residents of Gujarat with annual family income up to ₹6 lakh (rural and urban), in one of the listed trades, with an income certificate.',
  how: 'Apply online on the e-Kutir portal when applications are open; contact the District Industries Centre for help.',
  app: 'https://e-kutir.gujarat.gov.in/', src: 'https://cottage.gujarat.gov.in/Home-24256621713D-214079-282472242566-214079', checked: true, open: 'WINDOW', period: 'Applications open in rounds on e-Kutir.',
  criteria: [incomeUpTo(6)] });

st('MH', { code: 'MH_AHILYADEVI_WOMEN_STARTUP', name: 'Punyashlok Ahilyadevi Holkar Mahila Startup Yojana', short: 'Ahilyadevi women startups', authority: 'Maharashtra State Innovation Society', category: 'GRANT',
  groups: ['women', 'startup'], stage: 'EXISTING', sort: 60,
  summary: 'Early-stage funding for women-led startups in Maharashtra.',
  benefits: 'Financial assistance of ₹1 lakh to ₹25 lakh per startup; 25% of the budget is reserved for women from backward classes and economically weaker sections.',
  max: 'Up to ₹25 lakh',
  elig: 'DPIIT-recognised startups registered in Maharashtra, more than 51% owned by women, operating for over a year, with revenue between ₹10 lakh and ₹1 crore, and no earlier grant from the Government of Maharashtra.',
  how: 'Apply online on the Maharashtra State Innovation Society website when the call is open.',
  app: 'https://msins.in/', src: 'https://jalgaon.gov.in/en/scheme/punyashlok-ahilya-devi-holkar-mahila-startup-yojana/', checked: true, open: 'WINDOW',
  period: 'One district notice listed a window from August 2024 to October 2025; check MSInS for the current call.',
  criteria: [women, startup, req('Operating for more than a year', L('business_age_years', 'gte', 1), 'The scheme is for startups operating for over a year.')] });

st('MH', { code: 'MH_MPBCDC_DIRECT_LOAN', name: 'Mahatma Phule Backward Class Development Corporation: direct loan', short: 'MPBCDC direct loan', authority: 'Mahatma Phule Backward Class Development Corporation (Social Justice and Special Assistance Department)', category: 'CREDIT',
  groups: ['sc_st'], stage: 'NEW', sort: 61,
  summary: 'Small low-interest loans with a grant for backward-class (mainly Scheduled Caste) individuals starting a business in Maharashtra.',
  benefits: 'Project of up to ₹1 lakh: the corporation gives ₹85,000 including a ₹10,000 grant, the applicant puts in ₹5,000, and the loan is repaid monthly over 3 years at 4% a year.',
  max: 'Project up to ₹1 lakh',
  elig: 'Individuals from the communities the corporation serves (mainly Scheduled Castes) in Maharashtra, within its age and income limits.',
  how: 'Apply at the district office of the Mahatma Phule Corporation.',
  src: 'https://sjsa.maharashtra.gov.in/en/scheme/direct-finance-scheme/', checked: true, open: 'OPEN',
  criteria: [req('Founder from SC community', L('social_category', 'equals', 'sc'), 'The corporation mainly serves Scheduled Caste communities; confirm your eligibility with the district office.')] });

add({ code: 'SILK_SAMAGRA_2', name: 'Silk Samagra-2', short: 'Silk Samagra', j: 'IN', authority: 'Central Silk Board, Ministry of Textiles (with state sericulture departments)', category: 'SUBSIDY',
  groups: ['rural', 'artisan'], sectors: ['agri'], stage: 'ANY', sort: 70,
  summary: 'Shared funding for sericulture farmers and silk reeling units: plantations, rearing houses, equipment and reeling machinery.',
  benefits: 'For individual beneficiaries the cost is usually shared 50% central, 25% state and 25% beneficiary in general states; small and marginal farmers can get up to 90% support. Covers items such as mulberry plantation, drip irrigation, rearing houses and equipment, and reeling units.',
  elig: 'Sericulture farmers, reelers and silk units selected by the state sericulture department; state rules apply (for example land limits).',
  how: 'Apply to your state sericulture department or district sericulture office.',
  src: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2239558&reg=3&lang=1', checked: true, open: 'UNKNOWN',
  period: 'Approved for 2021-22 to 2025-26; check with the state sericulture department whether it continues.', criteria: [] });

writeBatch(S, process.argv[2], { header: 'Scheme content batch 10: Gujarat cottage-industry, Maharashtra women startup and backward-class loan schemes, Silk Samagra-2.' });
