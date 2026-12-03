// Batch 8: central schemes for agri exports, horticulture, cold chain and backward-class entrepreneurs.
// Writes migration 20261203000021_scheme_content_central_4.sql. Usage: node batch-08.mjs <out.sql>
import { L, createBatch, pref, req, writeBatch } from './lib.mjs';

const { S, add } = createBatch();
const agriFood = req('Agriculture, horticulture or food business', { any: [L('sector', 'in', ['agri', 'food']), L('activities', 'contains_any', ['agriculture', 'food_manufacturing', 'food_storage', 'warehousing'])] },
  'The scheme is for agriculture, horticulture or food businesses.');
const scstPref = (text) => pref(text, { any: [L('social_category', 'in', ['sc', 'st'])] });

add({ code: 'APEDA_FAS', name: 'APEDA Agriculture and Processed Food Export Promotion Scheme', short: 'APEDA FAS', j: 'IN', authority: 'Agricultural and Processed Food Products Export Development Authority (APEDA)', category: 'GRANT',
  groups: ['exporters', 'food_processing'], sectors: ['agri', 'food'], stage: 'EXISTING', sort: 60,
  summary: 'Financial assistance to registered exporters of APEDA-scheduled farm and processed food products for infrastructure, quality and market development.',
  benefits: 'Export infrastructure such as packhouses, cold storage, reefer vans and treatment facilities at about 40% of cost (up to ₹2 crore per beneficiary per location); up to 50% for in-house lab equipment (up to ₹50 lakh) and food safety certification; and support for trade fairs, buyer-seller meets and feasibility studies.',
  max: 'Up to ₹2 crore per location (infrastructure)',
  elig: 'Exporters registered with APEDA (RCMC holders) dealing in scheduled products; some components are open to FPOs and state agencies.',
  how: 'Apply online through the APEDA exporter interface with your RCMC login.',
  guide: 'https://apeda.gov.in/sites/default/files/Financial%20Assistance%20Schemes/FAS_Guidelines_05102021.pdf', src: 'https://apeda.gov.in/', checked: true, open: 'UNKNOWN',
  period: 'The 2021 guidelines cover 2021-22 to 2025-26; check APEDA for the current cycle.',
  criteria: [agriFood, req('Exporting, or planning exports', { any: [L('exports', 'equals', true), L('funding_purpose', 'contains', 'export')] }, 'The scheme is for exporters.')] });

add({ code: 'NHB_COLD_STORAGE', name: 'NHB Capital Investment Subsidy for cold storages', short: 'NHB cold storage subsidy', j: 'IN', authority: 'National Horticulture Board, Ministry of Agriculture and Farmers Welfare', category: 'SUBSIDY',
  groups: ['food_processing', 'rural'], sectors: ['agri', 'food', 'logistics'], stage: 'ANY', sort: 61,
  summary: 'Credit-linked subsidy for building, expanding or modernising cold storages and controlled-atmosphere stores for horticulture produce.',
  benefits: 'Back-ended subsidy of 35% of the capital cost in general areas and 50% in North-Eastern, hilly and scheduled areas, for larger cold storages (above 5,000 tonnes; smaller units qualify in the North East).',
  elig: 'Individuals, firms, companies, cooperatives and FPOs building cold storage with promoter equity and a bank term loan.',
  how: 'Apply online to NHB for in-principle approval, build with equity and a bank loan, then submit the subsidy claim.',
  src: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2146934&reg=48&lang=2', guide: 'https://nhb.gov.in/pdf/Cost%20Norms.pdf', checked: true, open: 'OPEN',
  criteria: [agriFood] });

