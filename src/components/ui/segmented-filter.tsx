import { keytagCopy as copy } from "@/content/zh-cn";

export type PortfolioSegment = keyof typeof copy.segments;

export function SegmentedFilter({ value, counts, onChange }: {
  value: PortfolioSegment; counts: Record<PortfolioSegment, number>; onChange: (v: PortfolioSegment) => void;
}) {
  return <div className="kt-segments" role="group" aria-label={copy.segment}>
    {(Object.keys(copy.segments) as PortfolioSegment[]).map(key => <button type="button" key={key}
      aria-pressed={value === key} onClick={() => onChange(key)}>{copy.segments[key]} <small>{counts[key]}</small></button>)}
  </div>;
}
