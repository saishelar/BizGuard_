import { describe, expect, it } from 'vitest';
import { dueSchemeReminders } from '../src/engine/reminders.js';
import { calendarEvents } from '../src/engine/renewals.js';
import { compareMatches, evaluateScheme, schemeProfile, yearsBetween, type SchemeCriterion } from '../src/engine/schemes.js';
import { schemeQuizSchema, updateTrackerSchema } from '../src/modules/schemes/schemes.schemas.js';

const c = (label: string, condition: SchemeCriterion['condition'], kind: SchemeCriterion['kind'] = 'REQUIRED', sort = 0): SchemeCriterion =>
  ({ label, condition, kind, failText: null, sort });

const inMH = c('In Maharashtra', { field: 'state_code', op: 'equals', value: 'MH' });
const age = c('Aged 18 to 45', { all: [{ field: 'founder_age', op: 'gte', value: 18 }, { field: 'founder_age', op: 'lte', value: 45 }] }, 'REQUIRED', 1);
const women = c('Women get more', { field: 'women_led', op: 'equals', value: true }, 'PREFERRED', 2);

describe('schemeProfile', () => {
  it('derives state, business age and education years', () => {
    const p = schemeProfile({ established_on: '2024-06-15', founder_education: 'class_10', social_category: 'sc' }, 'MH', '2026-06-14');
    expect(p.state_code).toBe('MH');
    expect(p.business_age_years).toBe(1);
    expect(p.founder_education_years).toBe(10);
    expect(p.social_category).toBe('sc');
  });

  it('treats "prefer not to say" and missing answers as unknown, not as a value', () => {
    const p = schemeProfile({ social_category: 'prefer_not' }, null, '2026-01-01');
    expect(p.social_category).toBeNull();
    expect(p.business_age_years).toBeNull();
    expect(p.founder_education_years).toBeNull();
  });

  it('counts whole years', () => {
    expect(yearsBetween('2020-03-01', '2026-02-28')).toBe(5);
    expect(yearsBetween('2020-03-01', '2026-03-01')).toBe(6);
  });
});

describe('evaluateScheme', () => {
  const state = { jurisdiction: 'MH' };

  it('says "may be eligible" only when every required criterion is met', () => {
    const e = evaluateScheme(state, [inMH, age, women], { state_code: 'MH', founder_age: 30, women_led: true });
    expect(e.result).toBe('MAY_BE_ELIGIBLE');
    expect(e.plusPoints).toBe(1);
    expect(e.criteria.map((x) => x.met)).toEqual([true, true, true]);
  });

  it('asks for missing answers instead of failing', () => {
    const e = evaluateScheme(state, [inMH, age], { state_code: 'MH' });
    expect(e.result).toBe('NEEDS_INFO');
    expect(e.missingFields).toEqual(['founder_age']);
  });

  it('a failed required criterion gives "not eligible on current answers"', () => {
    const e = evaluateScheme(state, [inMH, age], { state_code: 'MH', founder_age: 52 });
    expect(e.result).toBe('NOT_ELIGIBLE');
    expect(e.criteria[1]?.met).toBe(false);
  });

  it('a preferred criterion never blocks', () => {
    const e = evaluateScheme(state, [inMH, women], { state_code: 'MH', women_led: false });
    expect(e.result).toBe('MAY_BE_ELIGIBLE');
    expect(e.plusPoints).toBe(0);
  });

  it('marks another state\'s scheme as other state', () => {
    expect(evaluateScheme(state, [inMH, age], { state_code: 'KA', founder_age: 30 }).result).toBe('OTHER_STATE');
  });

  it('a central scheme with nothing checkable needs the user to read its eligibility', () => {
    expect(evaluateScheme({ jurisdiction: 'IN' }, [women], { women_led: true }).result).toBe('NEEDS_INFO');
  });

  it('sorts best matches first, own state before central', () => {
    const rows = [
      { code: 'A', result: 'NOT_ELIGIBLE' as const, plusPoints: 0, level: 'CENTRAL', sort: 1 },
      { code: 'B', result: 'MAY_BE_ELIGIBLE' as const, plusPoints: 0, level: 'CENTRAL', sort: 2 },
      { code: 'C', result: 'MAY_BE_ELIGIBLE' as const, plusPoints: 0, level: 'STATE', sort: 3 },
      { code: 'D', result: 'NEEDS_INFO' as const, plusPoints: 2, level: 'CENTRAL', sort: 4 },
    ];
    expect(rows.sort(compareMatches).map((r) => r.code)).toEqual(['C', 'B', 'D', 'A']);
  });
});