add({ code: 'MIDH', name: 'Mission for Integrated Development of Horticulture', short: 'MIDH', j: 'IN', authority: 'Ministry of Agriculture and Farmers Welfare (State Horticulture Missions)', category: 'SUBSIDY',
  groups: ['rural', 'food_processing', 'new_enterprise'], sectors: ['agri', 'food'], stage: 'ANY', sort: 62,
  summary: 'Subsidies for horticulture enterprises: nurseries, protected cultivation, post-harvest units, small cold storages and markets.',
  benefits: 'Credit-linked back-ended subsidy for entrepreneur-driven components, typically 35% (40% for some) of project cost in general areas and 50% in North-Eastern, hilly and scheduled areas, with component-wise cost norms; cold storages up to 5,000 tonnes are covered here.',
  elig: 'Farmers, entrepreneurs, FPOs, cooperatives and companies taking up approved horticulture components; assistance is limited to the bank loan sanctioned.',
  how: 'Apply through your State Horticulture Mission / district horticulture office.',
  src: 'https://midh.gov.in/FAQ.html', guide: 'https://nhb.gov.in/writereaddata/082825102800MIDH%20Guideline%202025.pdf', checked: true, open: 'OPEN',
  criteria: [agriFood] });

add({ code: 'PMKSY_COLD_CHAIN', name: 'PMKSY: Integrated Cold Chain and Value Addition Infrastructure', short: 'PMKSY cold chain', j: 'IN', authority: 'Ministry of Food Processing Industries', category: 'GRANT',
  groups: ['food_processing', 'sc_st'], sectors: ['agri', 'food', 'logistics'], stage: 'ANY', sort: 63,
  summary: 'Grants for integrated cold chain projects from farm gate to retail, for fruit, vegetables, dairy, meat, fish and other perishables.',
  benefits: 'Grant of 35% of eligible project cost in general areas and 50% in difficult areas (North East, hill states, islands and similar) and for SC/ST, FPO and SHG proposals, subject to a ceiling per project.',
  elig: 'Individuals, firms, companies, cooperatives, FPOs and SHGs setting up integrated cold chain projects, selected through MoFPI calls.',
  how: 'Apply when MoFPI invites proposals (Expression of Interest) on its online portal.',
  src: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2183607&reg=48&lang=2', checked: true, open: 'WINDOW',
  period: 'Approved for the 15th Finance Commission cycle up to 31 March 2026; check MoFPI for new calls.',
  note: 'PIB page opened on 2026-12-03; the MoFPI site failed our certificate check, so no MoFPI link is stored. Confirm current calls and ceilings with MoFPI before applying.',
  criteria: [agriFood, scstPref('SC/ST proposals get the higher 50% rate')] });

add({ code: 'VCF_BC', name: 'Venture Capital Fund for Backward Classes', short: 'VCF-BC', j: 'IN', authority: 'Ministry of Social Justice and Empowerment (IFCI Venture Capital Funds)', category: 'CREDIT',
  groups: ['women', 'pwd'], stage: 'ANY', sort: 64,
  summary: 'Concessional equity and debt for companies owned and run by backward-class entrepreneurs.',
  benefits: 'Investment of ₹20 lakh to ₹15 crore for up to 10 years, as equity (returns of 6% a year or valuation-based) or debt at 6% (5.75% for women and disabled entrepreneurs); up to 75% of project cost for smaller loans.',
  max: '₹20 lakh to ₹15 crore',
  elig: 'Companies at least 51% owned and controlled by backward-class entrepreneurs for 6-12 months, in manufacturing, services or allied sectors creating assets; women and disabled entrepreneurs preferred.',
  how: 'Apply online on the IFCI Venture fund application portal.',
  app: 'https://foa.vcfsc.in/', src: 'https://www.vcfsc.in/vcfbc/eligibility.html', guide: 'https://www.vcfsc.in/vcfbc/fund-features.html', checked: true, open: 'OPEN',
  criteria: [req('Founder from a backward class (OBC)', L('social_category', 'equals', 'obc'), 'VCF-BC is for backward-class entrepreneurs.'),
    req('Registered company', L('legal_structure', 'in', ['company', 'opc', 'public_company']), 'VCF-BC funds companies.'),
    pref('Women and disabled entrepreneurs get a lower rate', { any: [L('women_led', 'equals', true), L('pwd_owner', 'equals', true)] })] });

writeBatch(S, process.argv[2], { header: 'Scheme content batch 8: central agri-export, horticulture, cold chain and backward-class schemes.' });
