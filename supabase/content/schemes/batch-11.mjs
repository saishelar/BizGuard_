// Batch 11: community and self-employment schemes in TS, KA, MP, RJ, UP.
// Writes migration 20261203000024_scheme_content_states_8.sql. Usage: node batch-11.mjs <out.sql>
// Sources were opened on the check date; a site that failed (certificate, error page, timeout) gets no link.
import { L, ageBetween, createBatch, incomeUpTo, minEducation, newUnit, noteNoLink, pref, req, writeBatch } from './lib.mjs';

const { S, st } = createBatch();
const sc = req('Founder from SC community', L('social_category', 'equals', 'sc'), 'The scheme is for Scheduled Caste entrepreneurs.');
const stc = req('Founder from ST community', L('social_category', 'equals', 'st'), 'The scheme is for Scheduled Tribe entrepreneurs.');
const scst = req('Founder from SC or ST community', L('social_category', 'in', ['sc', 'st']), 'The scheme is for SC/ST entrepreneurs.');
const obc = req('Founder from a backward class (OBC)', L('social_category', 'equals', 'obc'), 'The scheme is for backward-class applicants.');
const minority = req('From a notified minority community', L('minority_owner', 'equals', true), 'The scheme is for religious minority communities.');

st('TS', { code: 'TS_RAJIV_YUVA_VIKASAM', name: 'Rajiv Yuva Vikasam', authority: 'Government of Telangana (SC, ST, BC and Minority Welfare corporations)', category: 'SUBSIDY',
  groups: ['youth', 'sc_st', 'minority', 'new_enterprise'], stage: 'NEW', sort: 60,
  summary: 'Loans with a large subsidy for unemployed youth from SC, ST, BC and minority communities to start a self-employment unit.',
  benefits: 'Units up to about ₹3 lakh (the budget speech mentions up to ₹4 lakh): 80% subsidy on loans up to ₹1 lakh, 70% up to ₹2 lakh and 60% up to ₹3 lakh, the rest as a bank loan.',
  max: 'Units up to about ₹3-4 lakh',
  elig: 'Unemployed youth in Telangana from SC, ST, BC or minority communities, within the scheme\'s age and income limits.',
  how: 'Apply online on the TGOBMMS portal when applications are open.',
  app: 'https://tgobmms.cgg.gov.in/', src: 'https://kamareddy.telangana.gov.in/scheme/rajiv-yuva-vikasam-scheme/', checked: true, open: 'WINDOW',
  period: 'The first round took applications in March-April 2025; check TGOBMMS for later rounds.',
  criteria: [req('From SC, ST, BC or minority community', { any: [L('social_category', 'in', ['sc', 'st', 'obc']), L('minority_owner', 'equals', true)] }, 'The scheme is for SC, ST, BC and minority youth.'), newUnit] });

st('KA', { code: 'KA_KMDC_SELF_EMPLOYMENT', name: 'Karnataka Minorities Development Corporation: self-employment scheme', short: 'KMDC self-employment', authority: 'Karnataka Minorities Development Corporation', category: 'SUBSIDY',
  groups: ['minority'], stage: 'ANY', sort: 60,
  summary: 'Bank loans with a one-third subsidy for minority-community members starting or improving a small handicraft, service or agro-based business.',
  benefits: 'Subsidy of 33% of the unit cost, up to ₹1 lakh, with the rest as a loan from a nationalised or scheduled bank.', max: 'Subsidy up to ₹1 lakh',
  elig: 'Permanent residents of Karnataka from religious minority communities, aged 18 to 55, family income up to ₹6 lakh, no family member in government or PSU service, and no earlier KMDC loan.',
  how: 'Apply online through KMDC when applications are invited.',
  src: 'https://kmdc.karnataka.gov.in/29/self-employment-scheme/en', checked: true, open: 'WINDOW',
  criteria: [minority, ageBetween(18, 55), incomeUpTo(6)] });

st('KA', { code: 'KA_DEVARAJ_URS_LOAN', name: 'D. Devaraj Urs Backward Classes Development Corporation: self-employment loans', short: 'Devaraj Urs loans', authority: 'D. Devaraj Urs Backward Classes Development Corporation', category: 'CREDIT',
  groups: ['new_enterprise'], stage: 'ANY', sort: 61,
  summary: 'Small loans with a subsidy for people from backward classes in Karnataka to start a self-employment activity.',
  benefits: 'Individual loans of up to about ₹50,000 with part as subsidy (around 30%, capped) and the rest at 4% interest; larger self-employment loans up to ₹2 lakh with a tiered subsidy under 2023 guidelines.',
  elig: 'Backward Classes (Category 1, 2A, 3A, 3B) in Karnataka aged 18 to 55; some schemes need a BPL card.',
  how: 'Apply online through the corporation when applications are invited.', open: 'WINDOW',
  note: noteNoLink('dbcdc.karnataka.gov.in, certificate could not be verified'), criteria: [obc, ageBetween(18, 55)] });

