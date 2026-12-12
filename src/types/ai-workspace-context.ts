import type { UnverifiedGap } from "@/lib/evidence/unverified-gaps";
import type { RedactCategory } from "@/lib/privacy/ai-out-redact";
import type { Listing } from "./listing";
import type { CoreEvidenceField, EvidenceLevel, ExternalCommuteRoute, PrecheckAnnotation } from "./listing-research";

export type AiDecisionEntry = {
  factSheet: Pick<Listing, "rent" | "area" | "district" | "layout" | "rentalType" | "orientation" | "hasElevator" |
    "ownershipType" | "utilityType" | "registrationSupport" | "heatingType" | "paymentCycle" | "leaseMonths" |
    "agencyFeeMonths" | "serviceFeeMonthly" | "propertyFeeMonthly" | "heatingFeeAnnual" | "miscUpfrontFees" |
    "freeRentDays" | "commuteMinutes" | "commuteSource" | "vetoReasons"> & {
    tagNo: string;
    effectiveMonthlyCost: number | null;
    netOutOfPocketMonthly: number | null;
    fullInitialCashflow: number | null;
    rentPerSqm: number | null;
    externalCommute: Pick<ExternalCommuteRoute, "summary" | "durationMinutes" | "walkingDistanceMeters" |
      "transferCount" | "transitCostYuan" | "mode">[];
    priceChanges: { date: string; before?: number; after?: number; changedTerms: string[] }[];
    channelSpread?: { min: number; max: number; spread: number };
    photoCount: number | null;
  };
  fieldEvidence: {
    status: Listing["status"];
    viewed: boolean;
    expectedRating?: number;
    overallRating?: number;
    ratings: { light?: number; quiet?: number; decoration?: number };
    inspection: { passed: string[]; issues: string[] };
    formaldehyde: { level: string; reasons: string[] };
    sharedRisks: string[];
    verbalPromises?: string;
    notes: string[];
    surroundingNotes?: string;
    contractReview?: { clauseCount: number; highCount: number; mediumCount: number; lowCount: number;
      highRiskTitles: string[]; conflicts: string[] };
    levels: { field: CoreEvidenceField; level: EvidenceLevel | null }[];
    precheckAnnotations: Pick<PrecheckAnnotation, "source" | "title" | "severity" | "detail" | "kind" | "suggestedQuestion">[];
  };
  unverifiedGaps: UnverifiedGap[];
};

export type AiDecisionBrief = {
  context: { listings: AiDecisionEntry[] };
  markdownPrompt: string;
  jsonText: string;
  includedFields: readonly string[];
  redactedSummary: { hitCount: number; categories: RedactCategory[]; blockedFields: readonly string[] };
  omittedCount: number;
};
