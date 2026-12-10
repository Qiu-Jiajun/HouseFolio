import { calculateChinaNetCost } from "./china-finance";
import { evaluateFormaldehydeRisk } from "@/lib/viewing/china-safety";
import { summarizeInspection } from "@/lib/viewing/inspection-checklist";
import type { UserDecisionPreferences } from "@/lib/local-store/user-preferences";
import { getRentalTermTags, rc2Copy } from "@/content/zh-cn";
import { calculateAllInMonthlyCost, calculateMonthlyTransitFare, calculateListingRealCost } from "./cost";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import type { ScoreBreakdown } from "@/lib/algorithm/score";
import type { StoredCommuteResult } from "@/types/commute-result";
import type { Listing } from "@/types/listing";
import type { ListingSubjectiveRatings } from "@/types/listing-note";
import type {
  ComparisonCommuteSummary,
  ComparisonMissingField,
  ComparisonModel,
  ComparisonRiskFlag,
  ComparisonScoreBreakdown,
  ComparisonSubjectiveSummary,
} from "@/types/comparison";

export type {
  ComparisonCommuteSummary,
  ComparisonMissingField,
  ComparisonModel,
  ComparisonRiskFlag,
  ComparisonScoreBreakdown,
  ComparisonSubjectiveSummary,
} from "@/types/comparison";

export type ComparisonInput = ComparisonModel;

export type BuildComparisonInputOptions = {
  listing: Listing;
  preferences?: UserDecisionPreferences;
  viewing?: ListingViewingRecord;
  scoreBreakdown?: ScoreBreakdown;
  commuteResults?: StoredCommuteResult[];
  subjectiveRatings?: ListingSubjectiveRatings;
};

function buildSubjectiveSummary(
  subjectiveRatings?: ListingSubjectiveRatings
): ComparisonSubjectiveSummary | undefined {
  if (!subjectiveRatings) {
    return undefined;
  }

  const summary: ComparisonSubjectiveSummary = {};
  for (const key of ["light", "quiet", "decoration"] as const) {
    const value = subjectiveRatings[key];
    if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5) summary[key] = value;
  }
  return Object.keys(summary).length ? summary : undefined;
}

function buildCommuteSummaries(
  commuteResults: StoredCommuteResult[]
): ComparisonCommuteSummary[] {
  return commuteResults.map((result) => ({
    anchorName: result.anchorName,
    mode: result.mode,
    durationMinutes: result.durationMinutes,
    distanceMeters: result.distanceMeters,
    summary: result.summary, walkingDistanceMeters: result.walkingDistanceMeters, transferCount: result.transferCount, transitCostYuan: result.transitCostYuan,
  }));
}

function buildMissingFields({
  listing,
  trimmedAddress,
  commuteResults,
  hasAnySubjectiveRating,
}: {
  listing: Listing;
  trimmedAddress: string;
  commuteResults: StoredCommuteResult[];
  hasAnySubjectiveRating: boolean;
}): ComparisonMissingField[] {
  const missingFields: ComparisonMissingField[] = [];

  if (!listing.rent) {
    missingFields.push("rentMonthly");
  }

  if (!listing.area) {
    missingFields.push("areaSqm");
  }

  if (!listing.layout) {
    missingFields.push("layout");
  }

  if (!listing.district) {
    missingFields.push("district");
  }

  if (!trimmedAddress) {
    missingFields.push("areaLabel");
  }

  if (!listing.commuteMinutes && commuteResults.length === 0) {
    missingFields.push("commuteMinutes");
  }

  if (listing.compositeScore === undefined) {
    missingFields.push("referenceScore");
  }

  if (!hasAnySubjectiveRating) {
    missingFields.push("subjectiveSummary");
  }

  return missingFields;
}

function buildRiskFlags({
  preferences,
  effectiveCost,
  listing,
  trimmedAddress,
  commuteResults,
  hasAnySubjectiveRating,
}: {
  listing: Listing;
  trimmedAddress: string;
  commuteResults: StoredCommuteResult[];
  hasAnySubjectiveRating: boolean;
  preferences?: BuildComparisonInputOptions["preferences"];
  effectiveCost?: number;
}): ComparisonRiskFlag[] {
  const riskFlags: ComparisonRiskFlag[] = [];

  if (listing.utilityType === "commercial") riskFlags.push("commercialUtilities");
  if (preferences?.maxMonthlyCost !== undefined && effectiveCost !== undefined && effectiveCost > preferences.maxMonthlyCost) {
    riskFlags.push("highRent");
  }
  if (listing.area !== undefined && listing.area < 20) riskFlags.push("lowArea");
  const commute = listing.commuteMinutes ?? 0;
  if (preferences?.maxCommuteMinutes !== undefined ? commute > preferences.maxCommuteMinutes : commute >= 60) {
    riskFlags.push("longCommute");
  }
  if (!trimmedAddress) {
    riskFlags.push("missingLocation");
  }

  if (!listing.commuteMinutes && commuteResults.length === 0) {
    riskFlags.push("missingCommute");
  }

  if (!hasAnySubjectiveRating) {
    riskFlags.push("missingSubjectiveRating");
  }

  return riskFlags;
}

