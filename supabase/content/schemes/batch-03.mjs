// Batch 3: more state schemes for the largest states (UP, MH, TN, GJ, KA, RJ, TS, KL).
// Writes migration 20261203000016_scheme_content_states_1.sql. Usage: node batch-03.mjs <out.sql>
// Sources were opened on the check date; a site that failed (certificate, timeout, error page) gets no link.
import { L, ageBetween, createBatch, manufacturing, msme, newUnit, noteNoLink, pref, req, startup, women, writeBatch } from './lib.mjs';

const { S, st } = createBatch();
const womenOrScstPref = (text) => pref(text, { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st'])] });

st('UP', { code: 'UP_MSME_POLICY_CAPITAL', name: 'UP MSME Promotion Policy 2022: capital subsidy', short: 'UP MSME capital subsidy', authority: 'Department of MSME and Export Promotion, Government of Uttar Pradesh', category: 'SUBSIDY',
  groups: ['new_enterprise', 'women', 'sc_st'], stage: 'NEW', sort: 30,
  summary: 'Capital subsidy on fixed investment for new micro, small and medium units, with higher rates in Bundelkhand and Purvanchal.',
  benefits: 'Capital subsidy of 25% (micro), 20% (small) or 15% (medium) in Bundelkhand and Purvanchal, and 20%, 15% or 10% in Madhyanchal and Paschimanchal. SC/ST and women entrepreneurs get 2% more. Paid in two instalments, after construction and after at least 50% commercial production. Land counts only up to 10% of fixed investment.',
  max: 'Up to ₹4 crore per unit',
  elig: 'New MSMEs in Uttar Pradesh set up under the 2022 policy; total assistance cannot exceed the fixed capital investment.',
  how: 'Apply through the MSME One Connect portal of the UP MSME department after the unit is set up.',
  src: 'https://invest.up.gov.in/uttar-pradesh-micro-small-medium-enterprises-promotion-policy-2022/', guide: 'https://msme1connect.up.gov.in/scheme-list/up-msme-policy-2022', checked: true, open: 'OPEN',
  criteria: [msme(['micro', 'small', 'medium']), newUnit, womenOrScstPref('SC/ST and women entrepreneurs get 2% more')] });

st('UP', { code: 'UP_MSME_POLICY_INTEREST', name: 'UP MSME Promotion Policy 2022: interest subsidy for micro units', short: 'UP micro interest subsidy', authority: 'Department of MSME and Export Promotion, Government of Uttar Pradesh', category: 'INTEREST_SUBVENTION',
  groups: ['new_enterprise', 'women', 'sc_st'], stage: 'NEW', sort: 31,
  summary: 'Half of the yearly interest on the term loan paid back for five years, for new micro units.',
  benefits: '50% of the annual interest on the loan for 5 years (60% for SC/ST and women entrepreneurs), claimed each year after the full interest has been paid to the bank.',
  max: 'Up to ₹25 lakh per unit',
  elig: 'New micro enterprises in Uttar Pradesh with a term loan from a bank or financial institution.',
  how: 'Claim yearly through the MSME One Connect portal with the bank interest certificate.',
  src: 'https://invest.up.gov.in/uttar-pradesh-micro-small-medium-enterprises-promotion-policy-2022/', guide: 'https://msme1connect.up.gov.in/scheme-list/up-msme-policy-2022', checked: true, open: 'OPEN',
  criteria: [msme(['micro']), newUnit, womenOrScstPref('SC/ST and women entrepreneurs get 60% instead of 50%')] });

st('MH', { code: 'MH_PSI_2019', name: 'Maharashtra Package Scheme of Incentives 2019', short: 'PSI 2019', authority: 'Industries Department, Government of Maharashtra', category: 'INCENTIVE_PACKAGE',
  groups: ['new_enterprise', 'existing_msme'], stage: 'NEW', sort: 30,
  summary: 'A basket of incentives (SGST-linked industrial promotion subsidy, interest subsidy, electricity duty and stamp duty relief) for new or expanding manufacturing units, sized by taluka category.',
  benefits: 'Total incentives capped at a share of fixed capital investment that rises with the backwardness of the taluka (about 30% in category B up to 60% in D+ areas) and paid over 7 to 10 years. Includes an interest subsidy on bank term loans for new MSME units.',
  elig: 'New manufacturing MSMEs, and expansions, in eligible talukas of Maharashtra; some areas and activities are excluded.',
  how: 'Apply for the eligibility certificate to the District Industries Centre (micro and small) or the Directorate of Industries.',
  guide: 'https://midc.maharashtra.gov.in/wp-content/uploads/2021/09/Package-Scheme-of-Incentives-2019.pdf', checked: true, open: 'UNKNOWN',
  period: 'Check whether PSI 2019 or a newer package applies on the date your unit starts production.',
  criteria: [manufacturing, newUnit] });

st('TN', { code: 'TN_KKT', name: 'Kalaignar Kaivinai Thittam', short: 'KKT', authority: 'Department of MSME, Government of Tamil Nadu', category: 'SUBSIDY',
  groups: ['artisan'], stage: 'ANY', sort: 30,
  summary: 'Subsidy on bank loans for experienced traditional artisans to start or grow their craft business.',
  benefits: 'Subsidy of 25% of the loan, up to ₹50,000, on loans for tools, machinery and working capital in the listed trades.',
  max: 'Up to ₹50,000 subsidy',
  elig: 'Artisans in Tamil Nadu above 35 with at least 5 years of experience in one of the listed trades. Applicants who got large state self-employment subsidies in the last 5 years may be excluded.',
  how: 'Apply online on the Tamil Nadu MSME portal (KKT section).',
  app: 'https://msmeonline.tn.gov.in/kkt/kkt_desc.php', src: 'https://msmeonline.tn.gov.in/kkt/kkt_desc.php', checked: true, open: 'OPEN',
  criteria: [req('Traditional artisan or craft business', L('traditional_artisan', 'equals', true), 'KKT is for traditional artisans in the listed trades.'), ageBetween(35)] });

st('GJ', { code: 'GJ_STARTUP_ASSISTANCE', name: 'Gujarat Startup Assistance (Industrial Policy)', short: 'Gujarat startup support', authority: 'Industries Commissionerate, Government of Gujarat', category: 'GRANT',
  groups: ['startup', 'women'], stage: 'ANY', sort: 30,
  summary: 'Seed support and a monthly sustenance allowance for startups supported by a recognised incubator in Gujarat.',
  benefits: 'Seed support of up to ₹30 lakh for product development, marketing and professional help, and a sustenance allowance of ₹20,000 a month for one year (₹25,000 if there is a woman co-founder). Amounts have changed between policy versions.',
  max: 'Seed support up to ₹30 lakh',
  elig: 'DPIIT-recognised startups in Gujarat working with a government-recognised incubator.',
  how: 'Apply through your incubator to the Industries Commissionerate.',
  src: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies/Gujarat-state-policy.html', checked: true, open: 'OPEN',
  criteria: [startup, pref('A woman co-founder gets a higher allowance', L('women_led', 'equals', true))] });

st('KA', { code: 'KA_ELEVATE', name: 'Idea2PoC Grant-in-Aid (ELEVATE)', short: 'ELEVATE', authority: 'Department of Electronics, IT, BT and S&T, Government of Karnataka', category: 'GRANT',
  groups: ['startup'], stage: 'ANY', sort: 30,
  summary: 'One-time grant to take an idea to proof of concept, under the Karnataka Startup Policy 2022-27.',
  benefits: 'One-time grant-in-aid of up to ₹50 lakh, released in tranches, for early-stage startups with an idea at proof-of-concept stage.',
  max: 'Up to ₹50 lakh',
  elig: 'Startups from Karnataka at idea or proof-of-concept stage, selected through ELEVATE calls.',
  how: 'Apply in an ELEVATE call on the Startup Karnataka portal.', open: 'WINDOW', period: 'Opens in calls; check the Startup Karnataka portal for the current call.',
  note: noteNoLink('startup.karnataka.gov.in, not reachable; k-tech.karnataka.gov.in, expired certificate'), criteria: [] });

st('RJ', { code: 'RJ_RIPS_2024', name: 'Rajasthan Investment Promotion Scheme 2024 (MSME incentives)', short: 'RIPS 2024', authority: 'Industries and Commerce Department, Government of Rajasthan', category: 'INCENTIVE_PACKAGE',
  groups: ['new_enterprise', 'existing_msme', 'women', 'sc_st'], stage: 'ANY', sort: 30,
  summary: 'Interest subvention or capital subsidy for new and expanding MSMEs in Rajasthan, with extra support for women and SC/ST entrepreneurs.',
  benefits: 'MSMEs choose interest subvention (about 6% on loans up to ₹5 crore, less on bigger loans, for up to 7 years) or a capital subsidy, plus SGST, stamp duty and electricity duty benefits. Women, SC/ST and tribal-area units get enhanced rates. Terms were updated in 2025.',
  max: 'MSME incentives capped at ₹5 crore a year',
  elig: 'New MSMEs or expansions in Rajasthan meeting the scheme\'s investment thresholds.',
  how: 'Apply on the Rajasthan Single Window Clearance System (Rajnivesh) after commercial production starts.',
  app: 'https://swcs.rajasthan.gov.in/Incentives.aspx', src: 'https://swcs.rajasthan.gov.in/Incentives.aspx', checked: true, open: 'OPEN',
  criteria: [msme(['micro', 'small', 'medium']), womenOrScstPref('Women and SC/ST entrepreneurs get enhanced incentives')] });

st('TS', { code: 'TS_WE_HUB', name: 'WE Hub programmes for women entrepreneurs', short: 'WE Hub', authority: 'WE Hub, Government of Telangana', category: 'SKILL_SUPPORT',
  groups: ['women', 'startup', 'existing_msme'], stage: 'ANY', sort: 30,
  summary: 'State incubator for women-led startups and small businesses: incubation, mentoring, market and finance linkages.',
  benefits: 'Cohort programmes for idea-stage founders, startups and growing SMEs with mentoring, investor and buyer connections and help reaching government schemes. Support is not a cash subsidy.',
  elig: 'Women-led businesses (usually at least 51% woman-owned) in Telangana; each programme has its own criteria, for example two years of operation for the SME track.',
  how: 'Apply to an open WE Hub programme on its website.', app: 'https://wehub.telangana.gov.in/', src: 'https://wehub.telangana.gov.in/', checked: true, open: 'WINDOW',
  period: 'Programmes run in cohorts; check the website for open calls.', criteria: [women] });

st('KL', { code: 'KL_KSUM_IDEA_GRANT', name: 'Kerala Startup Mission Idea Grant', short: 'KSUM Idea Grant', authority: 'Kerala Startup Mission', category: 'GRANT',
  groups: ['startup'], stage: 'NEW', sort: 30,
  summary: 'Grant for early-stage startups in Kerala to turn an idea into a prototype.',
  benefits: 'Grant of up to ₹3 lakh, released in tranches, for building a prototype or proof of concept.',
  max: 'Up to ₹3 lakh',
  elig: 'Early-stage startups registered with Kerala Startup Mission, selected through its evaluation process.',
  how: 'Apply on the KSUM website when a call is open.', app: 'https://startupmission.kerala.gov.in/schemes/idea-grant', src: 'https://startupmission.kerala.gov.in/schemes/idea-grant', checked: true, open: 'WINDOW',
  criteria: [] });

writeBatch(S, process.argv[2], { header: 'Scheme content batch 3: more state schemes for the largest states.' });
