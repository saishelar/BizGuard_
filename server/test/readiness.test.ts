import { describe, expect, it } from 'vitest';
import { computeReadiness, effectiveStatus, findGaps, type ScoredRequirement } from '../src/engine/readiness.js';

// The worked example in documentation pack section 10.
const worked: ScoredRequirement[] = [
  { requirementId: 1, title: 'Privacy notice', weight: 3, status: 'VERIFIED' },
  { requirementId: 2, title: 'Data correction and deletion procedure', weight: 2, status: 'MISSING' },
  { requirementId: 3, title: 'Breach response procedure', weight: 3, status: 'PARTIAL' },
  { requirementId: 4, title: 'Consent record', weight: 2, status: 'SUBMITTED' },
];

describe('readiness score', () => {
  it('T10: the worked example gives 56%', () => {
    expect(computeReadiness(worked)).toEqual({ score: 56, achieved: 5.6, totalWeight: 10 });
  });

  it('T10: the missing procedure is the first gap', () => {
    const gaps = findGaps(worked);
    expect(gaps[0]?.title).toBe('Data correction and deletion procedure');
    expect(gaps.map((g) => g.requirementId)).toEqual([2, 3, 4]); // verified item is not a gap
  });

  it('T11: expired evidence counts as 0', () => {
    const allExpired = worked.map((w) => ({ ...w, status: 'EXPIRED' as const }));
    expect(computeReadiness(allExpired).score).toBe(0);
  });

  it('T11: evidence past its expiry date is treated as expired', () => {
    expect(effectiveStatus('VERIFIED', '2026-11-30', '2026-12-02')).toBe('EXPIRED');
    expect(effectiveStatus('VERIFIED', '2026-12-02', '2026-12-02')).toBe('VERIFIED');
    expect(effectiveStatus('SUBMITTED', null, '2026-12-02')).toBe('SUBMITTED');
  });

  it('no requirements gives no score rather than 0 or NaN', () => {
    expect(computeReadiness([]).score).toBeNull();
  });

  it('everything verified gives 100', () => {
    expect(computeReadiness(worked.map((w) => ({ ...w, status: 'VERIFIED' as const }))).score).toBe(100);
  });
});