function toComparisonScoreBreakdown(
  scoreBreakdown?: ScoreBreakdown
): ComparisonScoreBreakdown | undefined {
  return scoreBreakdown as ComparisonScoreBreakdown | undefined;
}

export function buildComparisonInput({
  listing,
  scoreBreakdown, viewing, preferences,
  commuteResults = [],
  subjectiveRatings,
}: BuildComparisonInputOptions): ComparisonInput {
  const subjectiveSummary = buildSubjectiveSummary(subjectiveRatings);
  const trimmedAddress = listing.addressHint?.trim() ?? "";
  const cost = calculateListingRealCost(listing);
  const commuteWalkingMeters = listing.transitDetails?.walkingDistanceMeters;
  const monthlyTransitFare = calculateMonthlyTransitFare(listing.transitDetails?.transitCostYuan);
  const deepCost = calculateChinaNetCost(listing, preferences, {monthlyTransitFare});
  const health = evaluateFormaldehydeRisk(viewing?.formaldehydeChecks);
  const conditions = getRentalTermTags(listing, "conditions");
  if (listing.rentalType && listing.rentalType !== "unknown") conditions.push(rc2Copy.rentalType[listing.rentalType]);
  return {
    netOutOfPocketMonthly: deepCost?.hasPolicyOffsets ? deepCost.netOutOfPocketMonthly : undefined,
    fullInitialCashflow: deepCost?.fullInitialCashflow !== cost?.initialCashflow ? deepCost?.fullInitialCashflow : undefined,
    formaldehydeRisk: health.level === "unchecked" ? undefined : health.level,
    registrationSupport: listing.registrationSupport,
    commuteWalkingMeters, monthlyTransitFare,
    allInMonthlyCost: calculateAllInMonthlyCost(cost?.effectiveMonthlyCost, monthlyTransitFare),
    inspectionSummary: summarizeInspection(viewing?.inspectionChecks),
    vetoReasons: listing.vetoReasons, anchorSummary: listing.anchorSummary, commuteBasis: listing.commuteBasis,
    effectiveMonthlyCost: cost?.effectiveMonthlyCost, initialCashflow: cost?.initialCashflow, rentPerSqm: cost?.rentPerSqmMonthly,
    overallRating: viewing?.overallRating, postVisitImpression: viewing?.postVisitImpression, conditions,
    listingId: listing.id,
    title: listing.title,

    rentMonthly: listing.rent,
    areaSqm: listing.area,
    layout: listing.layout,
    district: listing.district,
    localAddressHint: trimmedAddress || undefined,
    areaLabel: trimmedAddress ? rc2Copy.addressProvided : undefined,
    status: listing.status,
    sourcePlatform: listing.sourcePlatform,
    sourceUrl: listing.sourceUrl,

    commuteMinutes: listing.commuteMinutes,
    commuteSource: listing.commuteSource,
    commuteSummaries: buildCommuteSummaries(commuteResults),
    lifeCircleScore: listing.lifeCircleScore,

    referenceScore: listing.compositeScore,
    scoreBreakdown: toComparisonScoreBreakdown(scoreBreakdown),

    subjectiveSummary,

    strengths: [],
    weaknesses: [],
    neutralFacts: cost ? [{code: "effectiveCost", level: "info", label: rc2Copy.rentFact(cost.effectiveMonthlyCost)}] : [],
    missingFields: buildMissingFields({
      listing, trimmedAddress,
      commuteResults,
      hasAnySubjectiveRating: subjectiveSummary !== undefined,
    }),
    riskFlags: buildRiskFlags({
      listing, trimmedAddress, preferences, effectiveCost: cost?.effectiveMonthlyCost,
      commuteResults,
      hasAnySubjectiveRating: subjectiveSummary !== undefined,
    }),
  };
}

export function buildComparisonInputs(
  options: BuildComparisonInputOptions[]
): ComparisonInput[] {
  return attachComparisonSignals(options.map((item) => buildComparisonInput(item)));
}
export function attachComparisonSignals(models: ComparisonInput[]): ComparisonInput[] {
  return models.map(model => {
    const strengths = [...model.strengths], weaknesses = [...model.weaknesses];
    for (const [key, lowerBetter, label] of [
      ["effectiveMonthlyCost", true, rc2Copy.rentFact], ["areaSqm", false, rc2Copy.areaFact],
      ["commuteMinutes", true, rc2Copy.commuteFact],
    ] as const) {
      const value = model[key];
      const peers = models.flatMap(item => item[key] === undefined ? [] : [item[key]]);
      if (value === undefined || Math.min(...peers) === Math.max(...peers)) continue;
      if (value === (lowerBetter ? Math.min(...peers) : Math.max(...peers))) strengths.push({code:key, label:label(value), level:"positive"});
      if (value === (lowerBetter ? Math.max(...peers) : Math.min(...peers))) weaknesses.push({code:key, label:label(value), level:"warning"});
    }
    return { ...model, strengths, weaknesses };
  });
}
