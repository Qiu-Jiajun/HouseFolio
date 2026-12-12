import type { ResolvePoiInput, PoiResolveResponseBody } from "@/types/listing-intake";
export type LbsProviderName = "mock" | "amap";

export type LbsTravelMode = "walking" | "cycling" | "transit" | "driving";

export type LbsAddressPrecision =
  | "city"
  | "district"
  | "business_area"
  | "poi"
  | "school_area"
  | "community"
  | "exact"
  | "unknown";

export type PoiCategory =
  | "subway"
  | "bus_stop"
  | "convenience_store"
  | "restaurant"
  | "supermarket"
  | "hospital"
  | "park"
  | "school"
  | "elevated_road"
  | "railway"
  | "construction"
  | "nightlife_market";

export const radarAmenities = ["subway", "bus_stop", "convenience_store", "supermarket", "restaurant", "hospital", "park"] as const;
export const radarNuisances = ["elevated_road", "railway", "construction", "nightlife_market"] as const;

export function validRadarCoordinate(value: unknown): value is LbsCoordinate {
  if (!value || typeof value !== "object" || !("latitude" in value) || !("longitude" in value)) return false;
  return typeof value.latitude === "number" && Math.abs(value.latitude) <= 90
    && typeof value.longitude === "number" && Math.abs(value.longitude) <= 180;
}

export interface LbsCoordinate {
  latitude: number;
  longitude: number;
}

export interface GeocodeAddressInput {
  addressHint: string;
  city?: string;
  precision?: LbsAddressPrecision;
}

export interface GeocodeAddressResult {
  provider: LbsProviderName;
  isMock: boolean;
  addressHint: string;
  formattedAddress: string;
  precision: LbsAddressPrecision;
  coordinate: LbsCoordinate;
  confidence: number;
}

export interface SuggestLocationsInput {
  keywords: string;
  city?: string;
  cityLimit?: boolean;
  maxResults?: number;
}

export interface LocationSuggestion {
  id: string;
  name: string;
  district: string;
  address: string;
}

export interface SuggestLocationsResult {
  provider: LbsProviderName;
  isMock: boolean;
  suggestions: LocationSuggestion[];
}

export interface CalculateCommuteInput {
  departureTime?: string;
  origin: LbsCoordinate;
  destination: LbsCoordinate;
  mode: LbsTravelMode;
  city?: string;
  destinationCity?: string;
  anchorName?: string;
  listingId?: string;
}

export interface TransitDetails {
  walkingDistanceMeters?: number;
  transferCount?: number;
  transitCostYuan?: number;
}

export interface CalculateCommuteResult extends TransitDetails {
  provider: LbsProviderName;
  isMock: boolean;
  mode: LbsTravelMode;
  durationMinutes: number;
  distanceMeters: number;
  summary: string;
}

export interface SearchNearbyPoiInput {
  center: LbsCoordinate;
  radiusMeters?: number;
  categories?: PoiCategory[];
}

export interface PoiCategorySummary {
  category: PoiCategory;
  count: number;
  score: number;
  nearestMeters?: number;
  nearestName?: string;
}

export interface PoiRadarResponse {
  provider: LbsProviderName;
  isMock: boolean;
  radiusMeters: number;
  amenities: Omit<PoiCategorySummary, "score">[];
  nuisances: Omit<PoiCategorySummary, "score">[];
}

export interface SearchNearbyPoiResult {
  provider: LbsProviderName;
  isMock: boolean;
  radiusMeters: number;
  categories: PoiCategorySummary[];
  lifeCircleScore: number;
}

export interface LbsProvider {
  name: LbsProviderName;
  geocodeAddress(input: GeocodeAddressInput): Promise<GeocodeAddressResult>;
  resolveLocationCandidates(input: ResolvePoiInput): Promise<PoiResolveResponseBody>;
  suggestLocations(input: SuggestLocationsInput): Promise<SuggestLocationsResult>;
  calculateCommute(input: CalculateCommuteInput): Promise<CalculateCommuteResult>;
  searchNearbyPoi(input: SearchNearbyPoiInput): Promise<SearchNearbyPoiResult>;
}
