// Batch 12: TN CM-ARISE (SC/ST), Punjab SC direct loans, Kerala minority self-employment loans (NMDFC via KSBCDC).
// Writes migration 20261203000025_scheme_content_states_9.sql. Usage: node batch-12.mjs <out.sql>
import { L, ageBetween, createBatch, incomeUpTo, pref, req, writeBatch } from './lib.mjs';

const { S, st } = createBatch();

st('TN', { code: 'TN_CM_ARISE', name: 'Chief Minister Adi Dravidar and Tribal Socio Economic Development Scheme (CM-ARISE)', short: 'CM-ARISE', authority: 'TAHDCO, Adi Dravidar and Tribal Welfare Department, Government of Tamil Nadu', category: 'SUBSIDY',
  groups: ['sc_st', 'new_enterprise', 'existing_msme'], stage: 'ANY', sort: 70,
  summary: 'Front-end subsidy and interest subsidy for SC and ST entrepreneurs starting or expanding a small business in Tamil Nadu.',
  benefits: 'Front-end subsidy of 35% of project cost or ₹3.5 lakh, whichever is lower, plus 6% interest subsidy on the project loan.',
  max: 'Subsidy up to ₹3.5 lakh',
  elig: 'SC or ST residents of Tamil Nadu aged 18 to 55 with family income below ₹3 lakh a year.',
  how: 'Apply online on the TAHDCO schemes portal.',
  app: 'https://newscheme.tahdco.com/', src: 'https://tahdco.com/schemes', checked: true, open: 'OPEN',
  criteria: [req('Founder from SC or ST community', L('social_category', 'in', ['sc', 'st']), 'CM-ARISE is for SC/ST entrepreneurs.'), ageBetween(18, 55), incomeUpTo(3)] });

st('PB', { code: 'PB_PSCFC_DIRECT_LOAN', name: 'Punjab Scheduled Castes Finance Corporation: direct lending scheme', short: 'PSCFC direct loan', authority: 'Punjab Scheduled Castes Land Development and Finance Corporation', category: 'CREDIT',
  groups: ['sc_st', 'pwd'], stage: 'ANY', sort: 70,
  summary: 'Direct low-interest loans from the state corporation for Scheduled Caste members and persons with disabilities in Punjab.',
  benefits: 'Loans for small businesses and other income-generating activities, mostly at about 8% interest, with caps that vary by activity; the corporation\'s other (bank tie-up) schemes carry a subsidy of 50% or ₹10,000, whichever is less.',
  elig: 'Permanent residents of Punjab from Scheduled Castes, or persons with disabilities, aged about 18 to 50-55, with family income within the corporation\'s limit (about ₹1 lakh; no limit for the unemployed per its FAQ).',
  how: 'Apply offline: forms are on the corporation website and at district offices.',
  src: 'https://pbscfc.punjab.gov.in/?q=faq', guide: 'https://pbscfc.punjab.gov.in/?q=node/27', checked: true, open: 'OPEN',
  criteria: [req('SC founder or person with disability', { any: [L('social_category', 'equals', 'sc'), L('pwd_owner', 'equals', true)] }, 'The scheme is for Scheduled Castes and persons with disabilities.')] });

st('KL', { code: 'KL_KSBCDC_NMDFC_LOAN', name: 'KSBCDC self-employment loans for minorities (NMDFC)', short: 'KSBCDC minority loans', authority: 'Kerala State Backward Classes Development Corporation (channel partner of NMDFC)', category: 'CREDIT',
  groups: ['minority', 'women'], stage: 'ANY', sort: 70,
  summary: 'Low-interest self-employment loans for members of minority communities in Kerala.',
  benefits: 'Self Employment Loan 1: up to ₹20 lakh at 6% over 60 months for family income up to ₹3 lakh. Self Employment Loan 2: up to ₹30 lakh at 8% (6% for women) for family income of ₹3-8 lakh.',
  max: 'Up to ₹30 lakh',
  elig: 'Members of notified minority communities in Kerala aged 18 to 55 with family income up to ₹8 lakh a year.',
  how: 'Apply at a KSBCDC regional or sub-district office.',
  src: 'https://ksbcdc.com/nmdfc-schemes/', checked: true, open: 'OPEN',
  criteria: [req('From a notified minority community', L('minority_owner', 'equals', true), 'These loans are for minority communities.'), ageBetween(18, 55), incomeUpTo(8),
    pref('Women get 6% instead of 8% on the larger loan', L('women_led', 'equals', true))] });

writeBatch(S, process.argv[2], { header: 'Scheme content batch 12: TN CM-ARISE, Punjab SC direct loans, Kerala minority loans.' });
