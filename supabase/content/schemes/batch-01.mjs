// Record of the first batch (migration 20261203000014_scheme_content.sql, already applied).
// Do not regenerate it; changes go in a new batch file and a new migration.
// Generates supabase/migrations/20261203000014_scheme_content.sql from the research notes.
// Usage: node gen.mjs <output.sql>
import { writeFileSync } from 'node:fs';

const CHECKED = '2026-12-03';
const NAMES = {
  AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', AS: 'Assam', BR: 'Bihar', CG: 'Chhattisgarh', GA: 'Goa', GJ: 'Gujarat', HR: 'Haryana',
  HP: 'Himachal Pradesh', JH: 'Jharkhand', KA: 'Karnataka', KL: 'Kerala', MP: 'Madhya Pradesh', MH: 'Maharashtra', MN: 'Manipur',
  ML: 'Meghalaya', MZ: 'Mizoram', NL: 'Nagaland', OD: 'Odisha', PB: 'Punjab', RJ: 'Rajasthan', SK: 'Sikkim', TN: 'Tamil Nadu',
  TS: 'Telangana', TR: 'Tripura', UP: 'Uttar Pradesh', UK: 'Uttarakhand', WB: 'West Bengal', AN: 'Andaman and Nicobar Islands',
  CH: 'Chandigarh', DH: 'Dadra and Nagar Haveli and Daman and Diu', DL: 'Delhi', JK: 'Jammu and Kashmir', LA: 'Ladakh',
  LD: 'Lakshadweep', PY: 'Puducherry',
};
const UTS = new Set(['AN', 'CH', 'DH', 'DL', 'JK', 'LA', 'LD', 'PY']);

// ---------- criterion helpers (same condition tree as licence rules) ----------
const L = (field, op, value) => (value === undefined ? { field, op } : { field, op, value });
const req = (label, condition, fail) => ({ label, condition, kind: 'REQUIRED', fail });
const pref = (label, condition) => ({ label, condition, kind: 'PREFERRED' });

const inState = (code) => req(`Business located in ${NAMES[code]}`, L('state_code', 'equals', code),
  `This is a ${NAMES[code]} scheme and your business profile is in another state.`);
const ageBetween = (min, max) => req(max ? `Founder aged ${min} to ${max}` : `Founder aged ${min} or over`,
  max ? { all: [L('founder_age', 'gte', min), L('founder_age', 'lte', max)] } : L('founder_age', 'gte', min),
  max ? `The scheme is for founders aged ${min} to ${max}.` : `The scheme is for founders aged ${min} or over.`);
const ageRelaxed = (min, max, relaxMax, who, relaxCond) => req(`Founder aged ${min} to ${max} (up to ${relaxMax} for ${who})`,
  { any: [{ all: [L('founder_age', 'gte', min), L('founder_age', 'lte', max)] }, { all: [L('founder_age', 'gte', min), L('founder_age', 'lte', relaxMax), relaxCond] }] },
  `The age limit is ${min} to ${max}, or up to ${relaxMax} for ${who}.`);
