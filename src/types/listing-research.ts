import type { Listing } from "./listing";

export const CORE_EVIDENCE_FIELDS = [
  "utilityType", "totalMonthlyFees", "area", "ownershipType",
  "commute", "renovationAir", "hasElevator", "registrationSupport",
] as const;
export type CoreEvidenceField = typeof CORE_EVIDENCE_FIELDS[number];
export const EVIDENCE_LEVELS = ["L0", "L1", "L2", "L3"] as const;
export type EvidenceLevel = typeof EVIDENCE_LEVELS[number];
export type FieldEvidenceEntry = { level: EvidenceLevel; updatedAt: string };

export type ExternalCommuteRoute = {
  anchorName?: string;
  summary: string;
  durationMinutes: number;
  walkingDistanceMeters?: number;
  transitCostYuan?: number;
  transferCount?: number;
  mode?: "transit" | "walking" | "cycling" | "driving";
  sourceNote?: string;
  measuredAt?: string;
};

export const PRECHECK_KINDS = ["risk", "question", "bargain", "tradeoff", "clue"] as const;
export type PrecheckAnnotation = {
  modelLabel?: string;
  kind?: typeof PRECHECK_KINDS[number];
  suggestedQuestion?: string;
  references?: string[];
  collapsed?: boolean;
  id: string;
  source: "import" | "external-ai" | "user";
  severity: "info" | "warn" | "risk";
  category?: "lighting" | "photo_authenticity" | "fee" | "commute" | "safety" | "other";
  title: string;
  detail: string;
  createdAt: string;
};

export const CLAIM_FIELDS = [
  "rent", "agencyFeeMonths", "serviceFeeMonthly", "propertyFeeMonthly", "heatingFeeAnnual",
  "miscUpfrontFees", "freeRentDays", "leaseMonths", "utilityType", "paymentCycle", "heatingType",
] as const;
export type PriceClaims = Pick<Listing, typeof CLAIM_FIELDS[number]>;
export type PriceAndClaimSnapshot = {
  previousAt: string;
  changedAt: string;
  before: PriceClaims;
  after: PriceClaims;
};

export type ListingResearchRecord = {
  listingId: string;
  externalId?: string;
  sourceLabel?: string;
  lastImportedAt?: string;
  surroundingNotes?: string;
  externalCommute?: ExternalCommuteRoute[];
  precheckAnnotations?: PrecheckAnnotation[];
  fieldEvidence?: Partial<Record<CoreEvidenceField, FieldEvidenceEntry>>;
  priceAndClaimHistory?: PriceAndClaimSnapshot[];
};
