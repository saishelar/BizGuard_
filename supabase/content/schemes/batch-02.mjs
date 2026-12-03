// Batch 2: more central business schemes (agri-allied, community finance corporations, exports, startups, skills).
// Writes migration 20261203000015_scheme_content_central_2.sql. Usage: node batch-02.mjs <out.sql>
import { CHECKED, L, NOTE_OK, ageBetween, createBatch, msme, noteNoLink, pref, req, rural, startup, udyam, women, writeBatch } from './lib.mjs';

const { S, add } = createBatch();

const fisheriesOrAgri = (label, acts, sectors) => req(label, { any: [L('sector', 'in', sectors), L('activities', 'contains_any', acts)] }, `The scheme is for ${label.toLowerCase()}.`);
const womenOrScst60 = pref('Women and SC/ST applicants get a higher share (60% instead of 40%)', { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st'])] });
const exporter = req('Exporting, or planning exports', { any: [L('exports', 'equals', true), L('funding_purpose', 'contains', 'export')] }, 'The scheme is for exporters.');

add({ code: 'PMMSY', name: 'Pradhan Mantri Matsya Sampada Yojana', short: 'PMMSY', j: 'IN', authority: 'Department of Fisheries, Ministry of Fisheries, Animal Husbandry and Dairying', category: 'SUBSIDY',
  groups: ['rural', 'women', 'sc_st', 'new_enterprise'], sectors: ['agri', 'food'], stage: 'ANY', sort: 20,
  summary: 'Government share of project cost for fisheries and aquaculture enterprises, from fish farming to processing and marketing.',
  benefits: 'Financial assistance of up to 40% of the unit or project cost for general applicants and 60% for SC/ST and women, for approved fisheries activities such as ponds, hatcheries, recirculating aquaculture, cold chain, fish kiosks and e-marketing.',
  elig: 'Fishers, fish farmers, fish workers and vendors, SHGs/JLGs, cooperatives, FPOs and private entrepreneurs in the fisheries sector.',
  how: 'Prepare a project report or self-contained proposal and submit it to the District Fisheries Office; see the PMMSY portal for components and unit costs.',
  src: 'https://pmmsy.dof.gov.in/', checked: true, open: 'OPEN', criteria: [womenOrScst60] });

add({ code: 'AIF', name: 'Agriculture Infrastructure Fund', short: 'AIF', j: 'IN', authority: 'Department of Agriculture and Farmers Welfare', category: 'INTEREST_SUBVENTION',
  groups: ['rural', 'startup', 'food_processing'], sectors: ['agri', 'food', 'logistics'], stage: 'ANY', sort: 21,
  summary: 'Interest subvention and credit guarantee on loans for post-harvest and farm-gate infrastructure such as warehouses, cold stores and processing units.',
  benefits: '3% a year interest subvention on loans up to ₹2 crore per project for up to 7 years, and credit guarantee cover (CGTMSE) for loans up to ₹2 crore with the fee paid by the government. Lending rate is capped.',
  max: 'Subvention on loans up to ₹2 crore per project',
  elig: 'Farmers, agri-entrepreneurs, startups, FPOs, cooperatives and others building eligible post-harvest or community farming assets; private entities can take up to 25 projects.',
  how: 'Apply on the AIF portal; the lending bank appraises and sanctions the loan.',
  app: 'https://agriinfra.dac.gov.in/', src: 'https://agriinfra.dac.gov.in/', checked: true, open: 'OPEN',
  criteria: [fisheriesOrAgri('Agriculture, food or storage business', ['agriculture', 'dairy_poultry', 'food_manufacturing', 'food_storage', 'warehousing'], ['agri', 'food'])] });

add({ code: 'AHIDF', name: 'Animal Husbandry Infrastructure Development Fund', short: 'AHIDF', j: 'IN', authority: 'Department of Animal Husbandry and Dairying', category: 'INTEREST_SUBVENTION',
  groups: ['existing_msme', 'new_enterprise', 'food_processing'], sectors: ['agri', 'food'], stage: 'ANY', sort: 22,
  summary: 'Interest subvention on loans for dairy, meat and animal feed processing and related infrastructure.',
  benefits: '3% interest subvention for up to 8 years (including a 2-year moratorium) on loans up to 90% of project cost; credit guarantee on part of the term loan for projects within MSME limits.',
  elig: 'Individual entrepreneurs, private companies, FPOs, MSMEs, Section 8 companies and dairy cooperatives.',
  how: 'Submit the project report on the AHIDF Udyami Mitra portal; the bank appraises and the department approves the subvention.',
  app: 'https://ahidf.udyamimitra.in/', src: 'https://ahidf.udyamimitra.in/', checked: true, open: 'UNKNOWN',
  period: 'The realigned scheme was approved until 2025-26; an extension was not confirmed during our check.',
  criteria: [fisheriesOrAgri('Dairy, meat, feed or animal-based processing', ['dairy_poultry', 'food_manufacturing'], ['agri', 'food'])] });

add({ code: 'NLM_EDP', name: 'National Livestock Mission: Entrepreneurship Development', short: 'NLM', j: 'IN', authority: 'Department of Animal Husbandry and Dairying', category: 'SUBSIDY',
  groups: ['rural', 'new_enterprise'], sectors: ['agri'], stage: 'ANY', sort: 23,
  summary: 'One-time 50% capital subsidy for poultry, sheep, goat and pig breeding units.',
  benefits: '50% capital subsidy in two instalments, with ceilings such as ₹25 lakh for a poultry unit, ₹10-50 lakh for sheep and goat units by herd size, and ₹15-30 lakh for piggery units.',
  max: 'Up to ₹50 lakh subsidy (largest sheep/goat unit)',
  elig: 'Individuals, SHGs, FPOs, farmer cooperatives, JLGs and Section 8 companies; land, working capital and personal vehicles are not covered.',
  how: 'Apply on the NLM Udyami Mitra portal; the State Implementing Agency and the bank process it.',
  app: 'https://nlm.udyamimitra.in/', src: 'https://nlm.udyamimitra.in/', checked: true, open: 'OPEN',
  criteria: [fisheriesOrAgri('Livestock or poultry business', ['dairy_poultry', 'agriculture'], ['agri'])] });

add({ code: 'NSFDC_TERM_LOAN', name: 'NSFDC Term Loan for Scheduled Caste entrepreneurs', short: 'NSFDC term loan', j: 'IN', authority: 'National Scheduled Castes Finance and Development Corporation (through state channelising agencies)', category: 'CREDIT',
  groups: ['sc_st', 'new_enterprise'], stage: 'ANY', sort: 24,
  summary: 'Concessional loans for income-generating businesses of SC entrepreneurs, routed through state SC development corporations.',
  benefits: 'Loans up to 90% of the project cost for units costing up to ₹50 lakh, at a concessional interest rate set for the beneficiary (8% in the terms we found), repayable over up to 7 years.',
  max: 'Units costing up to ₹50 lakh',
  elig: 'Members of Scheduled Caste families meeting the income limit set by the scheme and the state agency.',
  how: 'Apply through your state SC development corporation (state channelising agency).',
  src: 'https://nsfdc.nic.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [req('Founder from the Scheduled Caste community', L('social_category', 'equals', 'sc'), 'NSFDC loans are for SC entrepreneurs.'), ageBetween(18)] });

add({ code: 'NBCFDC_NEW_SWARNIMA', name: 'NBCFDC New Swarnima (women of Backward Classes)', short: 'New Swarnima', j: 'IN', authority: 'National Backward Classes Finance and Development Corporation (through state channelising agencies)', category: 'CREDIT',
  groups: ['women'], stage: 'ANY', sort: 25,
  summary: 'Low-interest small loans for women from Backward Classes starting or running a business.',
  benefits: 'Loans of up to 95% of project cost at 5% a year, repayable over up to 8 years. NBCFDC pages give different ceilings (₹1 lakh and ₹2 lakh).',
  elig: 'Women of Backward Classes within the income limit set by NBCFDC.',
  how: 'Apply through your state backward classes corporation (state channelising agency) or partner bank.',
  src: 'https://nbcfdc.gov.in/nbcfdc/web/schemes-flyer', checked: true, open: 'ALWAYS_OPEN',
  note: `${NOTE_OK} Official pages disagree on the loan ceiling and income limit.`,
  criteria: [women, req('Founder from a Backward Class (OBC)', L('social_category', 'equals', 'obc'), 'New Swarnima is for women of Backward Classes.')] });

add({ code: 'NMDFC_VIRASAT', name: 'NMDFC Virasat (loans for minority artisans)', short: 'Virasat', j: 'IN', authority: 'National Minorities Development and Finance Corporation', category: 'CREDIT',
  groups: ['minority', 'artisan', 'women'], stage: 'ANY', sort: 26,
  summary: 'Concessional loans for artisans from notified minority communities for tools, machinery and working capital.',
  benefits: 'Loans up to ₹10 lakh at 5% a year (4% for women) under Credit Line-1, with a higher-income Credit Line-2 at slightly higher rates.',
  max: 'Up to ₹10 lakh',
  elig: 'Artisans from notified minority communities within the family income limits (₹3 lakh for Credit Line-1, ₹8 lakh for Credit Line-2, per a 2025 release).',
  how: 'Apply through the state minorities development corporation or partner bank.',
  src: 'https://nmdfc.org/schemes/virasat-scheme', checked: true, open: 'ALWAYS_OPEN',
  criteria: [req('From a notified minority community', L('minority_owner', 'equals', true), 'Virasat is for minority community artisans.'),
    req('Traditional artisan or craftsperson', L('traditional_artisan', 'equals', true), 'Virasat is for artisans.'), incomeUpTo8()] });

add({ code: 'VCF_SC', name: 'Venture Capital Fund for Scheduled Castes', short: 'VCF-SC', j: 'IN', authority: 'Ministry of Social Justice and Empowerment (managed by IFCI Venture Capital Funds)', category: 'CREDIT',
  groups: ['sc_st', 'women'], stage: 'ANY', sort: 27,
  summary: 'Concessional finance for companies owned and managed by Scheduled Caste entrepreneurs.',
  benefits: 'Assistance from ₹10 lakh to ₹15 crore at a concessional 4% a year (3.75% for women and Divyang SC entrepreneurs), as stated in a 2024 government review.',
  max: '₹10 lakh to ₹15 crore',
  elig: 'Companies with at least 60% shareholding and management control held by SC entrepreneurs for the past 12 months, in manufacturing and services.',
  how: 'Apply to IFCI Venture Capital Funds as set out on its site.',
  src: 'https://www.ifciventure.com/', checked: true, open: 'OPEN',
  note: `IFCI Venture site opened on ${CHECKED}. The application portal named in a 2026 government playbook opened as a different (backward classes) fund, so it is not stored. Confirm terms with IFCI Venture.`,
  criteria: [req('Founder from the Scheduled Caste community', L('social_category', 'equals', 'sc'), 'VCF-SC is for SC entrepreneurs.'),
    req('Registered company', L('legal_structure', 'in', ['company', 'opc', 'public_company']), 'VCF-SC funds companies.'), pref('Women entrepreneurs get a lower rate', L('women_led', 'equals', true))] });

add({ code: 'MSME_PMS', name: 'Procurement and Marketing Support Scheme (trade fair support)', short: 'PMS', j: 'IN', authority: 'Ministry of MSME (through MSME Development and Facilitation Offices)', category: 'MARKET_SUPPORT',
  groups: ['existing_msme', 'women', 'sc_st'], stage: 'EXISTING', sort: 28,
  summary: 'Reimburses part of the cost for micro and small enterprises taking part in domestic trade fairs and exhibitions.',
  benefits: 'Reimbursement of most of the stall rent for domestic trade fairs (higher for priority categories) plus some freight, for up to two events a year; also support for marketing awareness and capacity building.',
  elig: 'Manufacturing and service micro and small enterprises with valid Udyam registration.',
  how: 'Claim online within 30 days of the event through the MSME Development and Facilitation Office.',
  src: 'https://msme.gov.in/1-marketing-promotion-schemes', checked: true, open: 'OPEN', criteria: [udyam, msme(['micro', 'small'])] });

add({ code: 'STARTUP_80IAC', name: 'Startup India tax holiday (Section 80-IAC)', short: '80-IAC tax exemption', j: 'IN', authority: 'DPIIT and the Inter-Ministerial Board', category: 'INCENTIVE_PACKAGE',
  groups: ['startup'], stage: 'ANY', sort: 29,
  summary: 'Income tax deduction of 100% of profits for 3 consecutive years for eligible DPIIT-recognised startups.',
  benefits: '100% deduction of profits from the eligible business for any 3 consecutive years within the allowed window, after a certificate from the Inter-Ministerial Board.',
  elig: 'DPIIT-recognised private limited companies or LLPs incorporated on or after 1 April 2016 (and before the current cut-off), within the turnover limit.',
  how: 'Get DPIIT recognition on the Startup India portal, then apply for the 80-IAC certificate there.',
  app: 'https://www.startupindia.gov.in/content/sih/en/startupgov/startup_recognition_page.html', src: 'https://www.startupindia.gov.in/content/sih/en/startupgov/startup_recognition_page.html', checked: true, open: 'OPEN',
  criteria: [startup, req('Private limited company or LLP', L('legal_structure', 'in', ['company', 'opc', 'LLP']), '80-IAC is for companies and LLPs.')] });

add({ code: 'MSME_TEAM', name: 'MSME Trade Enablement and Marketing (TEAM) on ONDC', short: 'TEAM', j: 'IN', authority: 'Ministry of MSME (NSIC implements, ONDC technical partner)', category: 'MARKET_SUPPORT',
  groups: ['existing_msme', 'women'], stage: 'EXISTING', sort: 30,
  summary: 'Helps micro and small enterprises start selling online on ONDC, with onboarding, catalogue and logistics support.',
  benefits: 'Covers ONDC onboarding and catalogue building (up to ₹2,500 per enterprise), account management support (up to ₹5,000) and some logistics cost, plus e-commerce and digital marketing training. Half the target is women-owned enterprises.',
  elig: 'Micro and small enterprises with Udyam registration.', how: 'Register on the TEAM portal through NSIC; a Seller Network Participant onboards you.',
  src: 'https://ramp.msme.gov.in/ramp/RAMP-initiative/msme-team-initiative/msme-team-initiative', checked: true, open: 'OPEN', period: 'Scheme period 2024-27', valid_until: '2027-03-31',
  criteria: [udyam, msme(['micro', 'small']), pref('Women-owned units are a priority', L('women_led', 'equals', true))] });

add({ code: 'NDFDC_LOANS', name: 'NDFDC (NHFDC) loans for persons with disabilities', short: 'NDFDC loans', j: 'IN', authority: 'National Divyangjan Finance and Development Corporation', category: 'CREDIT',
  groups: ['pwd', 'new_enterprise'], stage: 'ANY', sort: 31,
  summary: 'Concessional loans for self-employment and small businesses run by persons with disabilities.',
  benefits: 'Loans for small trading and service businesses (up to ₹3-5 lakh), commercial vehicles (up to ₹10 lakh), small industrial units (up to ₹25 lakh) and more, with a general limit of ₹50 lakh; a 1% interest rebate for women with disabilities on small loans.',
  max: 'Up to ₹50 lakh per beneficiary',
  elig: 'Indian citizens aged 18 or over with 40% or more disability; no upper age or income limit; not holding an outstanding loan under another government scheme.',
  how: 'Apply through the State Channelising Agency or partner bank.',
  src: 'https://ndfdc.nic.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [req('Owner is a person with disability (40% or more)', L('pwd_owner', 'equals', true), 'NDFDC loans are for persons with disabilities.'), ageBetween(18)] });

add({ code: 'EPM_EXPORT_CREDIT', name: 'Export Promotion Mission: interest subvention and collateral support', short: 'Export credit support', j: 'IN', authority: 'Department of Commerce, with the Ministry of MSME and Ministry of Finance (DGFT notices)', category: 'INTEREST_SUBVENTION',
  groups: ['exporters', 'existing_msme'], stage: 'EXISTING', sort: 32,
  summary: 'Cheaper export credit and guarantee cover for MSME exporters.',
  benefits: 'Interest subvention of 2.75% a year on pre- and post-shipment credit for notified products (capped per exporter each year, extra for some markets), and guarantee cover on export credit of up to 85% for micro and small and 65% for medium exporters.',
  elig: 'MSME exporters, for exports of products on the notified list.', how: 'Ask your bank; scheme guidelines and trade notices are on the DGFT site.',
  src: 'https://www.dgft.gov.in/CP/index.jsp?opt=scheme-guidelines', checked: true, open: 'OPEN', period: 'Mission period FY 2025-26 to 2030-31',
  note: `DGFT guidelines page opened on ${CHECKED}. Implementation moved between agencies in 2026; check the latest DGFT trade notice for the current rate and cap.`,
  criteria: [exporter, msme(['micro', 'small', 'medium'])] });

add({ code: 'RODTEP', name: 'RoDTEP (Remission of Duties and Taxes on Exported Products)', short: 'RoDTEP', j: 'IN', authority: 'Department of Commerce / DGFT and CBIC (ICEGATE)', category: 'INCENTIVE_PACKAGE',
  groups: ['exporters'], stage: 'EXISTING', sort: 33,
  summary: 'Refunds embedded duties and taxes on exports as transferable e-scrips.',
  benefits: 'Exporters get e-scrips at notified rates (Appendix 4R) that pay basic customs duty on imports or can be transferred to another importer.',
  elig: 'Exporters of eligible products; some categories such as SEZ/EOU units and re-exports are excluded.',
  how: 'Claim RoDTEP in the shipping bill, then generate e-scrips on ICEGATE (needs ICEGATE registration and a digital signature).',
  src: 'https://www.icegate.gov.in/guidelines/others/advisory-e-scrip-avail-export-incentive-schemes-rosctl-rodtep', checked: true, open: 'UNKNOWN',
  note: `ICEGATE advisory opened on ${CHECKED}. Confirm that the scheme and your product's rate are current on the DGFT site.`, criteria: [exporter] });

add({ code: 'MSME_ESDP', name: 'Entrepreneurship and Skill Development Programme', short: 'ESDP', j: 'IN', authority: 'Ministry of MSME (MSME Development and Facilitation Offices)', category: 'SKILL_SUPPORT',
  groups: ['new_enterprise', 'women', 'sc_st', 'youth'], stage: 'ANY', sort: 34,
  summary: 'Short training programmes for people starting a business and for existing MSMEs.',
  benefits: 'Awareness programmes, skill training and management programmes of one to six weeks; fees are waived for SC/ST, women, persons with disability, ex-servicemen and BPL participants.',
  elig: 'Aspiring and existing entrepreneurs aged 18 or over; some courses need Class 8 or 10.', how: 'Pick a programme from the MSME programme calendar and register with the organising office.',
  open: 'OPEN', note: noteNoLink('dcmsme.gov.in, certificate could not be verified'),
  criteria: [ageBetween(18), pref('Free for women, SC/ST, PwD and ex-servicemen', { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st']), L('pwd_owner', 'equals', true), L('ex_serviceman', 'equals', true)] })] });

add({ code: 'MAHILA_COIR_YOJANA', name: 'Mahila Coir Yojana', authority: 'Coir Board, Ministry of MSME', short: 'MCY', j: 'IN', category: 'SUBSIDY',
  groups: ['women', 'rural', 'artisan'], stage: 'NEW', sort: 35,
  summary: 'Training and 75% subsidy on coir spinning equipment for rural women artisans.',
  benefits: 'Two months of training with a stipend, then 75% subsidy on motorised ratts and other coir processing equipment (ceilings around ₹7,500 for a motorised ratt in the guidelines we found).',
  elig: 'Rural women artisans in coir-producing areas; one per household.', how: 'Apply to the nearest Coir Board office.',
  open: 'UNKNOWN', note: noteNoLink('coirboard.gov.in, timed out') + ' The guidelines we found date from 2017-2019.',
  criteria: [women, rural] });

add({ code: 'SIDBI_FFS', name: 'Fund of Funds for Startups (FFS 2.0)', short: 'Fund of Funds', j: 'IN', authority: 'DPIIT, managed by SIDBI', category: 'GRANT',
  groups: ['startup'], stage: 'ANY', sort: 36,
  summary: 'Government money invested in venture capital funds (AIFs), which then invest equity in startups.',
  benefits: 'SIDBI commits capital to SEBI-registered Category I and II AIFs, which invest in startups; FFS 2.0 added ₹10,000 crore from April 2026. Startups raise money from those funds, not from SIDBI directly.',
  elig: 'Startups raising equity from AIFs backed by the Fund of Funds.', how: 'Approach venture funds backed by SIDBI FFS; see the Startup India funding guide.',
  src: 'https://www.sidbi.in/blog/startup-funding-in-india', checked: true, open: 'OPEN', criteria: [startup] });

function incomeUpTo8() { return req('Family income up to ₹8 lakh a year', L('family_income_lakh', 'lte', 8), 'Virasat has family income limits (₹3 lakh or ₹8 lakh by credit line).'); }

writeBatch(S, process.argv[2], { header: 'Scheme content batch 2: more central business schemes.' });
