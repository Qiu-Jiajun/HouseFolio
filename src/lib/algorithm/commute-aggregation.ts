import type { StoredCommuteResult } from "@/types/commute-result";
import type { WorkLocation } from "@/types/work-location";

export type CommuteAggregationMode = "single_primary" | "dual_max" | "dual_sum";

export type AggregatedCommute = {
  mode: CommuteAggregationMode;
  minutes?: number;
  scoreMinutes?: number;
  anchors: { anchorId?: string; anchorName: string; durationMinutes: number; walkingDistanceMeters?: number; transitCostYuan?: number }[];
  representative?: StoredCommuteResult;
};

export function aggregateCommute(
  results: readonly StoredCommuteResult[],
  workLocations: readonly Pick<WorkLocation, "id" | "name">[],
  preferences: { commuteAggregationMode?: CommuteAggregationMode; primaryAnchorId?: string } = {},
): AggregatedCommute {
  const mode = workLocations.length === 1 ? "single_primary" : preferences.commuteAggregationMode ?? "single_primary";
  const transit = results.filter(row => row.mode === "transit" && Number.isFinite(row.durationMinutes) && row.durationMinutes >= 0);
  // Historical caches may only carry an anchor name. Prefer the stable ID when available.
  const ordered: (StoredCommuteResult | undefined)[] = workLocations.length ? workLocations.map(work => {
    const result = transit.find(row => row.anchorId === work.id)
      ?? transit.find(row => !row.anchorId && row.anchorName === work.name);
    return result && { ...result, anchorId: work.id, anchorName: work.name };
  }) : transit;
  const valid = ordered.filter((row): row is StoredCommuteResult => row !== undefined);
  const anchors = valid.map(({ anchorId, anchorName, durationMinutes, walkingDistanceMeters, transitCostYuan }) =>
    ({ anchorId, anchorName, durationMinutes, walkingDistanceMeters, transitCostYuan }));
  if (!valid.length) return { mode, anchors };

  if (mode === "dual_sum") {
    const pair = ordered.slice(0, 2);
    if (pair.length !== 2 || !pair[0] || !pair[1]) return { mode, anchors };
    const minutes = pair[0].durationMinutes + pair[1].durationMinutes;
    return { mode, minutes, scoreMinutes: minutes / pair.length, anchors };
  }
  const representative = mode === "dual_max"
    ? valid.reduce((longest, row) => row.durationMinutes > longest.durationMinutes ? row : longest)
    : valid.find(row => preferences.primaryAnchorId && row.anchorId === preferences.primaryAnchorId)
      ?? valid.reduce((shortest, row) => row.durationMinutes < shortest.durationMinutes ? row : shortest);
  return { mode, minutes: representative.durationMinutes, scoreMinutes: representative.durationMinutes, representative, anchors };
}

export function getAggregatedTransitDetails({ mode, representative, anchors, minutes }: AggregatedCommute) {
  if (mode !== "dual_sum") {
    if (!representative) return undefined;
    const { walkingDistanceMeters, transferCount, transitCostYuan } = representative;
    return { walkingDistanceMeters, transferCount, transitCostYuan };
  }
  if (minutes === undefined) return undefined;
  const [first, second] = anchors;
  const walks = [first.walkingDistanceMeters, second.walkingDistanceMeters]
    .filter((n): n is number => n !== undefined && Number.isFinite(n) && n >= 0);
  const a = first.transitCostYuan, b = second.transitCostYuan;
  return {
    walkingDistanceMeters: walks.length ? Math.max(...walks) : undefined,
    transitCostYuan: a !== undefined && b !== undefined && Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b >= 0 ? a + b : undefined,
  };
}
