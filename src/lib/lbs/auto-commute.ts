import { byokHeaders, getByokCredentials } from "@/lib/local-store/byok-credentials";
import { getDefaultCommuteDepartureTime, getSelectedCityCode } from "@/lib/local-store/user-preferences";
import type { Listing } from "@/types/listing";
import type { WorkLocation } from "@/types/work-location";
import type { SaveCommuteResultInput } from "@/types/commute-result";
import type { TransitCommuteResponseBody } from "@/types/transit-commute-route";
import { loadLocalListings } from "@/lib/local-store/listings";
import { loadWorkLocations } from "@/lib/local-store/work-locations";
import { getCommuteResultsForListing, upsertCommuteResult } from "@/lib/local-store/commute-results";

type Origin = Pick<Listing, "addressHint" | "district" | "locationRef">;
type Anchor = Pick<WorkLocation, "id" | "name" | "locationRef" | "addressHint">;
const inFlightKeys = new Set<string>();
let serviceUnavailableInSession = false;
function publicAnchor({id,name,addressHint,locationRef}: Anchor) {
  return {id,name,addressHint,locationRef};
}
export function commutePreviewKey(origin: Origin, anchors: Anchor[], city = getSelectedCityCode(), departureTime = getDefaultCommuteDepartureTime()) {
  return JSON.stringify([city, departureTime, origin.addressHint, origin.district, origin.locationRef, anchors.slice(0,3).map(publicAnchor)]);
}
export async function previewTransitCommute({addressHint,district,locationRef,workLocations,city,signal}: Origin & {
  workLocations: Anchor[]; city?: string; signal?: AbortSignal;
}): Promise<SaveCommuteResultInput[]> {
  if ((serviceUnavailableInSession && !getByokCredentials().amapWebKey) || !workLocations.length || !(addressHint || locationRef)) return [];
  const res = await fetch("/api/lbs/commute/transit", {
    method: "POST", signal, mode: "same-origin", redirect: "error", headers: byokHeaders("amap"),
    body: JSON.stringify({listing: {id:"intake-preview", title:"通勤", addressHint: addressHint || locationRef?.label, district, locationRef},
      workLocations: workLocations.slice(0,3).map(publicAnchor), city: city ?? getSelectedCityCode(), mode:"transit", departureTime: getDefaultCommuteDepartureTime()}),
  });
  if (res.status === 503) serviceUnavailableInSession = true;
  if (!res.ok) return [];
  const data: TransitCommuteResponseBody = await res.json();
  return data.results;
}
export async function ensureAutoTransitCommuteForListing(listing: Origin & Pick<Listing,"id">, options?: {city?:string}) {
  const selectedCity = getSelectedCityCode();
  const city = options?.city ?? selectedCity;
  const cached = getCommuteResultsForListing(listing.id);
  const anchors = loadWorkLocations().slice(0,3).filter(a => !cached.some(r => r.mode === "transit" && r.anchorId === a.id));
  const departureTime = getDefaultCommuteDepartureTime();
  const key = listing.id + commutePreviewKey(listing, anchors, city, departureTime);
  if (getByokCredentials().amapWebKey || serviceUnavailableInSession || !(listing.addressHint || listing.locationRef) || !anchors.length || inFlightKeys.has(key))
    return {status:"skipped"} as const;
  inFlightKeys.add(key);
  try {
    const results = await previewTransitCommute({...listing, workLocations: anchors, city});
    const current = loadLocalListings().find(item => item.id === listing.id);
    const currentAnchors = loadWorkLocations();
    if (getDefaultCommuteDepartureTime() !== departureTime || getSelectedCityCode() !== selectedCity || !current || commutePreviewKey(current, []) !== commutePreviewKey(listing, [])) return {status:"skipped"} as const;
    for (const result of results) {
      const previous = anchors.find(a => a.id === result.anchorId);
      const latest = currentAnchors.find(a => a.id === result.anchorId);
      if (previous && latest && commutePreviewKey(current,[previous]) === commutePreviewKey(current,[latest]))
        upsertCommuteResult({...result, listingId: listing.id});
    }
    return {status:results.length ? "saved" : "skipped"} as const;
  } catch {
    return {status:"skipped"} as const;
  } finally {
    inFlightKeys.delete(key);
  }
}

export type IntakePreview = {key: string; results: SaveCommuteResultInput[]};

// The listing has already been saved. A missing route or full cache must never undo that success.
export function cacheOrStartCommute(listing: Listing, preview?: IntakePreview) {
  try {
    const anchors = loadWorkLocations().slice(0,3);
    const results = preview?.key === commutePreviewKey(listing,anchors) ? preview.results : [];
    for (const result of results) upsertCommuteResult({...result,listingId:listing.id});
    if (results.length < anchors.length) void ensureAutoTransitCommuteForListing(listing).catch(()=>{});
    return results.length;
  } catch {
    return 0;
  }
}