const priorityCond = { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st', 'obc']), L('pwd_owner', 'equals', true)] };
const minEducation = (years, label) => req(`Founder has passed ${label}`, L('founder_education_years', 'gte', years), `The scheme asks for at least ${label}.`);
const newUnit = req('New enterprise (not yet operating)', L('setup_stage', 'equals', 'planning'), 'The scheme supports new units; your profile says the business is already operating.');
const noPriorSubsidy = req('No earlier government subsidy for a business', L('prior_govt_subsidy', 'equals', false), 'Applicants who already received a similar government subsidy are usually excluded.');
const women = req('Woman-led business', L('women_led', 'equals', true), 'The scheme is for women entrepreneurs.');
const scst = req('Founder from SC or ST community', L('social_category', 'in', ['sc', 'st']), 'The scheme is for SC/ST entrepreneurs.');
const womenOrScst = req('Woman-led, or founder from SC/ST community', { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st'])] }, 'The scheme is for women and/or SC/ST entrepreneurs.');
const udyam = req('Udyam registered', L('udyam_registered', 'equals', true), 'The scheme needs Udyam registration first (it is free on udyamregistration.gov.in).');
const msme = (classes) => req(classes.length === 3 ? 'Micro, small or medium enterprise' : classes.length === 2 ? 'Micro or small enterprise' : 'Micro enterprise',
  L('msme_class', 'in', classes), 'Your MSME class in the profile is outside what the scheme covers.');
const manufacturing = req('Manufacturing business', L('business_type', 'equals', 'manufacturing'), 'The scheme covers manufacturing units.');
const projectUpTo = (lakh) => req(`Project cost up to ₹${fmtL(lakh)}`, L('project_cost_lakh', 'lte', lakh), `The scheme's project limit is ₹${fmtL(lakh)}.`);
const incomeUpTo = (lakh) => req(`Family income up to ₹${fmtL(lakh)} a year`, L('family_income_lakh', 'lte', lakh), `The scheme is for families earning up to ₹${fmtL(lakh)} a year.`);
const firstGen = req('First-generation entrepreneur', L('first_generation', 'equals', true), 'The scheme is for first-generation entrepreneurs.');
const startup = req('DPIIT-recognised startup', L('dpiit_startup', 'equals', true), 'The scheme is for DPIIT-recognised startups.');
const priorityGroups = pref('Women, SC/ST, ex-servicemen or persons with disability usually get a higher rate',
  { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st']), L('ex_serviceman', 'equals', true), L('pwd_owner', 'equals', true)] });
const rural = pref('Rural location usually gets a higher rate', L('area_type', 'equals', 'rural'));
function fmtL(l) { return l >= 100 ? `${l / 100} crore` : `${l} lakh`; }

// ---------- document helpers ----------
const D = (name, note) => ({ name, need: 'MANDATORY', note });
const C = (name, note) => ({ name, need: 'CONDITIONAL', note });

const NOTE_OK = `Official page opened on ${CHECKED}. Terms are our summary of official sources and may have changed: confirm amounts, dates and conditions on the official page before applying.`;
const noteNoLink = (site) => `The official site${site ? ` (${site})` : ''} could not be opened during our check on ${CHECKED}, so no link is stored. Confirm the current scheme on the official site or with the District Industries Centre.`;

// ---------- central schemes ----------
const S = [];
const add = (s) => S.push(s);

add({ code: 'PMEGP', name: "Prime Minister's Employment Generation Programme", short: 'PMEGP', j: 'IN', authority: 'Ministry of MSME (KVIC is the nodal agency; KVIB and District Industries Centres implement)',
  category: 'SUBSIDY', groups: ['new_enterprise', 'rural', 'women', 'sc_st', 'youth'], stage: 'NEW', sort: 1,
  summary: 'Margin-money subsidy on a bank loan for setting up a new micro enterprise in manufacturing or services.',
  benefits: 'A share of the project cost is given as margin-money subsidy on a bank loan: 15% (urban) or 25% (rural) for general applicants, and higher rates up to 35% for special categories such as SC/ST, OBC, minorities, women, ex-servicemen and persons with disability. The applicant puts in a small own contribution and the bank lends the rest.',
  max: 'Project cost up to ₹50 lakh (manufacturing) or ₹20 lakh (services)',
  elig: 'Individuals aged 18 or over; Class 8 pass for projects above ₹10 lakh (manufacturing) or ₹5 lakh (services). Only new units; units that already got a government subsidy are not covered. Institutions such as registered societies, SHGs and cooperatives can also apply.',
  how: 'Apply online on the KVIC PMEGP e-portal, choose KVIC, KVIB or DIC as the agency, upload documents, attend the interview at the district task force, and complete the Entrepreneurship Development Programme (EDP) training before the bank releases the loan.',
  src: 'https://www.myscheme.gov.in/schemes/pmegp', checked: true, open: 'ALWAYS_OPEN',
  note: `myScheme page opened on ${CHECKED}. The KVIC PMEGP e-portal (kviconline.gov.in) did not respond during our check, so the apply link is not stored yet. EDP rules differ between guideline versions; confirm on the KVIC guidelines.`,
  criteria: [ageBetween(18), newUnit, noPriorSubsidy,
    req('Project cost within the PMEGP limit', { any: [{ all: [L('business_type', 'equals', 'manufacturing'), L('project_cost_lakh', 'lte', 50)] }, { all: [L('business_type', 'in', ['services', 'trading']), L('project_cost_lakh', 'lte', 20)] }] }, 'PMEGP limits are ₹50 lakh for manufacturing and ₹20 lakh for services.'),
    req('Class 8 pass if the project is above ₹10 lakh (manufacturing) / ₹5 lakh (services)', { any: [L('project_cost_lakh', 'lte', 5), L('founder_education_years', 'gte', 8), { all: [L('business_type', 'equals', 'manufacturing'), L('project_cost_lakh', 'lte', 10)] }] }, 'For larger projects PMEGP asks for Class 8 pass.'),
    pref('Special category (higher subsidy)', { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st', 'obc']), L('ex_serviceman', 'equals', true), L('pwd_owner', 'equals', true), L('minority_owner', 'equals', true)] }), rural],
  docs: [D('Aadhaar card'), D('PAN card'), D('Project report'), D('Passport-size photograph'), C('Caste certificate', 'If applying under SC/ST/OBC'), C('Special category certificate', 'Ex-servicemen, PwD, minority etc.'), C('Rural area certificate', 'For the rural subsidy rate'), C('Education or EDP / skill training certificate', 'Class 8 pass needed for larger projects'), C('Registration certificate and authorisation letter / bye-laws', 'For institutions such as societies and cooperatives')] });

add({ code: 'PMMY_MUDRA', name: 'Pradhan Mantri MUDRA Yojana', short: 'MUDRA', j: 'IN', authority: 'Department of Financial Services, Ministry of Finance (MUDRA)', category: 'CREDIT',
  groups: ['new_enterprise', 'existing_msme', 'women'], stage: 'ANY', sort: 2,
  summary: 'Collateral-free loans through banks, NBFCs and MFIs for small non-farm income-generating businesses.',
  benefits: 'Loans in four categories: Shishu up to ₹50,000, Kishore from ₹50,000 to ₹5 lakh, Tarun from ₹5 lakh to ₹10 lakh, and Tarun Plus from ₹10 lakh to ₹20 lakh for borrowers who repaid an earlier Tarun loan. No collateral is asked for these loans.',
  max: 'Up to ₹20 lakh (Tarun Plus)',
  elig: 'Micro and small enterprises in manufacturing, trading, services and allied agricultural activities, with a loan need within the MUDRA limits and no default with any lender.',
  how: 'Apply at a bank, NBFC or MFI branch, or online through the JanSamarth portal.',
  app: 'https://www.jansamarth.in/', src: 'https://www.mudra.org.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [req('Loan need up to ₹20 lakh', L('project_cost_lakh', 'lte', 20), 'MUDRA loans go up to ₹20 lakh.'), req('Micro or small enterprise', L('msme_class', 'in', ['micro', 'small']), 'MUDRA is for micro and small units.')],
  docs: [D('Proof of identity', 'Voter ID, driving licence, PAN, Aadhaar or passport'), D('Proof of address', 'Recent utility bill, property tax receipt or similar'), D('Proof of business identity and address', 'Licences or registration certificates of the unit'), D('Bank statement'), C('Last two years balance sheets and income tax / GST returns', 'For larger (Kishore / Tarun) loans'), C('Project report', 'For larger loans'), C('Quotation of machinery or items to be bought')] });

add({ code: 'STAND_UP_INDIA', name: 'Stand-Up India', short: 'Stand-Up India', j: 'IN', authority: 'Department of Financial Services, Ministry of Finance (portal by SIDBI)', category: 'CREDIT',
  groups: ['women', 'sc_st', 'new_enterprise'], stage: 'NEW', sort: 3,
  summary: 'Bank loans from ₹10 lakh to ₹1 crore for a first (greenfield) venture by SC/ST and/or women entrepreneurs.',
  benefits: 'Composite term loan and working capital from scheduled commercial banks between ₹10 lakh and ₹1 crore for a greenfield enterprise in manufacturing, services, trading or allied agriculture. The portal also offers handholding with training and loan applications.',
  max: '₹10 lakh to ₹1 crore loan',
  elig: 'SC/ST and/or women entrepreneurs aged 18 or over; first-time (greenfield) venture; for firms and companies at least 51% shareholding and control with SC/ST and/or women; no default with any bank; at least 10% own contribution.',
  how: 'Apply at any scheduled commercial bank branch, through the Stand-Up India portal, or through the Lead District Manager.',
  app: 'https://www.standupmitra.in/', src: 'https://www.standupmitra.in/Home/SUISchemes', checked: true, open: 'ALWAYS_OPEN',
  criteria: [womenOrScst, ageBetween(18), newUnit, req('Project needs a loan between ₹10 lakh and ₹1 crore', { all: [L('project_cost_lakh', 'gte', 10), L('project_cost_lakh', 'lte', 112)] }, 'Stand-Up India loans are between ₹10 lakh and ₹1 crore (with at least 10% own contribution).')],
  docs: [D('Proof of identity'), D('Proof of residence'), D('Proof of business address'), D('Statement of assets and liabilities of promoters and guarantors, with latest income tax returns'), D('Projected balance sheets'), C('MoA/AoA or partnership deed', 'For companies and firms'), C('Certificate of incorporation', 'For companies, to show the SC/ST/woman majority stake'), C('SC/ST certificate'), C('Rent agreement', 'If premises are rented'), C('Pollution control board clearance', 'If applicable'), C('MSME / Udyam registration', 'If applicable'), C('Title or lease deeds', 'For any property offered as security')] });

add({ code: 'CGTMSE', name: 'Credit Guarantee Scheme for Micro and Small Enterprises', short: 'CGTMSE', j: 'IN', authority: 'Credit Guarantee Fund Trust for Micro and Small Enterprises (Ministry of MSME and SIDBI)', category: 'GUARANTEE',
  groups: ['new_enterprise', 'existing_msme', 'women'], stage: 'ANY', sort: 4,
  summary: 'A government-backed guarantee so banks can lend to micro and small enterprises without collateral or a third-party guarantee.',
  benefits: 'The trust guarantees a large share of the loan to the lending bank, so the borrower does not need to pledge collateral. Women-owned and some other priority units get a higher guarantee cover.',
  elig: 'New and existing micro and small enterprises in manufacturing, services and retail trade borrowing from a member lending institution.',
  how: 'Ask your bank or NBFC for a loan covered under CGTMSE; the lender applies for the guarantee and the guarantee fee is usually passed on.',
  src: 'https://www.cgtmse.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [msme(['micro', 'small'])] });

add({ code: 'PM_VISHWAKARMA', name: 'PM Vishwakarma', short: 'PM Vishwakarma', j: 'IN', authority: 'Ministry of MSME', category: 'CREDIT',
  groups: ['artisan'], stage: 'ANY', sort: 5,
  summary: 'Recognition, training, toolkit support and low-interest loans for traditional artisans and craftspeople in 18 trades.',
  benefits: 'PM Vishwakarma certificate and ID; skill training with a stipend of ₹500 a day; a toolkit incentive of ₹15,000 as an e-voucher; collateral-free loans of ₹1 lakh and then ₹2 lakh at a concessional 5% interest; incentives for digital transactions and marketing support.',
  max: 'Loans up to ₹3 lakh in two tranches',
  elig: 'Artisans and craftspeople working with hands and tools in one of the 18 listed family-based trades, self-employed, aged 18 or over.',
  how: 'Register at a Common Service Centre with Aadhaar-based verification, then verification by the gram panchayat / urban local body and the district committee.',
  app: 'https://pmvishwakarma.gov.in/', src: 'https://pmvishwakarma.gov.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [req('Traditional artisan or craftsperson in a listed trade', L('traditional_artisan', 'equals', true), 'The scheme is for artisans in the 18 listed trades.'), ageBetween(18)] });

add({ code: 'PM_SVANIDHI', name: "PM Street Vendor's AtmaNirbhar Nidhi", short: 'PM SVANidhi', j: 'IN', authority: 'Ministry of Housing and Urban Affairs', category: 'CREDIT',
  groups: ['street_vendor'], stage: 'EXISTING', sort: 6,
  summary: 'Small working-capital loans in stages for urban street vendors, with interest subsidy and digital-payment cashback.',
  benefits: 'Collateral-free working-capital loans given in successive stages for vendors who repay on time, with an interest subsidy and cashback on digital transactions.',
  elig: 'Street vendors in urban areas with a vending certificate or identity card from the urban local body, or recommended by it.',
  how: 'Apply on the PM SVANidhi portal or through a Common Service Centre / lending institution.',
  app: 'https://pmsvanidhi.mohua.gov.in/', src: 'https://pmsvanidhi.mohua.gov.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [pref('Urban location', L('area_type', 'equals', 'urban'))] });

add({ code: 'PMFME', name: 'PM Formalisation of Micro Food Processing Enterprises', short: 'PMFME', j: 'IN', authority: 'Ministry of Food Processing Industries', category: 'SUBSIDY',
  groups: ['food_processing', 'existing_msme', 'new_enterprise'], sectors: ['food'], stage: 'ANY', sort: 7,
  summary: 'Credit-linked capital subsidy for setting up or upgrading micro food processing units.',
  benefits: '35% credit-linked capital subsidy on the eligible project cost, up to ₹10 lakh per unit, plus support for training, branding and marketing.',
  max: 'Up to ₹10 lakh subsidy per unit',
  elig: 'Micro food processing units (individuals, firms, FPOs, SHGs, cooperatives) setting up or upgrading their unit.',
  how: 'Apply online on the PMFME portal; district resource persons help with the project report and bank loan.',
  app: 'https://pmfme.mofpi.gov.in/', src: 'https://pmfme.mofpi.gov.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [req('Food processing activity', { any: [L('sector', 'equals', 'food'), L('activities', 'contains_any', ['food_manufacturing', 'food_storage', 'catering', 'dairy_poultry'])] }, 'PMFME is for food processing units.'), msme(['micro'])] });

add({ code: 'MSME_ZED', name: 'MSME Sustainable (ZED) Certification Scheme', short: 'ZED', j: 'IN', authority: 'Ministry of MSME', category: 'CERTIFICATION_SUPPORT',
  groups: ['existing_msme', 'women', 'sc_st'], stage: 'EXISTING', sort: 8,
  summary: 'Subsidised Zero Defect Zero Effect certification (Bronze, Silver, Gold) for Udyam-registered MSMEs.',
  benefits: 'The certification cost is subsidised: 80% for micro, 60% for small and 50% for medium enterprises, with an extra 10% for women and SC/ST-owned units and units in the North East and some other areas. Certified units can access further incentives.',
  elig: 'MSMEs with Udyam registration.',
  how: 'Register and take the ZED pledge on the ZED portal, then apply for the certification level.',
  app: 'https://zed.msme.gov.in/', src: 'https://zed.msme.gov.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [udyam, msme(['micro', 'small', 'medium']), pref('Women or SC/ST-owned units get an extra 10%', { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st'])] })] });

add({ code: 'MSME_LEAN', name: 'MSME Competitive (LEAN) Scheme', short: 'LEAN', j: 'IN', authority: 'Ministry of MSME', category: 'CERTIFICATION_SUPPORT',
  groups: ['existing_msme'], stage: 'EXISTING', sort: 9,
  summary: 'Handholding by lean consultants to cut waste and improve productivity, with most of the cost met by the government.',
  benefits: 'Lean consultants work with the unit through Basic, Intermediate and Advanced levels; the government meets most of the implementation cost, as set out on the portal.',
  elig: 'MSMEs with Udyam registration.',
  how: 'Register and take the LEAN pledge on the LEAN portal.',
  app: 'https://lean.msme.gov.in/', src: 'https://lean.msme.gov.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [udyam, msme(['micro', 'small', 'medium'])] });

add({ code: 'SISFS', name: 'Startup India Seed Fund Scheme', short: 'Seed Fund', j: 'IN', authority: 'DPIIT, Ministry of Commerce and Industry', category: 'GRANT',
  groups: ['startup'], stage: 'NEW', sort: 10,
  summary: 'Early-stage funding for DPIIT-recognised startups through selected incubators.',
  benefits: 'Up to ₹20 lakh as a grant for proof of concept, prototype or trials, and up to ₹50 lakh through convertible debentures or debt for market entry and scale-up, given through selected incubators.',
  max: 'Up to ₹20 lakh grant + ₹50 lakh debt',
  elig: 'DPIIT-recognised startups incorporated not more than 2 years before applying, with a business idea using technology, and not having received more than the set limit of government support.',
  how: 'Apply on the Seed Fund portal, choosing up to three incubators.',
  app: 'https://seedfund.startupindia.gov.in/', src: 'https://seedfund.startupindia.gov.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [startup, req('Business started within the last 2 years', L('business_age_years', 'lte', 2), 'The Seed Fund is for startups incorporated up to 2 years before applying.')] });

add({ code: 'CGSS', name: 'Credit Guarantee Scheme for Startups', short: 'CGSS', j: 'IN', authority: 'National Credit Guarantee Trustee Company (DPIIT)', category: 'GUARANTEE',
  groups: ['startup'], stage: 'ANY', sort: 11,
  summary: 'Guarantee cover on loans given by banks and other lenders to DPIIT-recognised startups.',
  benefits: 'The lender gets a guarantee on loans to eligible startups, which makes collateral-free lending easier.',
  elig: 'DPIIT-recognised startups borrowing from a member institution.',
  how: 'Ask your lender for a loan covered under CGSS; the lender registers it with NCGTC.',
  src: 'https://www.ncgtc.in/', checked: true, open: 'ALWAYS_OPEN', criteria: [startup] });

add({ code: 'NSSH', name: 'National SC-ST Hub', short: 'SC-ST Hub', j: 'IN', authority: 'Ministry of MSME (implemented by NSIC)', category: 'MARKET_SUPPORT',
  groups: ['sc_st'], stage: 'ANY', sort: 12,
  summary: 'Handholding, capacity building and procurement support for SC/ST-owned micro and small enterprises.',
  benefits: 'Help with public procurement, capacity building, mentoring, and support towards costs such as testing, certification and finance, under the sub-schemes listed on the portal.',
  elig: 'Micro and small enterprises owned by SC/ST entrepreneurs, and SC/ST individuals planning one.',
  how: 'Register on the SC-ST Hub portal or contact the nearest NSSH office.',
  app: 'https://scsthub.in/', src: 'https://scsthub.in/', checked: true, open: 'ALWAYS_OPEN', criteria: [scst] });

add({ code: 'MSME_INNOVATIVE', name: 'MSME Innovative (Incubation, Design, IPR)', short: 'MSME Innovative', j: 'IN', authority: 'Ministry of MSME', category: 'GRANT',
  groups: ['startup', 'existing_msme'], stage: 'ANY', sort: 13,
  summary: 'Support for new ideas through incubation, design projects and intellectual property registration.',
  benefits: 'Grants for ideas developed through approved host institutes (incubation), support for design expertise projects, and reimbursement of costs of registering patents, trademarks and other IP.',
  elig: 'MSMEs and innovators; Udyam registration is needed for most components.',
  how: 'Apply on the MSME Innovative portal under the relevant component.',
  app: 'https://innovative.msme.gov.in/', src: 'https://innovative.msme.gov.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [pref('Udyam registered (needed for most components)', L('udyam_registered', 'equals', true))] });

add({ code: 'SFURTI', name: 'Scheme of Fund for Regeneration of Traditional Industries', short: 'SFURTI', j: 'IN', authority: 'Ministry of MSME', category: 'GRANT',
  groups: ['artisan', 'rural'], stage: 'ANY', sort: 14,
  summary: 'Develops clusters of traditional artisans with common facilities, design and training.',
  benefits: 'Funds common facility centres, raw-material banks, design development, training and marketing for clusters of traditional industries, through implementing agencies.',
  elig: 'Groups of traditional artisans and village industries organised as clusters through an eligible implementing agency (NGO, institution, cooperative and similar).',
  how: 'Proposals are sent by an implementing agency through the SFURTI portal; individual artisans join through their cluster.',
  app: 'https://sfurti.msme.gov.in/', src: 'https://sfurti.msme.gov.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [req('Traditional artisan or village industry', L('traditional_artisan', 'equals', true), 'SFURTI is for clusters of traditional artisans.')] });

add({ code: 'MSE_CDP', name: 'Micro and Small Enterprises Cluster Development Programme', short: 'MSE-CDP', j: 'IN', authority: 'Ministry of MSME', category: 'GRANT',
  groups: ['existing_msme'], stage: 'EXISTING', sort: 15,
  summary: 'Grants for common facility centres and infrastructure in clusters of micro and small enterprises.',
  benefits: 'Central grant towards common facility centres and infrastructure upgrades for MSE clusters, through proposals sent by the state government.',
  elig: 'Clusters of micro and small enterprises, usually through a special purpose vehicle, with the state government sending the proposal.',
  how: 'Contact the state industries department or District Industries Centre about cluster proposals.',
  src: 'https://cluster.dcmsme.gov.in/', checked: true, open: 'ALWAYS_OPEN', criteria: [msme(['micro', 'small'])] });

add({ code: 'NSIC_RMA', name: 'NSIC Raw Material Assistance', short: 'NSIC RMA', j: 'IN', authority: 'National Small Industries Corporation', category: 'CREDIT',
  groups: ['existing_msme'], stage: 'EXISTING', sort: 16,
  summary: 'Finance through NSIC for buying raw material.',
  benefits: 'NSIC helps fund the purchase of raw material, indigenous or imported, so the unit can buy in bulk.',
  elig: 'Micro and small enterprises with Udyam registration.',
  how: 'Apply through the NSIC branch or portal.',
  src: 'https://nsic.co.in/', checked: true, open: 'ALWAYS_OPEN', criteria: [udyam, msme(['micro', 'small'])] });

add({ code: 'PUBLIC_PROCUREMENT_MSE', name: 'Public Procurement Policy for MSEs (sell on GeM)', short: 'Public procurement', j: 'IN', authority: 'Ministry of MSME; GeM', category: 'MARKET_SUPPORT',
  groups: ['existing_msme', 'women', 'sc_st'], stage: 'EXISTING', sort: 17,
  summary: 'Central ministries and public sector units aim to buy a share of their goods and services from micro and small enterprises.',
  benefits: 'An annual procurement goal of at least 25% from MSEs, with sub-targets for SC/ST-owned and women-owned MSEs. Registered MSEs can sell through the Government e-Marketplace (GeM) and may get relief such as exemption from earnest money deposit.',
  elig: 'Micro and small enterprises with Udyam registration.',
  how: 'Register as a seller on GeM with your Udyam details.',
  app: 'https://gem.gov.in/', src: 'https://gem.gov.in/', checked: true, open: 'ALWAYS_OPEN', criteria: [udyam, msme(['micro', 'small'])] });

add({ code: 'MSME_IC', name: 'International Cooperation Scheme', short: 'IC Scheme', j: 'IN', authority: 'Ministry of MSME', category: 'MARKET_SUPPORT',
  groups: ['exporters', 'existing_msme'], stage: 'EXISTING', sort: 18,
  summary: 'Reimburses part of the cost for MSMEs to take part in international fairs and buyer-seller meets.',
  benefits: 'Reimbursement of part of the costs of taking part in international exhibitions, trade fairs and buyer-seller meets, and related export activities.',
  elig: 'MSMEs with Udyam registration.',
  how: 'Apply on the IC scheme portal.',
  app: 'https://ic.msme.gov.in/', src: 'https://ic.msme.gov.in/', checked: true, open: 'ALWAYS_OPEN',
  criteria: [udyam, pref('Already exporting or planning to', { any: [L('exports', 'equals', true), L('funding_purpose', 'contains', 'export')] })] });

add({ code: 'ASPIRE', name: 'ASPIRE (Livelihood Business Incubators)', short: 'ASPIRE', j: 'IN', authority: 'Ministry of MSME', category: 'SKILL_SUPPORT',
  groups: ['rural', 'new_enterprise'], stage: 'NEW', sort: 19,
  summary: 'Livelihood business incubators that train and support rural and agro-based entrepreneurs.',
  benefits: 'Incubation, training and support for setting up rural and agro-based enterprises through livelihood business incubators.',
  elig: 'Rural and agro-based entrepreneurs, through approved incubators.',
  how: 'Contact an ASPIRE livelihood business incubator listed on the portal.',
  src: 'https://aspire.msme.gov.in/', checked: true, open: 'UNKNOWN',
  note: `Portal opened on ${CHECKED} but showed no page title; confirm the scheme is still running before applying.`,
  criteria: [rural] });

// ---------- states and UTs ----------
const st = (j, s) => add({ j, level: UTS.has(j) ? 'UT' : 'STATE', ...s, criteria: [inState(j), ...(s.criteria ?? [])] });

st('AP', { code: 'AP_INDUSTRIAL_INCENTIVES', name: 'Andhra Pradesh industrial incentives for MSMEs', authority: 'Department of Industries, Government of Andhra Pradesh', category: 'INCENTIVE_PACKAGE',
  groups: ['existing_msme', 'women', 'sc_st'], stage: 'ANY',
  summary: 'Incentives under the state industrial policy, claimed online after the unit starts.',
  benefits: 'Under the state industrial development policy: investment subsidy, power cost reimbursement, interest subsidy (Pavala Vaddi), stamp duty reimbursement, seed capital and skill training reimbursement, with extra support for SC/ST and women entrepreneurs.',
  elig: 'MSMEs set up in Andhra Pradesh during the policy period, meeting the conditions for each incentive.',
  how: 'Claim through the industrial incentives portal; the department aims to sanction within a set time. AP MSME ONE also offers MSME services.',
  app: 'https://www.apindustries.gov.in/Incentives/', src: 'https://www.apindustries.gov.in/Incentives/', checked: true, open: 'OPEN',
  note: `${NOTE_OK} The incentive terms we found belong to an earlier policy; check which policy applies to your unit.`, criteria: [udyam] });

st('AR', { code: 'AR_DDUSY', name: 'Deen Dayal Upadhyaya Swavalamban Yojana', authority: 'Department of Planning, Investment and Finance, Government of Arunachal Pradesh', category: 'SUBSIDY',
  groups: ['youth', 'new_enterprise', 'women'], stage: 'NEW',
  summary: 'Back-ended capital subsidy on bank loans for greenfield enterprises by local youth.',
  benefits: 'Back-ended capital subsidy on bank loans of ₹10 lakh to ₹1 crore for greenfield projects in areas such as agri and horticulture value addition, eco-tourism and homestays, weaving and small manufacturing; extra interest subvention for women entrepreneurs.',
  max: 'Loans of ₹10 lakh to ₹1 crore', elig: 'Unemployed youth of Arunachal Pradesh starting a greenfield enterprise, bringing about 10% margin.',
  how: 'Apply through the bank with the department; see the scheme page for the current process.',
  src: 'https://arunachalplan.gov.in/deen-dayal-upadhay-sawalamban-yojana/', checked: true, open: 'UNKNOWN',
  note: `${NOTE_OK} District pages give different subsidy percentages; confirm the current rate.`,
  criteria: [newUnit, req('Project between ₹10 lakh and ₹1 crore', { all: [L('project_cost_lakh', 'gte', 10), L('project_cost_lakh', 'lte', 100)] }, 'The scheme covers bank loans of ₹10 lakh to ₹1 crore.'), pref('Women get extra interest subvention', L('women_led', 'equals', true))] });

st('AS', { code: 'AS_CMAAA', name: 'Chief Minister\'s Atmanirbhar Asom Abhijan 2.0', short: 'CMAAA 2.0', authority: 'Government of Assam', category: 'GRANT',
  groups: ['youth', 'new_enterprise'], stage: 'NEW',
  summary: 'Part grant, part loan support for young people of Assam to start a business.',
  benefits: 'General applicants get ₹2 lakh (₹1 lakh grant and ₹1 lakh soft loan); professional degree holders get ₹5 lakh (₹2.5 lakh each). Paid in tranches.',
  max: '₹2 lakh, or ₹5 lakh for professional degree holders', elig: 'Permanent residents of Assam within the phase age band (28 to 45 as on 1 April 2024 for the phase we checked), registered with the employment exchange.',
  how: 'Apply online on the CMAAA portal when a phase is open.', app: 'https://cmaaa.assam.gov.in/', src: 'https://cmaaa.assam.gov.in/', checked: true, open: 'WINDOW',
  note: `${NOTE_OK} Eligibility changes by phase.`, criteria: [ageBetween(28, 45)] });

st('BR', { code: 'BR_MUY', name: 'Mukhyamantri Udyami Yojana', authority: 'Department of Industries, Government of Bihar', category: 'SUBSIDY',
  groups: ['youth', 'new_enterprise', 'women', 'sc_st'], stage: 'NEW',
  summary: 'Up to ₹10 lakh per new unit: half as subsidy, half as an interest-free loan.',
  benefits: 'Up to ₹10 lakh per unit, of which 50% (up to ₹5 lakh) is subsidy and 50% an interest-free loan, for categories announced each year.',
  max: 'Up to ₹10 lakh', elig: 'Residents of Bihar aged 18 to 50 with 10+2, ITI, polytechnic or equivalent; proprietorship or partnership.',
  how: 'Apply online on the Udyami portal when the yearly window opens.', open: 'WINDOW', period: 'The FY 2025-26 window (Feb-Mar 2026) has closed; watch for the next one.',
  note: noteNoLink('udyami.bihar.gov.in, security certificate expired'),
  criteria: [ageBetween(18, 50), minEducation(12, 'Class 12, ITI or polytechnic'), newUnit, req('Proprietorship or partnership', L('legal_structure', 'in', ['proprietorship', 'partnership']), 'The scheme is for proprietorships and partnerships.')] });

st('CG', { code: 'CG_IDP_2024', name: 'Chhattisgarh Industrial Development Policy 2024-30 (MSME incentives)', authority: 'Department of Commerce and Industries, Government of Chhattisgarh', category: 'INCENTIVE_PACKAGE',
  groups: ['existing_msme', 'women', 'sc_st', 'ex_serviceman', 'startup'], stage: 'ANY',
  summary: 'State policy incentives for MSMEs and startups for 2024-2030.',
  benefits: 'Capital investment incentives for manufacturing MSMEs (up to a share of fixed capital investment by category), net SGST reimbursement, interest subsidy, an extra 10% for SC/ST, women and ex-servicemen, and rent support for startups.',
  elig: 'MSMEs and startups setting up or expanding in Chhattisgarh during the policy period.', how: 'Apply through the state industries department after starting production.',
  open: 'OPEN', period: 'Policy period 2024-2030', valid_until: '2030-10-31', note: noteNoLink('industries.cg.gov.in, timed out'), criteria: [priorityGroups] });

st('GA', { code: 'GA_CMRY', name: "Chief Minister's Rojgar Yojana", short: 'CMRY', authority: 'Economic Development Corporation of Goa', category: 'INTEREST_SUBVENTION',
  groups: ['youth', 'new_enterprise'], stage: 'NEW',
  summary: 'Loans through EDC Goa with a large interest rebate for unemployed residents starting a business.',
  benefits: 'Loans from EDC at 8% with a 75% interest rebate; project up to ₹25 lakh for professionals and ₹20 lakh for others.',
  max: 'Project up to ₹25 lakh', elig: 'Residents of Goa for 15 years, aged 18 to 50 (5 years relaxation for widows, PwD, SC/ST and OBC).',
  how: 'Apply to EDC Goa.', app: 'https://edc-goa.com/chief-ministers-rojgar-yojana/', src: 'https://edc-goa.com/chief-ministers-rojgar-yojana/', checked: true,
  open: 'UNKNOWN', period: 'The scheme period we found ran from March 2023 to 31 March 2026; an extension is not confirmed.',
  criteria: [ageRelaxed(18, 50, 55, 'widows, PwD, SC/ST and OBC', priorityCond), projectUpTo(25)] });

st('GJ', { code: 'GJ_AATMANIRBHAR_MSME', name: 'Aatmanirbhar Gujarat Scheme for Assistance to MSMEs', authority: 'Industries Commissionerate, Government of Gujarat', category: 'INCENTIVE_PACKAGE',
  groups: ['existing_msme', 'new_enterprise'], stage: 'ANY',
  summary: 'Capital and interest subsidies for MSMEs in Gujarat (2022-2027).',
  benefits: 'Capital investment subsidy for manufacturing MSMEs, interest subsidy with rates by taluka category, and reimbursement of the CGTMSE guarantee fee.',
  elig: 'MSMEs in Gujarat; the capital subsidy is for manufacturing units. Apply within one year of first loan disbursement or start of production.',
  how: 'Apply online on the state MSME portal.', open: 'OPEN', period: 'Valid until 4 October 2027', valid_until: '2027-10-04',
  note: noteNoLink('ic.gujarat.gov.in, timed out'), criteria: [udyam, pref('Manufacturing units can claim the capital subsidy', L('business_type', 'equals', 'manufacturing'))] });

st('HR', { code: 'HR_HEEP_MSME', name: 'Haryana Enterprises and Employment Policy 2020: MSME incentives', authority: 'Department of Industries and Commerce, Government of Haryana', category: 'INCENTIVE_PACKAGE',
  groups: ['existing_msme', 'women', 'sc_st', 'rural'], stage: 'ANY',
  summary: 'Interest and capital subsidies for MSMEs by block category.',
  benefits: 'Interest subsidy (for example 7% up to ₹20 lakh a year for 5 years in B-category blocks) and a capital subsidy for rural micro units of 15% up to ₹20 lakh (₹25 lakh for women and SC entrepreneurs).',
  elig: 'MSMEs in Haryana meeting the block-category conditions.', how: 'Apply on the department portal within three months of the end of the financial year.',
  src: 'https://haryanaindustries.gov.in/', checked: true, open: 'UNKNOWN', period: 'Some windows have closed (rural micro capital subsidy until 31 December 2025).',
  criteria: [udyam] });

st('HP', { code: 'HP_MMSY', name: 'Mukhya Mantri Swavalamban Yojana', authority: 'Department of Industries, Government of Himachal Pradesh', category: 'SUBSIDY',
  groups: ['youth', 'women', 'sc_st', 'pwd', 'new_enterprise'], stage: 'NEW',
  summary: 'Investment subsidy and interest subsidy for Himachali youth setting up an enterprise.',
  benefits: 'Investment subsidy of 25% (30% for SC/ST, 35% for women and Divyang) on plant and machinery up to ₹60 lakh, project up to ₹1 crore, plus 5% interest subsidy for 3 years.',
  max: 'Project up to ₹1 crore', elig: 'Bonafide Himachali aged 18 to 45 (5 years relaxation for women).',
  how: 'Apply online on the MMSY portal.', app: 'https://mmsy.hp.gov.in/', src: 'https://mmsy.hp.gov.in/', checked: true, open: 'OPEN',
  note: `${NOTE_OK} The figures we found date from 2019-2022.`, criteria: [ageRelaxed(18, 45, 50, 'women', L('women_led', 'equals', true)), projectUpTo(100), priorityGroups] });

st('JH', { code: 'JH_CMRSY', name: 'Mukhyamantri Rojgar Srijan Yojana', authority: 'Government of Jharkhand (welfare department)', category: 'SUBSIDY',
  groups: ['youth', 'sc_st', 'minority'], stage: 'NEW',
  summary: 'Loans with a grant component for self-employment.',
  benefits: 'Loans up to ₹25 lakh including a grant component.', max: 'Up to ₹25 lakh',
  elig: 'Residents of Jharkhand in the target groups announced by the state.', how: 'Apply through the district welfare office.', open: 'UNKNOWN',
  note: `Only district notices were found; no official scheme portal could be confirmed on ${CHECKED}. Ask the district welfare office before relying on this.` });

st('KA', { code: 'KA_CMEGP', name: 'Chief Minister\'s Employment Generation Programme (Karnataka)', short: 'CMEGP Karnataka', authority: 'Department of Industries and Commerce, Government of Karnataka', category: 'SUBSIDY',
  groups: ['rural', 'new_enterprise'], stage: 'NEW',
  summary: 'Subsidy on bank loans for new rural enterprises.', benefits: 'Margin-money subsidy on bank loans for new micro enterprises, mainly in rural areas, with a 3-year lock-in.',
  elig: 'New units, one per family, through KVIB / DIC with public sector or regional rural banks.', how: 'Apply through the CMEGP Karnataka portal or the District Industries Centre.',
  open: 'UNKNOWN', note: noteNoLink('cmegp.kar.nic.in, timed out'), criteria: [newUnit, rural] });

st('KA', { code: 'KA_UDYOGINI', name: 'Udyogini', authority: "Karnataka State Women's Development Corporation", category: 'SUBSIDY',
  groups: ['women'], stage: 'NEW',
  summary: 'Bank loans with subsidy for women from low-income families starting a small business.', benefits: 'Loan with a subsidy component for small businesses run by women.',
  elig: 'Women aged 18 to 55 with family income below ₹1.5 lakh a year.', how: 'Apply offline through the District Industries Centre / KSWDC office.',
  src: 'https://kswdc.karnataka.gov.in/21/udyogini/en', checked: true, open: 'UNKNOWN',
  criteria: [women, ageBetween(18, 55), incomeUpTo(1.5)] });

st('KL', { code: 'KL_ESS', name: 'Entrepreneur Support Scheme', short: 'ESS', authority: 'Directorate of Industries and Commerce, Government of Kerala', category: 'SUBSIDY',
  groups: ['youth', 'women', 'sc_st', 'existing_msme'], stage: 'ANY', sectors: [],
  summary: 'Investment subsidy on fixed capital for manufacturing MSMEs in Kerala.',
  benefits: '15% of fixed capital investment up to ₹30 lakh for general applicants; 25% up to ₹40 lakh for youth (18-45), women, SC/ST and non-resident Keralites; an extra 10% for priority sectors and backward areas, total cap ₹40 lakh.',
  max: 'Up to ₹40 lakh', elig: 'Manufacturing MSMEs in Kerala with Udyam registration, applying within one year of starting production.',
  how: 'Apply online through the department.', src: 'https://industry.kerala.gov.in/index.php/schemes-mainmenu/entrepreneur-support-scheme-schemes', checked: true, open: 'OPEN',
  criteria: [manufacturing, udyam, pref('Youth (18-45), women or SC/ST get 25%', { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st']), { all: [L('founder_age', 'gte', 18), L('founder_age', 'lte', 45)] }] })] });

st('MP', { code: 'MP_MUKY', name: 'Mukhyamantri Udyam Kranti Yojana', authority: 'Department of MSME, Government of Madhya Pradesh', category: 'INTEREST_SUBVENTION',
  groups: ['youth', 'new_enterprise'], stage: 'NEW',
  summary: 'Bank loans with government support for young residents starting manufacturing, service or trading units.', benefits: 'Bank loan for a new enterprise with interest and guarantee support from the state, through the District Trade and Industries Centre.',
  elig: 'Residents of Madhya Pradesh aged 18 to 45, Class 8 pass, family income up to ₹12 lakh a year, not a loan defaulter.',
  how: 'Apply online on the SAMAST portal.', app: 'https://samast.mponline.gov.in/', src: 'https://cmhelpline.mp.gov.in/KnowYourEntitleDetail.aspx?status=BySchemeFor&pointvalue=5&Schemeid=915', checked: true, open: 'OPEN',
  criteria: [ageBetween(18, 45), minEducation(8, 'Class 8'), incomeUpTo(12), newUnit],
  docs: [D('Project report'), D('Domicile (resident) certificate'), D('Aadhaar card'), D('PAN card'), D('Class 8 marksheet'), C('Caste certificate'), D('Quotation for machinery or items'), D('Photograph')] });

st('MH', { code: 'MH_CMEGP', name: "Chief Minister's Employment Generation Programme (Maharashtra)", short: 'CMEGP Maharashtra', authority: 'Directorate of Industries, Government of Maharashtra', category: 'SUBSIDY',
  groups: ['youth', 'women', 'sc_st', 'new_enterprise', 'rural'], stage: 'NEW',
  summary: 'Margin-money subsidy on bank loans for new manufacturing and service units in Maharashtra.',
  benefits: 'Subsidy of 15% (urban) or 25% (rural) of project cost for general applicants and 25% / 35% for special categories; project up to ₹50 lakh (manufacturing) or ₹20 lakh (services).',
  max: 'Project up to ₹50 lakh', elig: 'Residents aged 18 to 45 (5 years relaxation for women, SC/ST and special categories), one per family, new units only, not having taken PMEGP; Class 7 or 10 pass depending on project size; EDP training.',
  how: 'Apply online on the CMEGP portal.', app: 'https://maha-cmegp.gov.in/onlineapplication', src: 'https://msme.maharashtra.gov.in/scheme/chief-minister-employment-generation-programme-cmegp/', checked: true, open: 'OPEN',
  criteria: [ageRelaxed(18, 45, 50, 'women, SC/ST and special categories', { any: [priorityCond, L('ex_serviceman', 'equals', true)] }), newUnit, noPriorSubsidy, req('Project cost within the limit', { any: [{ all: [L('business_type', 'equals', 'manufacturing'), L('project_cost_lakh', 'lte', 50)] }, { all: [L('business_type', 'in', ['services', 'trading']), L('project_cost_lakh', 'lte', 20)] }] }, 'Limits are ₹50 lakh (manufacturing) and ₹20 lakh (services).'), priorityGroups, rural] });

st('MN', { code: 'MN_STARTUP_MANIPUR', name: 'StartUp Manipur', authority: 'Government of Manipur', category: 'GRANT',
  groups: ['startup', 'youth', 'women', 'sc_st'], stage: 'NEW',
  summary: 'Support for first ventures of Manipur youth, with a Stand-Up Manipur track for priority groups.', benefits: 'Idea-stage support (around ₹3 lakh) and project support up to ₹10 lakh under the CM entrepreneurship track; a separate track for SC/ST, OBC, women, minorities and PwD.',
  elig: 'Residents of Manipur starting their first venture.', how: 'Apply when the state opens a call.', open: 'UNKNOWN',
  note: noteNoLink('cmdashboard.mn.gov.in, security certificate expired') + ' Current status is unclear.' });

st('ML', { code: 'ML_PRIME', name: 'PRIME Meghalaya (Promotion and Incubation of Market-driven Enterprises)', short: 'PRIME', authority: 'Government of Meghalaya', category: 'GRANT',
  groups: ['startup', 'youth', 'women'], stage: 'ANY',
  summary: 'Grants, innovation loans and interest-subsidised bank loans for Meghalaya entrepreneurs.', benefits: 'Kickstart grant up to ₹5 lakh, scale-up innovation loans up to ₹25 lakh and interest-subsidised bank loans, with a 20% share earmarked for women.',
  elig: 'Entrepreneurs in Meghalaya with a PRIME ID.', how: 'Get a PRIME ID, then apply on the MyMeg portal.', app: 'https://mymeg.meghalaya.gov.in/scheme/5/', src: 'https://mymeg.meghalaya.gov.in/scheme/5/', checked: true, open: 'OPEN' });

st('MZ', { code: 'MZ_STATE_INCENTIVE', name: 'Mizoram State Incentive Subsidy for MSMEs', authority: 'Commerce and Industries Department, Government of Mizoram', category: 'SUBSIDY',
  groups: ['existing_msme'], stage: 'EXISTING',
  summary: 'State incentives for MSMEs registered with the state MSME platform.', benefits: 'Matching (50:50) support for MSMEs ratified on the state platform (MEMiz), plus top-up support for ZED certification.',
  elig: 'MSMEs in Mizoram ratified on MEMiz.', how: 'Register on MEMiz and apply through the department.', src: 'https://industries.mizoram.gov.in/page/state-government-incentives', checked: true, open: 'OPEN', criteria: [udyam] });

st('NL', { code: 'NL_CMMFI', name: "Chief Minister's Micro Finance Initiative 2.0", short: 'CMMFI 2.0', authority: 'Government of Nagaland', category: 'SUBSIDY',
  groups: ['youth', 'new_enterprise'], stage: 'ANY',
  summary: 'Back-ended subsidy on collateral-free bank loans for Nagaland entrepreneurs.', benefits: '30% back-ended subsidy; the beneficiary brings 10% and the bank lends 60%; collateral-free up to ₹10 lakh with the state paying the CGTMSE fee.',
  elig: 'Residents of Nagaland who are not bank defaulters or government employees.', how: 'Apply on the Nagaland credit portal.', app: 'https://credit.nagaland.gov.in/cmmfi', src: 'https://credit.nagaland.gov.in/cmmfi', checked: true, open: 'OPEN' });

st('OD', { code: 'OD_MSME_POLICY_2022', name: 'Odisha MSME Development Policy 2022: capital investment subsidy', authority: 'MSME Department, Government of Odisha', category: 'SUBSIDY',
  groups: ['existing_msme', 'women', 'sc_st', 'pwd'], stage: 'ANY',
  summary: 'Capital investment subsidy on plant and machinery for MSMEs in Odisha.',
  benefits: '25% capital investment subsidy on plant and machinery up to ₹2 crore; 30% up to ₹2.5 crore for SC/ST, PwD, women and technically qualified entrepreneurs.',
  max: 'Up to ₹2.5 crore', elig: 'MSMEs set up in Odisha under the policy, meeting its operational guidelines.', how: 'Apply as set out in the policy operational guidelines through the MSME department.',
  src: 'https://msme.odisha.gov.in/', guide: 'https://msme.odisha.gov.in/sites/default/files/2024-01/Odisha%20MSME%20Development%20Policy-2022_3.pdf', checked: true, open: 'OPEN',
  criteria: [udyam, priorityGroups] });

st('PB', { code: 'PB_IBDP_2022', name: 'Punjab Industrial and Business Development Policy 2022', authority: 'Invest Punjab / Department of Industries and Commerce, Government of Punjab', category: 'INCENTIVE_PACKAGE',
  groups: ['existing_msme', 'new_enterprise'], stage: 'ANY',
  summary: 'State incentives for new and expanding units, applied for through Invest Punjab.', benefits: 'Net SGST reimbursement, capital subsidy and other incentives, with rates by unit size and location.',
  elig: 'Units in Punjab investing during the policy period (17 October 2022 to 16 October 2027).', how: 'Apply on the Invest Punjab Business First portal.', src: 'https://investpunjab.gov.in/', checked: true,
  open: 'OPEN', period: 'Policy period 17 Oct 2022 - 16 Oct 2027', valid_until: '2027-10-16' });

st('RJ', { code: 'RJ_VYUPY', name: 'Vishwakarma Yuva Udyami Protsahan Yojana', authority: 'Department of Industries and Commerce, Government of Rajasthan', category: 'INTEREST_SUBVENTION',
  groups: ['youth', 'new_enterprise'], stage: 'NEW',
  summary: 'Loans with state support for young entrepreneurs in Rajasthan.', benefits: 'Bank loans up to ₹2 crore with state interest support; working capital up to 30% of the project.',
  max: 'Loan up to ₹2 crore', elig: 'Residents of Rajasthan aged 18 to 45.', how: 'Apply online through SSO Rajasthan.', app: 'https://ssoapps.rajasthan.gov.in/vkyupy/Form.aspx', checked: true, open: 'OPEN',
  note: `${NOTE_OK} The rate of interest support was not confirmed.`, criteria: [ageBetween(18, 45), projectUpTo(200)] });

st('RJ', { code: 'RJ_MLUPY', name: 'Mukhyamantri Laghu Udyog Protsahan Yojana', authority: 'Department of Industries and Commerce, Government of Rajasthan', category: 'INTEREST_SUBVENTION',
  groups: ['existing_msme', 'new_enterprise'], stage: 'ANY',
  summary: 'Interest subsidy on bank loans for small enterprises in Rajasthan.', benefits: 'Interest subsidy of 8%, 6% or 5% depending on the loan size.',
  elig: 'Enterprises in Rajasthan taking a bank loan under the scheme.', how: 'Apply online through SSO Rajasthan.', app: 'https://ssoapps.rajasthan.gov.in/mlupy/Form.aspx', checked: true, open: 'OPEN' });

st('RJ', { code: 'RJ_NARI_SHAKTI', name: 'Mukhyamantri Nari Shakti Udyam Protsahan Yojana', authority: 'Department of Industries and Commerce, Government of Rajasthan', category: 'SUBSIDY',
  groups: ['women', 'sc_st', 'pwd'], stage: 'ANY',
  summary: 'Loan with a 25-30% grant for women entrepreneurs and women\'s groups in Rajasthan.',
  benefits: 'Grant of 25% of the sanctioned loan (30% for widows, deserted or violence-affected women, PwD and SC/ST); loans up to ₹50 lakh for individuals and SHGs and ₹1 crore for clusters or federations. The grant is kept as a deposit for 3 years and then adjusted against the loan.',
  max: 'Loan up to ₹50 lakh (₹1 crore for clusters)', elig: 'Women aged 18 or over (no upper age limit) and registered women\'s SHGs; own share 5% for projects up to ₹10 lakh, 10% above.',
  how: 'Apply online through SSO Rajasthan.', app: 'https://ssoapps.rajasthan.gov.in/imsupy/Form.aspx', src: 'https://ssoapps.rajasthan.gov.in/imsupy/Introduction.aspx', checked: true, open: 'OPEN',
  criteria: [women, ageBetween(18), projectUpTo(50), pref('SC/ST or PwD get 30%', { any: [L('social_category', 'in', ['sc', 'st']), L('pwd_owner', 'equals', true)] })] });

st('SK', { code: 'SK_SYSS', name: 'Skilled Youth Startup Scheme', authority: 'Commerce and Industries Department, Government of Sikkim', category: 'SUBSIDY',
  groups: ['youth', 'new_enterprise'], stage: 'NEW',
  summary: 'Back-ended subsidy on bank loans for skilled young people of Sikkim starting a business.', benefits: 'Back-ended subsidy of 50% for BPL applicants and 35% for others.',
  elig: 'Family income up to ₹8 lakh a year; trade licence; not having received subsidy under CMSS or PMEGP earlier.', how: 'Apply through the Commerce and Industries Department.', open: 'UNKNOWN',
  note: noteNoLink('industries.sikkim.gov.in, certificate could not be verified'), criteria: [incomeUpTo(8), noPriorSubsidy, newUnit] });

const TN_NOTE = `The scheme pages on msmetamilnadu.tn.gov.in could not be found during our check on ${CHECKED}; the stored link is the state MSME online application portal, which opened. ${NOTE_OK.split('. ').slice(1).join('. ')}`;
st('TN', { code: 'TN_NEEDS', name: 'New Entrepreneur-cum-Enterprise Development Scheme', short: 'NEEDS', authority: 'Department of MSME, Government of Tamil Nadu', category: 'SUBSIDY',
  groups: ['first_generation', 'youth', 'new_enterprise'], stage: 'NEW',
  summary: 'Capital subsidy and interest subvention for first-generation entrepreneurs in Tamil Nadu.', benefits: '25% capital subsidy up to ₹75 lakh and 3% interest subvention; projects from ₹10 lakh to ₹5 crore.',
  max: 'Subsidy up to ₹75 lakh', elig: 'First-generation entrepreneurs in Tamil Nadu with a project between ₹10 lakh and ₹5 crore.', how: 'Apply on the MSME online portal.', app: 'https://msmeonline.tn.gov.in/', checked: true, open: 'OPEN', note: TN_NOTE,
  criteria: [firstGen, req('Project between ₹10 lakh and ₹5 crore', { all: [L('project_cost_lakh', 'gte', 10), L('project_cost_lakh', 'lte', 500)] }, 'NEEDS covers projects of ₹10 lakh to ₹5 crore.')] });
st('TN', { code: 'TN_UYEGP', name: 'Unemployed Youth Employment Generation Programme', short: 'UYEGP', authority: 'Department of MSME, Government of Tamil Nadu', category: 'SUBSIDY',
  groups: ['youth', 'new_enterprise'], stage: 'NEW',
  summary: 'Subsidy on bank loans for unemployed youth in Tamil Nadu.', benefits: '25% subsidy up to ₹3.75 lakh; trading projects up to ₹15 lakh.', max: 'Subsidy up to ₹3.75 lakh',
  elig: 'Unemployed youth in Tamil Nadu, Class 8 pass.', how: 'Apply on the MSME online portal.', app: 'https://msmeonline.tn.gov.in/', checked: true, open: 'OPEN', note: TN_NOTE,
  criteria: [minEducation(8, 'Class 8'), newUnit] });
st('TN', { code: 'TN_AABCS', name: 'Annal Ambedkar Business Champions Scheme', short: 'AABCS', authority: 'Department of MSME, Government of Tamil Nadu', category: 'SUBSIDY',
  groups: ['sc_st'], stage: 'ANY',
  summary: 'Capital subsidy and interest subvention for SC/ST entrepreneurs in Tamil Nadu.', benefits: '35% capital subsidy up to ₹1.5 crore and 6% interest subvention.', max: 'Subsidy up to ₹1.5 crore',
  elig: 'SC/ST entrepreneurs in Tamil Nadu, aged up to 55.', how: 'Apply on the MSME online portal.', app: 'https://msmeonline.tn.gov.in/', checked: true, open: 'OPEN', note: TN_NOTE,
  criteria: [scst, req('Founder aged 55 or under', L('founder_age', 'lte', 55), 'AABCS is for founders aged up to 55.')] });

const TS_NOTE = `TG-iPASS portal opened on ${CHECKED}. The terms we found date from the 2014-2019 policy; confirm the current incentive policy before relying on them.`;
st('TS', { code: 'TS_TPRIDE', name: 'T-PRIDE (incentives for SC/ST entrepreneurs)', authority: 'Industries and Commerce Department, Government of Telangana', category: 'INCENTIVE_PACKAGE',
  groups: ['sc_st', 'women'], stage: 'ANY',
  summary: 'Investment subsidy and other incentives for SC/ST entrepreneurs in Telangana.', benefits: 'Investment subsidy of 35% (45% for women) up to ₹75 lakh, SGST reimbursement, power cost and interest subsidies.',
  elig: 'SC/ST entrepreneurs setting up units in Telangana.', how: 'Apply through TG-iPASS.', app: 'https://ipass.telangana.gov.in/', checked: true, open: 'UNKNOWN', note: TS_NOTE,
  criteria: [scst, pref('Women get 45%', L('women_led', 'equals', true))] });
st('TS', { code: 'TS_TIDEA', name: 'T-IDEA (incentives for entrepreneurs)', authority: 'Industries and Commerce Department, Government of Telangana', category: 'INCENTIVE_PACKAGE',
  groups: ['existing_msme', 'women'], stage: 'ANY',
  summary: 'Investment subsidy and other incentives for MSMEs in Telangana.', benefits: 'Investment subsidy of 15% up to ₹20 lakh (25% up to ₹30 lakh for women) and other incentives.',
  elig: 'Units set up in Telangana under the policy.', how: 'Apply through TG-iPASS.', app: 'https://ipass.telangana.gov.in/', checked: true, open: 'UNKNOWN', note: TS_NOTE,
  criteria: [pref('Women get 25%', L('women_led', 'equals', true))] });

st('TR', { code: 'TR_SWAVALAMBAN', name: 'Swavalamban', authority: 'Department of Industries and Commerce, Government of Tripura', category: 'SUBSIDY',
  groups: ['youth', 'women', 'new_enterprise'], stage: 'NEW',
  summary: 'Subsidy on bank loans for self-employment projects in Tripura.', benefits: 'Subsidy of 30% of project cost (35% for women) up to ₹1 lakh per case on bank-financed projects.',
  max: 'Subsidy up to ₹1 lakh', elig: 'Residents aged 18 to 50, one person per family; no income or education bar. Partnerships, SHGs and cooperatives can also apply.',
  how: 'Apply online on the Swavalamban portal (online only since 21 November 2023).', app: 'https://swavalamban.tripura.gov.in/', src: 'https://industries.tripura.gov.in/swabalamban-guidelines-schemes', checked: true, open: 'OPEN',
  criteria: [ageBetween(18, 50), pref('Women get 35%', L('women_led', 'equals', true))] });

st('UP', { code: 'UP_CM_YUVA', name: 'Mukhyamantri Yuva Udyami Vikas Abhiyan', short: 'CM YUVA', authority: 'MSME and Export Promotion Department, Government of Uttar Pradesh', category: 'CREDIT',
  groups: ['youth', 'new_enterprise'], stage: 'NEW',
  summary: 'Interest-free, collateral-free loans for young people in UP starting a business.', benefits: 'Interest-free, guarantee-free loan for 4 years on projects up to ₹5 lakh, plus 10% margin-money support; a second phase gives ₹10-20 lakh loans with 50% interest subsidy.',
  max: 'Up to ₹5 lakh in the first phase', elig: 'Residents of UP aged 21 to 40, Class 8 pass (intermediate preferred), trained under a listed government skill scheme or holding a skill certificate or diploma.',
  how: 'Register on the CM YUVA portal and apply online.', src: 'https://msme1connect.up.gov.in/msmeSamvaad_blogDetails/103', checked: true, open: 'OPEN',
  note: `${NOTE_OK} Official sources name different application portals, so no apply link is stored; check on MSME 1 Connect.`,
  criteria: [ageBetween(21, 40), minEducation(8, 'Class 8'), newUnit],
  docs: [D('Identity proof', 'Aadhaar or voter ID'), D('Proof of age'), C('Caste or disability certificate', 'If applicable'), C('Skill training certificate or diploma')] });

st('UP', { code: 'UP_ODOP_MARGIN', name: 'One District One Product: financial assistance (margin money)', short: 'ODOP margin money', authority: 'MSME and Export Promotion Department, Government of Uttar Pradesh', category: 'SUBSIDY',
  groups: ['artisan', 'new_enterprise', 'existing_msme'], stage: 'ANY',
  summary: 'Margin money for units making their district\'s ODOP product.', benefits: 'Margin money of 25% (up to ₹6.25 lakh) for projects up to ₹25 lakh, with lower rates for larger projects up to a cap of ₹20 lakh.',
  max: 'Margin money up to ₹20 lakh', elig: 'Aged 18 or over, no education bar; only units making the ODOP product of their district; not a defaulter; not having taken PMEGP or similar benefits.',
  how: 'Apply on the Directorate of Industries UP portal (linked from MSME 1 Connect).', src: 'https://msme1connect.up.gov.in/Home/SchemesList/6', checked: true, open: 'OPEN',
  note: `${NOTE_OK} The DI UP application portal could not be reached during our check, so the apply link is not stored.`,
  criteria: [ageBetween(18), noPriorSubsidy],
  docs: [D('Identity proof', 'Aadhaar or voter ID')] });

st('UK', { code: 'UK_MSY', name: 'Mukhyamantri Swarozgar Yojana', short: 'MSY 2.0', authority: 'Department of Industries, Government of Uttarakhand', category: 'SUBSIDY',
  groups: ['youth', 'new_enterprise'], stage: 'NEW',
  summary: 'Margin-money subsidy on bank loans for residents of Uttarakhand starting an enterprise.', benefits: 'Margin-money subsidy by district category: 25% (category A), 20% (B and B+) or 15% (C and D), with caps for manufacturing and services; released after 2 years of continuous operation. MSY 2.0 reportedly raised the rates.',
  elig: 'Residents of Uttarakhand aged 18 or over; no education bar; not a defaulter.', how: 'Register and apply online on the MSY portal; applications go to banks online.',
  app: 'https://msy.uk.gov.in/frontend/web/signup', src: 'https://msy.uk.gov.in/frontend/web/index.php', checked: true, open: 'OPEN',
  note: `${NOTE_OK} The MSY 2.0 rates were not confirmed from an official source.`, criteria: [ageBetween(18), newUnit],
  docs: [D('Photograph'), D('Aadhaar card'), D('Residence certificate'), C('Caste certificate'), D('Project details'), D('Ration card'), D('Bank details'), D('Self-declaration affidavit in the set format')] });

st('WB', { code: 'WB_BCCS', name: 'West Bengal Bhabishyat Credit Card Scheme', short: 'Bhabishyat Credit Card', authority: 'MSME and Textiles Department, Government of West Bengal', category: 'CREDIT',
  groups: ['youth', 'new_enterprise'], stage: 'ANY',
  summary: 'Collateral-free loans up to ₹5 lakh at subsidised interest for young people in West Bengal.', benefits: 'Loans up to ₹5 lakh; margin money of 10% up to ₹25,000 from the state; interest at a subsidised 4% a year; no collateral (covered by CGTMSE and the state).',
  max: 'Loan up to ₹5 lakh', elig: 'Residents of West Bengal for at least 10 years, aged 18 to 45 (one official page says 55), one person per family, not a government employee or defaulter.',
  how: 'Apply online on the scheme portal; Bhabishyat cells at block and municipal offices help.', open: 'OPEN',
  note: noteNoLink('bccs.wb.gov.in, timed out'), criteria: [ageBetween(18, 45), projectUpTo(5)],
  docs: [D('Photo identity proof'), D('Proof of residence'), D('Education qualification certificate'), D('Detailed project report'), D('Passport-size photograph'), D('Signature of applicant')] });

st('JK', { code: 'JK_MISSION_YUVA', name: 'Mission YUVA', authority: 'Government of Jammu and Kashmir', category: 'SUBSIDY',
  groups: ['youth', 'women', 'pwd', 'new_enterprise', 'existing_msme'], stage: 'ANY',
  summary: 'Capital subsidy and interest subvention for new and existing enterprises in J&K.', benefits: 'For new enterprises, 25% capital subsidy (30% for women and PwD) capped at ₹1 lakh on projects up to ₹10 lakh, paid in two tranches; interest subvention for existing enterprises running 5 years or more.',
  elig: 'J&K domicile, aged 18 to 59.', how: 'Register on the Mission YUVA portal or app and apply.', app: 'https://missionyuva.jk.gov.in/Home', src: 'https://missionyuva.jk.gov.in/Home', checked: true, open: 'OPEN',
  note: `${NOTE_OK} Sources give different subsidy levels.`, criteria: [ageBetween(18, 59), pref('Women and PwD get 30%', { any: [L('women_led', 'equals', true), L('pwd_owner', 'equals', true)] })] });

st('JK', { code: 'JK_SEI', name: 'Spurring Entrepreneurship Initiative', authority: 'Mission Youth, Government of Jammu and Kashmir', category: 'CREDIT',
  groups: ['youth', 'women'], stage: 'NEW',
  summary: 'Finance of ₹2 lakh to ₹20 lakh for young entrepreneurs in J&K.', benefits: 'Finance of ₹2 lakh to ₹20 lakh, with 25% of cases each year reserved for women.',
  elig: 'Youth aged 18 to 40 with at least Class 12.', how: 'Register on the Mission Youth portal.', app: 'https://missionyouth.jk.gov.in/Registrations/Spurring', checked: true, open: 'UNKNOWN',
  note: `Registration page opened on ${CHECKED} but showed no title; confirm the scheme is accepting applications.`, criteria: [ageBetween(18, 40), minEducation(12, 'Class 12')] });

st('DL', { code: 'DL_STARTUP_POLICY', name: 'Delhi Startup Policy', authority: 'Department of Industries, Government of NCT of Delhi', category: 'INCENTIVE_PACKAGE',
  groups: ['startup'], stage: 'NEW',
  summary: 'Support for startups based in Delhi.', benefits: 'Under the 2022 policy: help with collateral-free loans interest-free for a year, 50% reimbursement of lease rentals, and reimbursement of patent, trademark, copyright and design filing costs. A new policy was released in draft in 2025.',
  elig: 'Startups based in Delhi meeting the policy definition.', how: 'Check the Department of Industries / Delhi Dialogue Commission for the notified policy.', open: 'UNKNOWN',
  note: noteNoLink('ddc.delhi.gov.in, timed out') + ' A 2025 policy was in draft at the time of our check.', criteria: [startup] });

st('PY', { code: 'PY_INDUSTRIAL_POLICY', name: 'Puducherry Industrial Policy 2016: incentives', authority: 'Directorate of Industries and Commerce, Government of Puducherry', category: 'INCENTIVE_PACKAGE',
  groups: ['existing_msme', 'women', 'sc_st'], stage: 'ANY',
  summary: 'Interest subsidy, SGST reimbursement and other incentives under the 2016 policy.', benefits: 'Interest subsidy, VAT/SGST reimbursement for micro and small units and power subsidy; higher support for women and SC/ST entrepreneurs. Sources disagree on the capital subsidy.',
  elig: 'Units in Puducherry under the 2016 policy and its subsidy orders.', how: 'Contact the District Industries Centre.', src: 'https://dic.py.gov.in/', checked: true, open: 'UNKNOWN',
  note: `District Industries Centre site opened on ${CHECKED}. The policy is under review and sources conflict; confirm the current orders with the DIC.`, criteria: [priorityGroups] });

st('LA', { code: 'LA_SIP_2022', name: 'Ladakh Sustainable Industrial Policy 2022-27', authority: 'Industries and Commerce Department, UT of Ladakh', category: 'INCENTIVE_PACKAGE',
  groups: ['existing_msme', 'new_enterprise'], stage: 'ANY',
  summary: 'Incentives for sustainable industries in Ladakh.', benefits: 'Examples: 50% of DPR cost up to ₹50,000; 50% of green energy cost up to ₹25 lakh; 35% of quality certification cost up to ₹5 lakh; freight support.',
  elig: 'Units registered with the Industries and Commerce Department, Ladakh; several incentives need a minimum project investment.', how: 'Register with the department first; district and directorate committees approve claims.',
  src: 'https://ladakh.gov.in/industries-and-commerce-department/', checked: true, open: 'OPEN', period: 'Policy period 2022-2027' });

// ---------- coverage per state/UT ----------
const HELP = {
  AN: { text: 'District Industries Centre, Sri Vijaya Puram, implements PMEGP in the islands. Its site could not be opened during our check.' },
  CH: { text: 'No Chandigarh-specific scheme found yet. Central schemes apply; ask the District Industries Centre, Industrial Area Phase II.' },
  DH: { text: 'District Industries Centre for Dadra and Nagar Haveli and Daman and Diu implements PMEGP and central schemes.', url: 'https://ddd.gov.in/district-industries-centre/' },
  LD: { text: 'No Lakshadweep-specific scheme found yet. Central schemes apply; ask the District Industries Centre.' },
};

// ---------- SQL ----------
const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => (a && a.length ? `array[${a.map(q).join(', ')}]::text[]` : `'{}'::text[]`);
const out = [];
out.push(`-- Scheme content: ${S.filter((s) => s.j === 'IN').length} central schemes and ${S.filter((s) => s.j !== 'IN').length} state/UT schemes, plus coverage for all 36 states and UTs.`);
out.push('-- Generated from research notes (official gov.in / nic.in pages, searched and link-checked on ' + CHECKED + ').');
out.push('-- Everything is NEEDS_VERIFICATION: text is our own summary, a link is stored only if the official page opened,');
out.push('-- and figures must be confirmed on the official page before anyone relies on them.');
out.push('');
for (const [i, s] of S.entries()) {
  const level = s.level ?? 'CENTRAL';
  const checkedOn = s.checked ? CHECKED : null;
  const note = s.note ?? (s.checked ? NOTE_OK : noteNoLink());
  out.push(`insert into public.scheme (code, name, short_name, level, jurisdiction, authority, category, target_groups, sectors, business_stage, summary, benefits, max_benefit_text, eligibility_text, how_to_apply, application_url, source_url, guideline_url, open_status, period_text, valid_until, link_checked_on, verification, verification_note, sort) values (`
    + [q(s.code), q(s.name), q(s.short ?? null), q(level), q(s.j), q(s.authority), q(s.category), arr(s.groups), arr(s.sectors), q(s.stage ?? 'ANY'), q(s.summary), q(s.benefits), q(s.max ?? null), q(s.elig), q(s.how ?? null),
      q(s.app ?? null), q(s.src ?? null), q(s.guide ?? null), q(s.open ?? 'UNKNOWN'), q(s.period ?? null), q(s.valid_until ?? null), q(checkedOn), "'NEEDS_VERIFICATION'", q(note), String(s.sort ?? 100 + i)].join(', ') + ');');
  for (const [k, c] of (s.criteria ?? []).entries()) {
    out.push(`insert into public.scheme_criterion (scheme_code, label, condition, kind, fail_text, sort) values (${q(s.code)}, ${q(c.label)}, ${q(JSON.stringify(c.condition))}::jsonb, ${q(c.kind)}, ${q(c.fail ?? null)}, ${k});`);
  }
  for (const [k, d] of (s.docs ?? []).entries()) {
    out.push(`insert into public.scheme_document (scheme_code, name, need, note, sort) values (${q(s.code)}, ${q(d.name)}, ${q(d.need)}, ${q(d.note ?? null)}, ${k});`);
  }
  out.push('');
}
for (const code of Object.keys(NAMES)) {
  const has = S.some((s) => s.j === code);
  const h = HELP[code];
  out.push(`insert into public.scheme_coverage (jurisdiction, coverage, help_text, help_url, checked_on) values (${q(code)}, ${q(has ? 'SCHEMES_LISTED' : 'CENTRAL_ONLY')}, ${q(h?.text ?? null)}, ${q(h?.url ?? null)}, ${q(CHECKED)});`);
}
writeFileSync(process.argv[2], out.join('\n') + '\n');
// sanity checks
const codes = S.map((s) => s.code);
if (new Set(codes).size !== codes.length) throw new Error('duplicate code');
for (const s of S) for (const u of [s.app, s.src, s.guide]) if (u && !s.checked) throw new Error(`link without check: ${s.code}`);
console.log(`schemes ${S.length} (central ${S.filter((s) => s.j === 'IN').length}), states with schemes ${new Set(S.filter((s) => s.j !== 'IN').map((s) => s.j)).size}/36`);
