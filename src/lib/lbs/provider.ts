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
  | "school";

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
