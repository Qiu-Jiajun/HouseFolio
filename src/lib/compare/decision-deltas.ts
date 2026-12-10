import { dimensionalCopy } from "@/content/zh-cn";
import type { ComparisonInput } from "@/lib/algorithm/comparison";

export function formatSignedDelta(delta: number, unit: string, isCurrency = false) {
  const value = Math.round(delta * 100) / 100;
  if (!value) return dimensionalCopy.equal;
  return (value > 0 ? "+" : "-") + (isCurrency ? "¥" : "") + Math.abs(value).toLocaleString("zh-CN") + unit;
}

export function computeBaselineComparison(models: readonly ComparisonInput[], baselineId: string) {
  const base = models.find(m => m.listingId === baselineId);
  function diff(value?: number, ref?: number) {
    return value === undefined || ref === undefined ? undefined : Math.round((value - ref) * 100) / 100;
  }
  return new Map(models.map(m => [m.listingId, {
    isBaseline: m.listingId === baselineId,
    ...(m.netOutOfPocketMonthly !== undefined && base?.netOutOfPocketMonthly !== undefined && {
      netOutOfPocketDelta: diff(m.netOutOfPocketMonthly, base.netOutOfPocketMonthly),
    }),
    effectiveMonthlyDelta: diff(m.effectiveMonthlyCost, base?.effectiveMonthlyCost),
    allInMonthlyDelta: diff(m.allInMonthlyCost, base?.allInMonthlyCost),
    initialCashflowDelta: diff(m.initialCashflow, base?.initialCashflow),
    commuteMinutesDelta: diff(m.commuteMinutes, base?.commuteMinutes),
    areaSqmDelta: diff(m.areaSqm, base?.areaSqm),
  }]));
}
