/**
 * Readiness scoring (documentation pack, section 10).
 *
 *   Readiness % = sum(w_i * e_i) / sum(w_i) * 100
 *
 * w = requirement weight (Critical 3, High 2, Medium 1)
 * e = evidence score (Verified 1.0, Submitted 0.7, Partial 0.4, Missing 0, Expired 0)
 */

export const EVIDENCE_STATUSES = ['MISSING', 'PARTIAL', 'SUBMITTED', 'VERIFIED', 'EXPIRED'] as const;
export type EvidenceStatus = (typeof EVIDENCE_STATUSES)[number];

export const EVIDENCE_SCORE: Record<EvidenceStatus, number> = {
  VERIFIED: 1.0,
  SUBMITTED: 0.7,
  PARTIAL: 0.4,
  MISSING: 0,
  EXPIRED: 0,
};

export const WEIGHT_LABEL: Record<number, string> = { 3: 'Critical', 2: 'High', 1: 'Medium' };

export interface ScoredRequirement {
  requirementId: number;
  title?: string;
  weight: number;
  status: EvidenceStatus;
}

export interface ReadinessResult {
  /** 0-100, rounded to one decimal place; null when there are no requirements to score. */
  score: number | null;
  achieved: number;
  totalWeight: number;
}

/** Evidence past its expiry date counts as Expired, whatever status was stored. */
export function effectiveStatus(status: EvidenceStatus, expiryDate: string | null | undefined, today: string): EvidenceStatus {
  if (expiryDate && expiryDate < today) return 'EXPIRED';
  return status;
}

function round(n: number, places: number): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

export function computeReadiness(items: readonly ScoredRequirement[]): ReadinessResult {
  let achieved = 0;
  let totalWeight = 0;
  for (const item of items) {
    achieved += item.weight * EVIDENCE_SCORE[item.status];
    totalWeight += item.weight;
  }
  return {
    score: totalWeight === 0 ? null : round((achieved / totalWeight) * 100, 1),
    achieved: round(achieved, 2),
    totalWeight,
  };
}

export interface Gap extends ScoredRequirement {
  /** Weight not yet earned: w * (1 - e). Bigger means fix it sooner. */
  shortfall: number;
}

/** Requirements not fully backed by verified evidence, biggest shortfall first. */
export function findGaps(items: readonly ScoredRequirement[]): Gap[] {
  return items
    .map((item) => ({ ...item, shortfall: round(item.weight * (1 - EVIDENCE_SCORE[item.status]), 2) }))
    .filter((g) => g.shortfall > 0)
    .sort((a, b) => b.shortfall - a.shortfall || b.weight - a.weight || a.requirementId - b.requirementId);
}
