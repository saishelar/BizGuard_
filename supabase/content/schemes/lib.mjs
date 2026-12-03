// Shared helpers for scheme content batches. Each batch-NN.mjs file holds research-backed scheme data
// and writes one migration. Never regenerate a batch whose migration is already applied: add a new batch.
import { writeFileSync } from 'node:fs';

export const CHECKED = process.env.CHECKED_ON ?? '2026-12-03';
export const NAMES = {
  AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', AS: 'Assam', BR: 'Bihar', CG: 'Chhattisgarh', GA: 'Goa', GJ: 'Gujarat', HR: 'Haryana',
  HP: 'Himachal Pradesh', JH: 'Jharkhand', KA: 'Karnataka', KL: 'Kerala', MP: 'Madhya Pradesh', MH: 'Maharashtra', MN: 'Manipur',
  ML: 'Meghalaya', MZ: 'Mizoram', NL: 'Nagaland', OD: 'Odisha', PB: 'Punjab', RJ: 'Rajasthan', SK: 'Sikkim', TN: 'Tamil Nadu',
  TS: 'Telangana', TR: 'Tripura', UP: 'Uttar Pradesh', UK: 'Uttarakhand', WB: 'West Bengal', AN: 'Andaman and Nicobar Islands',
  CH: 'Chandigarh', DH: 'Dadra and Nagar Haveli and Daman and Diu', DL: 'Delhi', JK: 'Jammu and Kashmir', LA: 'Ladakh',
  LD: 'Lakshadweep', PY: 'Puducherry',
};
export const UTS = new Set(['AN', 'CH', 'DH', 'DL', 'JK', 'LA', 'LD', 'PY']);

// ---------- criterion helpers (same condition tree as licence rules) ----------
export const L = (field, op, value) => (value === undefined ? { field, op } : { field, op, value });
export const req = (label, condition, fail) => ({ label, condition, kind: 'REQUIRED', fail });
export const pref = (label, condition) => ({ label, condition, kind: 'PREFERRED' });

export const inState = (code) => req(`Business located in ${NAMES[code]}`, L('state_code', 'equals', code),
  `This is a ${NAMES[code]} scheme and your business profile is in another state.`);
export const ageBetween = (min, max) => req(max ? `Founder aged ${min} to ${max}` : `Founder aged ${min} or over`,
  max ? { all: [L('founder_age', 'gte', min), L('founder_age', 'lte', max)] } : L('founder_age', 'gte', min),
  max ? `The scheme is for founders aged ${min} to ${max}.` : `The scheme is for founders aged ${min} or over.`);
export const ageRelaxed = (min, max, relaxMax, who, relaxCond) => req(`Founder aged ${min} to ${max} (up to ${relaxMax} for ${who})`,
  { any: [{ all: [L('founder_age', 'gte', min), L('founder_age', 'lte', max)] }, { all: [L('founder_age', 'gte', min), L('founder_age', 'lte', relaxMax), relaxCond] }] },
  `The age limit is ${min} to ${max}, or up to ${relaxMax} for ${who}.`);
