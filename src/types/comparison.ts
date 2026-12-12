import type { StoredCommuteResult } from "@/types/commute-result";
import type { Listing, ListingCommuteSource, ListingStatus } from "@/types/listing";

export type ComparisonCommuteSummary = {
  walkingDistanceMeters?: number;
  transferCount?: number;
  transitCostYuan?: number;
  anchorName: string;
  mode: StoredCommuteResult["mode"];
  durationMinutes: number;
  distanceMeters: number;
  summary: string;
};

export type ComparisonSubjectiveSummary = {
  light?: number;
  quiet?: number;
  decoration?: number;
};

export type ComparisonScoreBreakdown = Readonly<
  Record<string, number | string | boolean | null | undefined>
>;

export type ComparisonSignalLevel = "info" | "positive" | "warning";

export type ComparisonSignal = {
  code: string;
  label: string;
  level: ComparisonSignalLevel;
};

export type ComparisonMissingField =
  | "rentMonthly"
  | "areaSqm"
  | "layout"
  | "district"
  | "areaLabel"
  | "commuteMinutes"
  | "referenceScore"
  | "subjectiveSummary";

export type ComparisonRiskFlag =
  | "missingLocation"
  | "missingCommute"
  | "missingSubjectiveRating"
  | "highRent"
  | "lowArea"
  | "longCommute"
  | "commercialUtilities";

export type ComparisonModel = {
  listingId: string;
  title: string;

  inspectionSummary?: ReturnType<typeof import("@/lib/viewing/inspection-checklist").summarizeInspection>;
  vetoReasons?: string[];
  anchorSummary?: string;
  commuteBasis?: string;
  readonly commuteWalkingMeters?: number;
  readonly monthlyTransitFare?: number;
  readonly allInMonthlyCost?: number;
  netOutOfPocketMonthly?: number;
  fullInitialCashflow?: number;
  formaldehydeRisk?: "high" | "watch" | "low";
  registrationSupport?: Listing["registrationSupport"];
  effectiveMonthlyCost?: number;
  initialCashflow?: number;
  rentPerSqm?: number;
  conditions?: string[];
  overallRating?: number;
  postVisitImpression?: string;
  rentMonthly?: number;
  areaSqm?: number;
  layout: string;
  district: string;
  /** Local display and comparison only. Never send to an AI provider. */
  localAddressHint?: string;
  areaLabel?: string;
  status: ListingStatus;
  sourcePlatform?: string;
  sourceUrl?: string;

  commuteMinutes?: number;
  commuteSource?: ListingCommuteSource;
  commuteSummaries: ComparisonCommuteSummary[];
  lifeCircleScore?: number;

  referenceScore?: number;
  scoreBreakdown?: ComparisonScoreBreakdown;

  subjectiveSummary?: ComparisonSubjectiveSummary;

  hasNotes?: boolean;
  hasPhotos?: boolean;
  photoCount?: number;

  strengths: ComparisonSignal[];
  weaknesses: ComparisonSignal[];
  neutralFacts: ComparisonSignal[];
  missingFields: ComparisonMissingField[];
  riskFlags: ComparisonRiskFlag[];
};