import { quoteCopy as copy } from "@/content/zh-cn";
import { computeQuoteImpact, detectBudgetBasisDivergence } from "@/lib/algorithm/quote-impact";
import type { UserDecisionPreferences } from "@/lib/core/decision-types";
import type { ImportPreview } from "@/lib/intake/bundle-merge";

function difference(value?: number) {
  if (value === undefined) return copy.notComparable;
  return (value > 0 ? "+" : value < 0 ? "−" : "") + "¥" + Math.abs(value).toLocaleString("zh-CN");
}

export function QuoteImpact({ row, preferences }: { row: ImportPreview[number]; preferences: UserDecisionPreferences }) {
  if (row.action === "skip") return null;
  const impact = row.action === "merge" && row.match && row.change
    ? computeQuoteImpact(row.match.target, row.listing, preferences) : undefined;
  const budget = detectBudgetBasisDivergence(row.listing, preferences);
  if (!impact?.hasMeaningfulChange && !budget) return null;
  return <div className="hf-quote-notes">
    {impact?.hasMeaningfulChange && <div className="hf-quote-impact" data-warn={impact.isReversal}>
      <strong>{impact.isReversal ? copy.reversal : copy.change}</strong>
      <div className="flex flex-wrap gap-x-4 tabular-nums">
        <span>{copy.net} {difference(impact.netMonthlyDelta)}</span>
        {(impact.isReversal || impact.effectiveMonthlyDelta !== impact.netMonthlyDelta) &&
          <span>{copy.base} {difference(impact.effectiveMonthlyDelta)}</span>}
        <span>{copy.upfront} {difference(impact.fullInitialCashflowDelta)}</span>
        <small className="self-center">{copy.estimate}</small>
      </div>
    </div>}
    {budget && <p className="hf-muted" data-private="">{copy.budget(budget)}</p>}
  </div>;
}