export const priorityCond = { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st', 'obc']), L('pwd_owner', 'equals', true)] };
export const minEducation = (years, label) => req(`Founder has passed ${label}`, L('founder_education_years', 'gte', years), `The scheme asks for at least ${label}.`);
export const newUnit = req('New enterprise (not yet operating)', L('setup_stage', 'equals', 'planning'), 'The scheme supports new units; your profile says the business is already operating.');
export const noPriorSubsidy = req('No earlier government subsidy for a business', L('prior_govt_subsidy', 'equals', false), 'Applicants who already received a similar government subsidy are usually excluded.');
export const women = req('Woman-led business', L('women_led', 'equals', true), 'The scheme is for women entrepreneurs.');
export const scst = req('Founder from SC or ST community', L('social_category', 'in', ['sc', 'st']), 'The scheme is for SC/ST entrepreneurs.');
export const womenOrScst = req('Woman-led, or founder from SC/ST community', { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st'])] }, 'The scheme is for women and/or SC/ST entrepreneurs.');
export const udyam = req('Udyam registered', L('udyam_registered', 'equals', true), 'The scheme needs Udyam registration first (it is free on udyamregistration.gov.in).');
export const msme = (classes) => req(classes.length === 3 ? 'Micro, small or medium enterprise' : classes.length === 2 ? 'Micro or small enterprise' : 'Micro enterprise',
  L('msme_class', 'in', classes), 'Your MSME class in the profile is outside what the scheme covers.');
export const manufacturing = req('Manufacturing business', L('business_type', 'equals', 'manufacturing'), 'The scheme covers manufacturing units.');
export const projectUpTo = (lakh) => req(`Project cost up to ₹${fmtL(lakh)}`, L('project_cost_lakh', 'lte', lakh), `The scheme's project limit is ₹${fmtL(lakh)}.`);
export const incomeUpTo = (lakh) => req(`Family income up to ₹${fmtL(lakh)} a year`, L('family_income_lakh', 'lte', lakh), `The scheme is for families earning up to ₹${fmtL(lakh)} a year.`);
export const firstGen = req('First-generation entrepreneur', L('first_generation', 'equals', true), 'The scheme is for first-generation entrepreneurs.');
export const startup = req('DPIIT-recognised startup', L('dpiit_startup', 'equals', true), 'The scheme is for DPIIT-recognised startups.');
export const priorityGroups = pref('Women, SC/ST, ex-servicemen or persons with disability usually get a higher rate',
  { any: [L('women_led', 'equals', true), L('social_category', 'in', ['sc', 'st']), L('ex_serviceman', 'equals', true), L('pwd_owner', 'equals', true)] });
export const rural = pref('Rural location usually gets a higher rate', L('area_type', 'equals', 'rural'));
export function fmtL(l) { return l >= 100 ? `${l / 100} crore` : `${l} lakh`; }

// ---------- document helpers ----------
export const D = (name, note) => ({ name, need: 'MANDATORY', note });
export const C = (name, note) => ({ name, need: 'CONDITIONAL', note });

export const NOTE_OK = `Official page opened on ${CHECKED}. Terms are our summary of official sources and may have changed: confirm amounts, dates and conditions on the official page before applying.`;
export const noteNoLink = (site) => `The official site${site ? ` (${site})` : ''} could not be opened during our check on ${CHECKED}, so no link is stored. Confirm the current scheme on the official site or with the District Industries Centre.`;


/** Builds a batch: call add()/st() for schemes, then write(). */
export function createBatch() {
  const S = [];
  const add = (s) => S.push(s);
  const st = (j, s) => add({ j, level: UTS.has(j) ? 'UT' : 'STATE', ...s, criteria: [inState(j), ...(s.criteria ?? [])] });
  return { S, add, st };
}

const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => (a && a.length ? `array[${a.map(q).join(', ')}]::text[]` : `'{}'::text[]`);

/**
 * Writes the migration for a batch. `header` describes it; `help` optionally sets local help text per state.
 * Coverage rows are upserted so a state that gains its first scheme switches to SCHEMES_LISTED.
 */
export function writeBatch(S, outFile, { header, help = {}, checkedOn = CHECKED } = {}) {
  const codes = S.map((s) => s.code);
  if (new Set(codes).size !== codes.length) throw new Error('duplicate code in batch');
  for (const s of S) for (const u of [s.app, s.src, s.guide]) if (u && !s.checked) throw new Error(`link without check: ${s.code}`);
  const out = [`-- ${header}`, `-- ${S.filter((s) => s.j === 'IN').length} central and ${S.filter((s) => s.j !== 'IN').length} state/UT schemes. Generated by supabase/content/schemes (link check ${checkedOn}).`,
    '-- Everything is NEEDS_VERIFICATION: our own summary, links stored only if the official page opened. Confirm before relying on figures.', ''];
  for (const [i, s] of S.entries()) {
    const note = s.note ?? (s.checked ? NOTE_OK : noteNoLink());
    out.push(`insert into public.scheme (code, name, short_name, level, jurisdiction, authority, category, target_groups, sectors, business_stage, summary, benefits, max_benefit_text, eligibility_text, how_to_apply, application_url, source_url, guideline_url, open_status, period_text, valid_until, link_checked_on, verification, verification_note, sort) values (`
      + [q(s.code), q(s.name), q(s.short ?? null), q(s.level ?? 'CENTRAL'), q(s.j), q(s.authority), q(s.category), arr(s.groups), arr(s.sectors), q(s.stage ?? 'ANY'), q(s.summary), q(s.benefits), q(s.max ?? null), q(s.elig), q(s.how ?? null),
        q(s.app ?? null), q(s.src ?? null), q(s.guide ?? null), q(s.open ?? 'UNKNOWN'), q(s.period ?? null), q(s.valid_until ?? null), q(s.checked ? checkedOn : null), "'NEEDS_VERIFICATION'", q(note), String(s.sort ?? 100 + i)].join(', ') + ');');
    for (const [k, c] of (s.criteria ?? []).entries()) {
      out.push(`insert into public.scheme_criterion (scheme_code, label, condition, kind, fail_text, sort) values (${q(s.code)}, ${q(c.label)}, ${q(JSON.stringify(c.condition))}::jsonb, ${q(c.kind)}, ${q(c.fail ?? null)}, ${k});`);
    }
    for (const [k, d] of (s.docs ?? []).entries()) {
      out.push(`insert into public.scheme_document (scheme_code, name, need, note, sort) values (${q(s.code)}, ${q(d.name)}, ${q(d.need)}, ${q(d.note ?? null)}, ${k});`);
    }
    out.push('');
  }
  const states = [...new Set(S.filter((s) => s.j !== 'IN').map((s) => s.j))];
  for (const code of states) {
    out.push(`insert into public.scheme_coverage (jurisdiction, coverage, help_text, help_url, checked_on) values (${q(code)}, 'SCHEMES_LISTED', ${q(help[code]?.text ?? null)}, ${q(help[code]?.url ?? null)}, ${q(checkedOn)}) on conflict (jurisdiction) do update set coverage = 'SCHEMES_LISTED', checked_on = excluded.checked_on;`);
  }
  writeFileSync(outFile, `${out.join('\n')}\n`);
  console.log(`${outFile}: ${S.length} schemes (${S.filter((s) => s.j === 'IN').length} central), states ${states.join(' ') || '-'}`);
}
