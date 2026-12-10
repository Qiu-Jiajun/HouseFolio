import type { LbsCoordinate } from "@/lib/lbs/provider";
import type { MapLocationRef } from "@/types/map-location";

export function calculateHaversineKm(a: LbsCoordinate, b: LbsCoordinate): number {
  const rad = Math.PI / 180;
  const h = Math.sin((b.latitude - a.latitude) * rad / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin((b.longitude - a.longitude) * rad / 2) ** 2;
  return Math.round(6371 * 20 * Math.asin(Math.sqrt(Math.min(1, h)))) / 10;
}

export function computeDualAnchorCorridor(a: MapLocationRef, b: MapLocationRef) {
  const distanceKm = calculateHaversineKm(a, b);
  return { midpoint: { latitude: (a.latitude + b.latitude) / 2, longitude: (a.longitude + b.longitude) / 2 },
    distanceKm, recommendedRadiusMeters: distanceKm >= 10 ? 1000 : 500 };
}

export type IntersectionStatus = "intersection" | "single_only" | "outside" | "uncalculated";
const rank: Record<IntersectionStatus, number> = { intersection: 0, single_only: 1, outside: 2, uncalculated: 3 };

export function evaluateDualCommuteIntersection<T extends { minutesA?: number; minutesB?: number }>(
  items: T[], { limitA, limitB = limitA, hasAnchorB }: { limitA: number; limitB?: number; hasAnchorB: boolean },
) {
  return items.map(item => {
    const { minutesA: a, minutesB: b } = item;
    const excessA = a === undefined ? undefined : Math.max(0, a - limitA);
    const excessB = !hasAnchorB || b === undefined ? undefined : Math.max(0, b - limitB);
    let status: IntersectionStatus = "uncalculated";
    if (a !== undefined && (!hasAnchorB || b !== undefined)) {
      if (!excessA && !excessB) status = "intersection";
      else if (hasAnchorB && (!excessA || !excessB)) status = "single_only";
      else status = "outside";
    }
    const pair = hasAnchorB && a !== undefined && b !== undefined;
    return { ...item, status, excessA, excessB, balanceGap: pair ? Math.abs(a - b) : undefined,
      totalMinutes: pair ? a + b : hasAnchorB ? undefined : a };
  }).sort((a, b) => rank[a.status] - rank[b.status] || (a.balanceGap ?? 0) - (b.balanceGap ?? 0)
    || (a.totalMinutes ?? Infinity) - (b.totalMinutes ?? Infinity));
}