describe('scheme dates', () => {
  const row = { orgSchemeId: 3, orgId: 7, schemeCode: 'PMEGP', name: 'PMEGP', status: 'PREPARING', nextDate: '2027-01-08', label: 'Application deadline' };

  it('reminds 7 days and 1 day before, once per window', () => {
    expect(dueSchemeReminders([row], '2027-01-01')).toHaveLength(1);
    expect(dueSchemeReminders([row], '2027-01-01')[0]?.dedupeKey).toBe('sch:3:2027-01-08:7');
    expect(dueSchemeReminders([row], '2027-01-07')[0]?.dedupeKey).toBe('sch:3:2027-01-08:1');
    expect(dueSchemeReminders([row], '2026-12-20')).toHaveLength(0);
  });

  it('stays quiet for finished applications and past dates', () => {
    expect(dueSchemeReminders([{ ...row, status: 'SANCTIONED' }], '2027-01-07')).toHaveLength(0);
    expect(dueSchemeReminders([row], '2027-01-09')).toHaveLength(0);
  });

  it('shows on the calendar', () => {
    const ev = calendarEvents({ licences: [], documents: [], tasks: [], schemes: [row] }, '2027-01-01', '2027-01-31', '2027-01-01');
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ kind: 'SCHEME_DATE', link: '/app/schemes/s/PMEGP' });
  });
});

describe('scheme inputs', () => {
  const blank = {
    founderAge: null, founderEducation: null, firstGeneration: null, exServiceman: null, pwdOwner: null, minorityOwner: null, areaType: null,
    projectCostLakh: null, familyIncomeLakh: null, fundingPurpose: [], traditionalArtisan: null, priorGovtSubsidy: null, womenLed: null,
    socialCategory: null, setupStage: null,
  };

  it('accepts an all-empty quiz (every question is optional)', () => {
    expect(schemeQuizSchema.safeParse(blank).success).toBe(true);
  });

  it('rejects unknown fields and out-of-range answers', () => {
    expect(schemeQuizSchema.safeParse({ ...blank, isAdmin: true }).success).toBe(false);
    expect(schemeQuizSchema.safeParse({ ...blank, founderAge: 7 }).success).toBe(false);
    expect(schemeQuizSchema.safeParse({ ...blank, fundingPurpose: ['crypto'] }).success).toBe(false);
  });

  it('tracker updates are strict', () => {
    expect(updateTrackerSchema.safeParse({ status: 'APPLIED', appliedOn: '2027-01-02' }).success).toBe(true);
    expect(updateTrackerSchema.safeParse({ status: 'APPROVED' }).success).toBe(false);
    expect(updateTrackerSchema.safeParse({ orgId: 9 }).success).toBe(false);
  });
});

describe('seeded scheme criteria', () => {
  it('every condition parses and uses only known fields', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const { conditionSchema } = await import('../src/engine/licensing.js');
    const { SCHEME_FIELD_LABELS } = await import('../src/engine/schemes.js');
    const dir = new URL('../../supabase/migrations/', import.meta.url);
    const files = readdirSync(dir).filter((f) => /_scheme_content.*\.sql$/.test(f));
    expect(files.length).toBeGreaterThan(1);
    const sql = files.map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
    const trees = [...sql.matchAll(/'(\{[^']*\})'::jsonb/g)].map((m) => JSON.parse(m[1] as string));
    expect(trees.length).toBeGreaterThan(80);
    const fields = new Set<string>();
    const walk = (n: Record<string, unknown>): void => {
      if (Array.isArray(n.all)) n.all.forEach(walk); else if (Array.isArray(n.any)) n.any.forEach(walk);
      else if (n.not) walk(n.not as Record<string, unknown>); else fields.add(n.field as string);
    };
    for (const t of trees) { expect(conditionSchema.safeParse(t).success).toBe(true); walk(t); }
    expect([...fields].filter((f) => !(f in SCHEME_FIELD_LABELS))).toEqual([]);
  });
});