st('KA', { code: 'KA_VALMIKI_SEP', name: 'Maharshi Valmiki ST Development Corporation: self-employment programme', short: 'Valmiki SEP', authority: 'Karnataka Maharshi Valmiki Scheduled Tribes Development Corporation', category: 'SUBSIDY',
  groups: ['sc_st', 'women'], stage: 'NEW', sort: 62,
  summary: 'Subsidy with a bank loan for Scheduled Tribe members in Karnataka starting a self-employment unit.',
  benefits: 'Units up to ₹1 lakh with 50% (up to ₹50,000) as subsidy and the rest as a bank loan; schemes for ST women give 70% of the unit cost up to ₹2 lakh as subsidy; goods vehicle units get up to 70% (₹3.5 lakh).',
  elig: 'Scheduled Tribe members in Karnataka within the corporation\'s age and income limits.',
  how: 'Apply online through the corporation when applications are invited.', open: 'WINDOW',
  note: noteNoLink('kmvstdcl.karnataka.gov.in, certificate could not be verified'),
  criteria: [stc, pref('ST women get a higher subsidy', L('women_led', 'equals', true))] });

st('MP', { code: 'MP_SANT_RAVIDAS', name: 'Sant Ravidas Swarojgar Yojana', authority: 'Scheduled Caste Welfare Department, Government of Madhya Pradesh', category: 'INTEREST_SUBVENTION',
  groups: ['sc_st', 'youth', 'new_enterprise'], stage: 'NEW', sort: 60,
  summary: 'Interest subsidy and loan guarantee support for Scheduled Caste youth starting a manufacturing, service or trading unit.',
  benefits: 'Interest subsidy on term and working capital loans for up to 7 years (sources show 3% to 5% a year) with guarantee fee support, for manufacturing projects of ₹1-50 lakh and service or retail projects of ₹1-25 lakh.',
  max: 'Projects up to ₹50 lakh',
  elig: 'Scheduled Caste residents of Madhya Pradesh aged about 18 to 40, with minimum education (Class 8-12 by source) and family income up to ₹12 lakh, not loan defaulters.',
  how: 'Apply online on the MP SAMAST portal.', open: 'OPEN',
  note: noteNoLink('merayuva.mp.gov.in, self-signed certificate'),
  criteria: [sc, ageBetween(18, 40), minEducation(8, 'Class 8'), incomeUpTo(12)] });

st('RJ', { code: 'RJ_BRUPY', name: 'Dr. Bhimrao Ambedkar Rajasthan Dalit, Adivasi Udyam Protsahan Yojana', short: 'BRUPY', authority: 'Department of Industries and Commerce, Government of Rajasthan', category: 'SUBSIDY',
  groups: ['sc_st', 'new_enterprise'], stage: 'ANY', sort: 60,
  summary: 'Margin money subsidy and interest subsidy for SC and ST entrepreneurs in Rajasthan.',
  benefits: 'Margin money subsidy of 25% of project cost (up to ₹25 lakh) and interest subsidy of 9% on loans up to ₹25 lakh, 7% from ₹25 lakh to ₹5 crore and 6% from ₹5 crore to ₹10 crore, per the MSME Policy 2024.',
  max: 'Margin money up to ₹25 lakh',
  elig: 'SC and ST entrepreneurs setting up or expanding units in Rajasthan.',
  how: 'Apply online on the BRUPY portal / through the District Industries Centre.', open: 'OPEN',
  note: noteNoLink('brupy.rajasthan.gov.in, returned an error page'), criteria: [scst] });

st('UP', { code: 'UP_GRAMODYOG_ROZGAR', name: 'Mukhyamantri Gramodyog Rozgar Yojana', authority: 'Uttar Pradesh Khadi and Village Industries Board', category: 'INTEREST_SUBVENTION',
  groups: ['rural', 'new_enterprise', 'women', 'sc_st', 'minority', 'pwd', 'ex_serviceman'], stage: 'NEW', sort: 60,
  summary: 'Low-interest bank loans for village industries in rural Uttar Pradesh.',
  benefits: 'Bank loans for projects up to ₹10 lakh (up to about 90% of project cost) with interest subsidy so the borrower pays a very low rate; reserved categories, minorities, women, disabled and ex-servicemen get better terms.',
  max: 'Projects up to ₹10 lakh',
  elig: 'Residents setting up a village industry unit in rural Uttar Pradesh.',
  how: 'Apply through the UP Khadi and Village Industries Board / district village industries office.', open: 'OPEN',
  note: noteNoLink('upkvib.gov.in, could not be reached'),
  criteria: [req('Rural business', L('area_type', 'equals', 'rural'), 'The scheme is for units in rural areas.'), newUnit] });

writeBatch(S, process.argv[2], { header: 'Scheme content batch 11: community and self-employment schemes (TS, KA, MP, RJ, UP).' });
