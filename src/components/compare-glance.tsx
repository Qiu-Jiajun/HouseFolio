import type { CSSProperties } from "react";
import { comparisonGlanceCopy as copy, dimensionalCopy, keytagCopy, zhCN } from "@/content/zh-cn";
import type { ComparisonInput } from "@/lib/algorithm/comparison";
import { formatSignedDelta, type computeBaselineComparison } from "@/lib/compare/decision-deltas";
import type { ListingTag } from "@/lib/keytag/tag-numbers";
import type { comparisonResearch } from "./listing-research-panel";
import { KeyTag } from "./ui/key-tag";

export function deltaTone(delta: number, lowerIsBetter = true) {
  if (delta === 0) return "neutral";
  return (delta < 0) === lowerIsBetter ? "better" : "worse";
}

function amount(n: number | undefined) {
  return n === undefined ? keytagCopy.pending : keytagCopy.yuan(Math.round(n));
}

export function CompareGlance({ models, tags, deltas, research, onSelect }: {
  models: ComparisonInput[];
  tags: ReadonlyMap<string, ListingTag>;
  deltas: ReturnType<typeof computeBaselineComparison>;
  research: ReturnType<typeof comparisonResearch>;
  onSelect: (id: string) => void;
}) {
  return <div className="hf-compare-glance" role="group" aria-label={copy.switch}>
    <div className="hf-glance-head">
      <span>{keytagCopy.columns.tag}</span><span>{keytagCopy.columns.real}</span>
      <span>{copy.first}</span><span>{keytagCopy.columns.commute}</span>
    </div>
    {models.map(model => {
      const tag = tags.get(model.listingId)!;
      const result = deltas.get(model.listingId)!;
      const active = result.isBaseline;
      const delta = result.effectiveMonthlyDelta;
      return <button type="button" className="hf-glance-row" key={model.listingId}
        style={{ "--tag-color": `var(--tag-${tag.color})` } as CSSProperties}
        aria-pressed={active} onClick={() => onSelect(model.listingId)}>
        <span><KeyTag small tag={tag} /></span>
        <span><b>{amount(model.effectiveMonthlyCost)}</b>
          {active ? <small>{dimensionalCopy.baseline}</small> : delta !== undefined &&
            <small className="hf-delta" data-tone={deltaTone(delta)}>{formatSignedDelta(delta, "", true)}</small>}
        </span>
        <span>{amount(model.fullInitialCashflow ?? model.initialCashflow)}</span>
        <span>{model.commuteMinutes === undefined ? keytagCopy.pending : model.commuteMinutes + zhCN.common.minute}
          {model.commuteSource && <small>{zhCN.listingCard.commuteSource[model.commuteSource]}</small>}
        </span>
        <span className="hf-glance-progress"><span className="truncate">{model.title}</span>{research.get(model.listingId)?.progress}</span>
      </button>;
    })}
    <p>{copy.switch}</p>
  </div>;
}
