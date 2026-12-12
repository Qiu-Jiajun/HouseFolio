import type { IntersectionStatus } from "./commute-intersection";

type MapRow = { located: boolean; minutesA?: number; minutesB?: number; status: IntersectionStatus };
export type RentMapStatusSummary = {
  kind: "empty" | "unlocated" | "missing_anchor" | "uncalculated" | "partial_dual" | "zero_intersection" | "ready";
  totalVisible: number;
  locatedCount: number;
  calculatedCount: number;
  intersectionCount: number;
  partialDualCount: number;
  unlocatedCount: number;
};

export function buildRentMapStatusSummary({ rows, hasAnchor, dual }: {
  rows: readonly MapRow[]; hasAnchor: boolean; dual: boolean;
}): RentMapStatusSummary {
  const totalVisible = rows.length;
  const located = rows.filter(row => row.located);
  const locatedCount = located.length;
  const calculated = located.filter(row => row.minutesA !== undefined && (!dual || row.minutesB !== undefined));
  const calculatedCount = calculated.length;
  const intersectionCount = calculated.filter(row => row.status === "intersection").length;
  const partialDualCount = dual ? located.filter(row => (row.minutesA === undefined) !== (row.minutesB === undefined)).length : 0;
  const unlocatedCount = totalVisible - locatedCount;
  const kind = !totalVisible ? "empty" : !locatedCount ? "unlocated" : !hasAnchor ? "missing_anchor"
    : partialDualCount ? "partial_dual" : calculatedCount < locatedCount ? "uncalculated"
    : !intersectionCount ? "zero_intersection" : "ready";
  return { kind, totalVisible, locatedCount, calculatedCount, intersectionCount, partialDualCount, unlocatedCount };
}
