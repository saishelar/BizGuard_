/**
 * MSME class from investment and turnover ranges, per the classification notified by the
 * Ministry of MSME (revised thresholds effective 1 April 2025, as we understand them):
 *   Micro:  investment up to ₹2.5 crore and turnover up to ₹10 crore
 *   Small:  investment up to ₹25 crore  and turnover up to ₹100 crore
 *   Medium: investment up to ₹125 crore and turnover up to ₹500 crore
 * VERIFY these figures at udyamregistration.gov.in before relying on them. The result is an
 * estimate shown to the user; their Udyam certificate is the authority.
 */
export const INVESTMENT_RANGES = ['lt_2_5cr', '2_5_25cr', '25_125cr', 'gt_125cr'] as const;
export const TURNOVER_RANGES = ['lt_10cr', '10_100cr', '100_500cr', 'gt_500cr'] as const;
const CLASSES = ['micro', 'small', 'medium', 'not_msme'] as const;
export type MsmeClass = (typeof CLASSES)[number];

/** An enterprise falls into the higher class if either measure exceeds the lower limit. */
export function msmeClass(
  investment: (typeof INVESTMENT_RANGES)[number] | null | undefined,
  turnover: (typeof TURNOVER_RANGES)[number] | null | undefined,
): MsmeClass | null {
  if (!investment || !turnover) return null;
  const level = Math.max(INVESTMENT_RANGES.indexOf(investment), TURNOVER_RANGES.indexOf(turnover));
  return CLASSES[level] ?? null;
}
