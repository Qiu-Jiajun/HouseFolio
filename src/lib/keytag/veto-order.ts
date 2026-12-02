import type { VetoViolation } from "@/lib/algorithm/veto";

export type VetoCode = VetoViolation["code"];

/** C3 fixed priority: 超预算 > 商水商电 / 隔断转租 > 通勤超限 > 无电梯. Lower = more severe. */
export const VETO_PRIORITY: Record<VetoCode, number> = { budget: 1, utilities: 2, sublease: 2, commute: 3, elevator: 4 };

/** Stable: ties keep RC1's evaluateListingVeto push order. Does not mutate input. */
export function sortVetoReasons<T extends { code: VetoCode }>(reasons: readonly T[]): T[] {
  return reasons
    .map((reason, index) => ({ reason, index }))
    .sort((a, b) => VETO_PRIORITY[a.reason.code] - VETO_PRIORITY[b.reason.code] || a.index - b.index)
    .map((x) => x.reason);
}

/** Card display: one top warning + static 「另有 N 项」 count (no expandable layer). */
export function cardVetoSummary<T>(sortedLabels: readonly T[]): { top: T | undefined; more: number } {
  return { top: sortedLabels[0], more: Math.max(0, sortedLabels.length - 1) };
}
