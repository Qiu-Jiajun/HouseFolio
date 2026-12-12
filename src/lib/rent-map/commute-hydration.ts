import type { LbsCoordinate } from "@/lib/lbs/provider";
import type { StoredCommuteResult } from "@/types/commute-result";
import type { Listing } from "@/types/listing";
import { isMapLocationRef } from "@/types/map-location";
import type { MapCommute, MapTravelMode } from "@/types/rent-map";
import type { WorkLocation } from "@/types/work-location";

export const MAP_MARKER_ZINDEX = { listing: 100, intersection: 120, midpoint: 160, selected: 200, anchor: 260 } as const;

export function resolveDefaultAnchorLimit(preferredLimit?: number) {
  return preferredLimit !== undefined && Number.isInteger(preferredLimit) && preferredLimit >= 1 && preferredLimit <= 240
    ? preferredLimit : 45;
}

export function resolveMapLimitOptions(preferredLimit?: number): number[] {
  return [...new Set([30, 45, 60, 90, resolveDefaultAnchorLimit(preferredLimit)])].sort((a, b) => a - b);
}

export function buildMapRouteKey(city: string, origin: LbsCoordinate, destination: LbsCoordinate, mode: MapTravelMode, time: string) {
  return [city, origin.longitude, origin.latitude, destination.longitude, destination.latitude,
    mode, mode === "transit" ? time : ""].join("|");
}

export function hydrateMapRoutesFromStore({ city, listings, workLocations, anchors, storedResults }: {
  city: string;
  listings: Pick<Listing, "id" | "locationRef">[];
  workLocations: Pick<WorkLocation, "id" | "name" | "locationRef">[];
  anchors: Record<"A" | "B", { id: string; mode: MapTravelMode; time: string }>;
  storedResults: StoredCommuteResult[];
}): Record<string, MapCommute> {
  const routes: Record<string, MapCommute> = {};
  for (const anchor of Object.values(anchors)) {
    const work = workLocations.find(item => item.id === anchor.id);
    if (!work || !isMapLocationRef(work.locationRef)) continue;
    const matches = storedResults.filter(r => r.mode === anchor.mode && (r.anchorId === work.id || r.anchorName === work.name));
    for (const listing of listings) {
      if (!isMapLocationRef(listing.locationRef)) continue;
      const result = matches.find(r => r.listingId === listing.id && r.anchorId === work.id)
        ?? matches.find(r => r.listingId === listing.id);
      if (!result) continue;
      const key = buildMapRouteKey(city, listing.locationRef, work.locationRef, anchor.mode, anchor.time);
      routes[key] = { state: "ready", durationMinutes: result.durationMinutes, isMock: result.isMock };
    }
  }
  return routes;
}
