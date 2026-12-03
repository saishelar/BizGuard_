// Batch 9: North-East industrial scheme (UNNATI 2024), Tripura incentives, Jharkhand MSME interest subsidy.
// Writes migration 20261203000022_scheme_content_mixed_6.sql. Usage: node batch-09.mjs <out.sql>
import { L, createBatch, msme, newUnit, pref, req, writeBatch } from './lib.mjs';

const { S, add, st } = createBatch();
const NE = ['AS', 'AR', 'MN', 'ML', 'MZ', 'NL', 'SK', 'TR'];
const priorityPref = (text) => pref(text, { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st']), L('pwd_owner', 'equals', true)] });

add({ code: 'UNNATI_2024', name: 'Uttar Poorva Transformative Industrialization Scheme (UNNATI 2024)', short: 'UNNATI 2024', j: 'IN', authority: 'Department for Promotion of Industry and Internal Trade (DPIIT)', category: 'INCENTIVE_PACKAGE',
  groups: ['new_enterprise', 'existing_msme'], stage: 'ANY', sort: 70,
  summary: 'Central incentives for new and expanding manufacturing and service units in the eight North-Eastern states.',
  benefits: 'Capital Investment Incentive, Capital Interest Subvention and a Manufacturing and Services Linked Incentive for eligible new and expanding units, with rates and caps by zone and unit size as set out in the scheme guidelines.',
  elig: 'New or expanding units in eligible zones of Assam, Arunachal Pradesh, Manipur, Meghalaya, Mizoram, Nagaland, Sikkim and Tripura, in eligible sectors.',
  how: 'Register on the UNNATI portal of DPIIT when registration is open.',
  app: 'https://unnati.dpiit.gov.in/', src: 'https://unnati.dpiit.gov.in/', checked: true, open: 'CLOSED',
  period: 'The scheme runs to 2034, but on 2026-12-03 the portal said new registrations were stopped because applications exceeded the funds allocated to the states; it may reopen.',
  criteria: [req('Business located in a North-Eastern state', L('state_code', 'in', NE), 'UNNATI 2024 covers only the eight North-Eastern states.')] });

st('TR', { code: 'TR_TIIPIS', name: 'Tripura Industrial Investment Promotion Incentives Scheme', short: 'TIIPIS', authority: 'Department of Industries and Commerce, Government of Tripura', category: 'INCENTIVE_PACKAGE',
  groups: ['new_enterprise', 'existing_msme', 'women', 'sc_st', 'pwd'], stage: 'ANY', sort: 50,
  summary: 'Capital subsidy, GST reimbursement and purchase preference for MSMEs setting up or expanding in Tripura.',
  benefits: 'Capital investment subsidy of 30% of fixed capital investment (up to ₹1 crore) for non-thrust MSMEs and 40% (up to ₹1.25 crore) for thrust-sector MSMEs, plus 5% more for ST/SC, disabled and women entrepreneurs; reimbursement of GST actually paid, subject to ceilings; and 15% purchase preference in state government tenders for local products.',
  max: 'Capital subsidy up to ₹1.25 crore',
  elig: 'New MSMEs and substantial expansions in Tripura in eligible sectors.',
  how: 'Apply to the Department of Industries and Commerce / District Industries Centre.',
  src: 'https://industries.tripura.gov.in/state-scheme-details', guide: 'https://industries.tripura.gov.in/sites/default/files/Notification%20-%20%20Tripura%20Industrial%20Investment%20Policy%202024.pdf', checked: true, open: 'OPEN',
  period: 'TIIPIS 2022 runs for five years from April 2022; the 2024 investment policy asks for it to be amended.',
  criteria: [msme(['micro', 'small', 'medium']), priorityPref('ST/SC, disabled and women entrepreneurs get 5% more')] });

st('JH', { code: 'JH_MSME_POLICY_INTEREST', name: 'Jharkhand MSME Promotion Policy 2023: interest subsidy', short: 'Jharkhand interest subsidy', authority: 'Department of Industries, Government of Jharkhand', category: 'INTEREST_SUBVENTION',
  groups: ['new_enterprise'], stage: 'NEW', sort: 50,
  summary: 'Interest subsidy for timely repayment on bank loans of new MSMEs in Jharkhand, alongside a comprehensive project investment subsidy.',
  benefits: 'Interest subsidy of 5% a year on the total loan for five years from commercial production, for timely repayment, up to ₹25 lakh (micro), ₹1 crore (small) or ₹2 crore (medium); loans that turn NPA are excluded. The policy also offers a comprehensive project investment subsidy.',
  max: 'Up to ₹25 lakh (micro), ₹1 crore (small), ₹2 crore (medium)',
  elig: 'New micro, small and medium units in Jharkhand with term loans from banks or public financial institutions.',
  how: 'Apply through the Jharkhand single window system after commercial production.',
  guide: 'https://www.jharkhand.gov.in/PDepartment/ViewDocument?id=D014DO002SD00213122023023259626', checked: true, open: 'OPEN',
  criteria: [msme(['micro', 'small', 'medium']), newUnit] });

writeBatch(S, process.argv[2], { header: 'Scheme content batch 9: UNNATI 2024, Tripura and Jharkhand incentives.' });
