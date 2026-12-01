import type { Listing, ListingRentalFields, ListingSourcePlatform } from "./listing";
import type { MapLocationRef } from "./map-location";
import type { LbsProviderName } from "@/lib/lbs/provider";

export type IntakeFieldSource = "regex" | "ai" | "user";
export type IntakeCoreField = "rent" | "area" | "layout" | "communityQuery";
export type PiiType = "phone" | "contact" | "email" | "identity" | "door";
export type ListingIntakeDraft = ListingRentalFields & Partial<Pick<Listing, "title" | "sourceUrl" | "rent" | "area" | "layout" | "rentalType" | "district" | "addressHint" | "locationRef">> & {
  sourcePlatform: ListingSourcePlatform;
  communityQuery?: string;
  extraHighlights?: string[];
};
export interface LocalIntakeParseResult {
  draft: ListingIntakeDraft;
  redactedText: string;
  redactedPiiTypes: PiiType[];
  missingCoreFields: IntakeCoreField[];
  confidence: "high" | "medium" | "low";
  fieldSources: Partial<Record<keyof ListingIntakeDraft, IntakeFieldSource>>;
}
export interface ResolvePoiInput {
  query: string;
  districtHint?: string;
  city?: string;
  maxResults?: number;
}
export interface ResolvedPoiCandidate {
  poiId: string;
  name: string;
  district: string;
  address: string;
  locationRef?: MapLocationRef;
  matchConfidence: LocalIntakeParseResult["confidence"];
  isMock: boolean;
  provider: LbsProviderName;
}
export interface PoiResolveResponseBody {
  provider: LbsProviderName;
  isMock: boolean;
  candidates: ResolvedPoiCandidate[];
  recommendedIndex: number | null;
  message?: string;
}
