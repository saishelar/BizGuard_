// Batch 5: central innovation, tribal and agri-business schemes, plus state startup policies (PB, OD, AS, UP, RJ, BR).
// Writes migration 20261203000018_scheme_content_mixed_3.sql. Usage: node batch-05.mjs <out.sql>
// Sources were opened on the check date; a site that failed (certificate, timeout, error page) gets no link.
import { CHECKED, L, ageBetween, createBatch, incomeUpTo, pref, req, startup, women, writeBatch } from './lib.mjs';

const { S, add, st } = createBatch();
const st_ = req('Founder from ST community', L('social_category', 'equals', 'st'), 'The scheme is for Scheduled Tribe entrepreneurs.');
const NOTE_SI = `Startup India's state-policy page opened on ${CHECKED}. It can show an older version of the state policy: confirm current amounts with the state startup cell before applying.`;
const priorityPref = (text) => pref(text, { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st']), L('pwd_owner', 'equals', true)] });

// ---------- central ----------
add({ code: 'BIRAC_BIG', name: 'Biotechnology Ignition Grant', short: 'BIG', j: 'IN', authority: 'BIRAC, Department of Biotechnology', category: 'GRANT',
  groups: ['startup'], stage: 'ANY', sort: 40,
  summary: 'Grant for biotech startups and innovators to take an idea to proof of concept.',
  benefits: 'Grant-in-aid of up to ₹50 lakh for up to 18 months, managed through BIG partner incubators, with mentoring.',
  max: 'Up to ₹50 lakh',
  elig: 'Startups, small companies and individual innovators with a biotech idea that has commercial potential.',
  how: 'Apply in a BIG call through the BIRAC portal; calls usually open on 1 January and 1 July for about 45 days.',
  app: 'https://birac.nic.in/big.php', src: 'https://birac.nic.in/big.php', checked: true, open: 'WINDOW', period: 'Two calls a year (January and July), each open for about 45 days.', criteria: [] });

add({ code: 'NIDHI_PRAYAS', name: 'NIDHI PRAYAS 2.0', short: 'NIDHI PRAYAS', j: 'IN', authority: 'Department of Science and Technology', category: 'GRANT',
  groups: ['startup'], stage: 'NEW', sort: 41,
  summary: 'Prototype funding for innovators and early startups with a technology idea, through PRAYAS centres at incubators.',
  benefits: 'Prototype funding of up to ₹20 lakh per innovator or startup at PRAYAS centres, or up to ₹40 lakh for deep-tech work at Advance PRAYAS centres, plus access to fabrication labs.',
  max: 'Up to ₹40 lakh (deep tech)',
  elig: 'Individual innovators and early-stage startups with a technology idea at proof-of-concept stage.',
  how: 'Apply to a PRAYAS centre (a DST-supported incubator) when it calls for proposals.',
  src: 'https://nidhi.dst.gov.in/prayas2-0/', guide: 'https://nidhi.dst.gov.in/schemes-programmes/nidhiprayas/', checked: true, open: 'WINDOW', period: 'Each PRAYAS centre runs its own calls.', criteria: [] });

add({ code: 'MEITY_SAMRIDH', name: 'MeitY SAMRIDH (startup accelerators)', short: 'SAMRIDH', j: 'IN', authority: 'Ministry of Electronics and Information Technology', category: 'MARKET_SUPPORT',
  groups: ['startup'], stage: 'EXISTING', sort: 42,
  summary: 'Support for IT-based startups through selected accelerators: customer and investor connections and international market access.',
  benefits: 'Selected accelerators run cohorts that help IT product startups scale, with customer, investor and international market connections and funding support through the programme.',
  elig: 'IT-based product startups selected by a SAMRIDH accelerator.', how: 'Apply to a SAMRIDH accelerator cohort through the MeitY Startup Hub.',
  src: 'https://msh.meity.gov.in/schemes/samridh', checked: true, open: 'WINDOW', period: 'Cohorts are run by each accelerator.', criteria: [startup] });

add({ code: 'MEITY_TIDE', name: 'Technology Incubation and Development of Entrepreneurs (TIDE 2.0)', short: 'TIDE 2.0', j: 'IN', authority: 'Ministry of Electronics and Information Technology', category: 'GRANT',
  groups: ['startup'], stage: 'NEW', sort: 43,
  summary: 'Grants and incubation for tech startups through TIDE 2.0 incubation centres.',
  benefits: 'TIDE centres get government grants to incubate and fund startups working on emerging technologies, with support of up to about ₹25 lakh per startup through the centre.',
  elig: 'Early-stage tech startups selected by a TIDE 2.0 incubation centre.', how: 'Apply to a TIDE 2.0 incubation centre; the MeitY Startup Hub lists them.',
  src: 'https://msh.meity.gov.in/schemes/tide', checked: true, open: 'WINDOW', period: 'Each centre runs its own calls.', criteria: [] });

add({ code: 'NSTFDC_AMSY', name: 'Adivasi Mahila Sashaktikaran Yojana', short: 'AMSY', j: 'IN', authority: 'National Scheduled Tribes Finance and Development Corporation (NSTFDC)', category: 'CREDIT',
  groups: ['women', 'sc_st'], stage: 'ANY', sort: 44,
  summary: 'Low-interest loans for Scheduled Tribe women to start an income-generating activity.',
  benefits: 'Loans of up to 90% of a project costing up to ₹2 lakh, at 4% interest a year, repaid quarterly within 5 years including a moratorium.',
  max: 'Project cost up to ₹2 lakh',
  elig: 'Scheduled Tribe women with family income up to ₹3 lakh a year (rural and urban).',
  how: 'Apply through the State Channelising Agency (State Tribal Development Corporation) for your state.',
  src: 'https://nstfdc.tribal.gov.in/frm_amsy.aspx', checked: true, open: 'ALWAYS_OPEN',
  criteria: [women, st_, incomeUpTo(3)] });

add({ code: 'ACABC', name: 'Agri-Clinics and Agri-Business Centres', short: 'ACABC', j: 'IN', authority: 'Ministry of Agriculture and Farmers Welfare (MANAGE, NABARD)', category: 'SUBSIDY',
  groups: ['rural', 'new_enterprise'], sectors: ['agri'], stage: 'NEW', sort: 45,
  summary: 'Free training and a credit-linked subsidy for agriculture graduates and diploma holders starting an agri-business.',
  benefits: 'Free residential training, then a back-ended subsidy of 36% of project cost (44% for women, SC/ST and North-East or hill-state applicants) on bank loans of up to ₹20 lakh for an individual or ₹1 crore for a group of five.',
  max: 'Subsidy on projects up to ₹20 lakh (individual)',
  elig: 'Graduates in agriculture and allied subjects, and some diploma/intermediate holders, aged 18 to 60, who complete MANAGE training.',
  how: 'Apply online for training on the ACABC portal, then take the project to a bank.',
  app: 'https://www.acabcmis.gov.in/', src: 'https://krishivistar.gov.in/acabc.aspx', checked: true, open: 'OPEN',
  criteria: [ageBetween(18, 60), priorityPref('Women and SC/ST applicants get 44% instead of 36%')] });

// ---------- states: startup policies ----------
st('PB', { code: 'PB_STARTUP_POLICY', name: 'Punjab Startup Policy incentives', short: 'Startup Punjab', authority: 'Department of Industries and Commerce, Government of Punjab', category: 'INTEREST_SUBVENTION',
  groups: ['startup'], stage: 'ANY', sort: 40,
  summary: 'Interest subsidy and other support for startups in Punjab.',
  benefits: 'Interest subsidy of 8% a year for 5 years on loans from scheduled banks or financial institutions, subject to a yearly cap, plus support through approved incubators.',
  elig: 'Startups recognised under the Punjab policy.', how: 'Register with Startup Punjab and apply online.',
  src: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies/Punjab-state-policy.html', checked: true, open: 'OPEN', note: NOTE_SI, criteria: [startup] });

st('OD', { code: 'OD_STARTUP_ALLOWANCE', name: 'Startup Odisha monthly sustenance allowance', short: 'Startup Odisha allowance', authority: 'MSME Department, Government of Odisha (Startup Odisha)', category: 'GRANT',
  groups: ['startup'], stage: 'ANY', sort: 40,
  summary: 'A monthly allowance for recognised startups in Odisha that reach an early milestone.',
  benefits: '₹20,000 a month for one year.', max: '₹2.4 lakh over a year',
  elig: 'Startups recognised by Startup Odisha meeting one condition such as angel/AIF funding, a published patent, a government grant, or monthly revenue in the stated range.',
  how: 'Once recognised by Startup Odisha, apply online for the allowance.',
  src: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies/Odisha-state-policy.html', checked: true, open: 'OPEN', note: NOTE_SI, criteria: [startup] });

st('AS', { code: 'AS_STARTUP_POLICY', name: 'Assam Startup Policy incentives', short: 'Startup Assam', authority: 'Industries and Commerce Department, Government of Assam', category: 'INCENTIVE_PACKAGE',
  groups: ['startup'], stage: 'ANY', sort: 40,
  summary: 'Tax refunds, rent and power support for startups in Assam.',
  benefits: 'Reimbursement of state GST paid for 3 years (up to ₹5 lakh), 100% stamp duty and registration fees, 50% lease rent for 3 years (up to ₹5 lakh), a power subsidy and help with computers and software (up to ₹1 lakh).',
  elig: 'Startups recognised under the Assam policy.', how: 'Register with Startup Assam and apply online.',
  src: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies/Assam-state-policy.html', checked: true, open: 'OPEN', note: NOTE_SI, criteria: [startup] });

st('UP', { code: 'UP_STARTUP_POLICY', name: 'Uttar Pradesh Startup Policy: sustenance allowance and seed capital', short: 'Start in UP', authority: 'IT and Electronics Department, Government of Uttar Pradesh', category: 'GRANT',
  groups: ['startup'], stage: 'NEW', sort: 40,
  summary: 'A monthly allowance and seed capital for incubated startups in Uttar Pradesh.',
  benefits: 'Sustenance allowance of ₹15,000 a month for one year (limited startups per incubator each year) and seed capital or marketing assistance for maturing ideas.',
  elig: 'Startups in recognised UP incubators, selected by the incubator.', how: 'Apply through your incubator on the Start in UP portal.',
  src: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies/Uttar-Pradesh-state-policy.html', checked: true, open: 'OPEN', note: NOTE_SI, criteria: [startup] });

st('RJ', { code: 'RJ_STARTUP_POLICY', name: 'Rajasthan Startup Policy: allowance and marketing assistance', short: 'iStart Rajasthan', authority: 'Department of IT and Communication, Government of Rajasthan', category: 'GRANT',
  groups: ['startup'], stage: 'ANY', sort: 40,
  summary: 'A monthly allowance for innovators and marketing assistance for pilot-stage startups in Rajasthan.',
  benefits: '₹10,000 a month for one year for innovators whose project is approved, and marketing or commercialisation help of up to ₹10 lakh for pilot-stage startups with some angel or VC funding.',
  max: 'Marketing assistance up to ₹10 lakh',
  elig: 'Startups registered with iStart Rajasthan; each benefit has its own stage and funding conditions.', how: 'Register on the iStart Rajasthan portal and apply.',
  src: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies/Rajasthan-state-policy.html', checked: true, open: 'OPEN', note: NOTE_SI, criteria: [startup] });

st('BR', { code: 'BR_STARTUP_SEED', name: 'Bihar Startup Policy: seed grant', short: 'Startup Bihar seed', authority: 'Department of Industries, Government of Bihar', category: 'CREDIT',
  groups: ['startup', 'women', 'sc_st', 'pwd'], stage: 'NEW', sort: 41,
  summary: 'An interest-free seed loan for validated startups in Bihar, with extra support for women, SC/ST and differently abled founders.',
  benefits: 'Seed support of up to ₹10 lakh as an interest-free loan for 10 years, released in milestones; women and SC/ST enterprises get an additional 5%, and more for differently abled founders.',
  max: 'Up to ₹10 lakh',
  elig: 'Startups recognised by Startup Bihar at validation stage.', how: 'Register with Startup Bihar and apply online.',
  src: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies/Bihar-state-policy.html', checked: true, open: 'OPEN', note: NOTE_SI,
  criteria: [startup, priorityPref('Women, SC/ST and differently abled founders get extra support')] });

writeBatch(S, process.argv[2], { header: 'Scheme content batch 5: central innovation, tribal and agri-business schemes, plus state startup policies.' });
