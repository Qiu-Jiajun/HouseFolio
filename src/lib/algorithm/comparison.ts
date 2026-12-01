import { summarizeInspection } from "@/lib/viewing/inspection-checklist";
import { getRentalTermTags, rc2Copy } from "@/content/zh-cn";
import { calculateListingRealCost } from "./cost";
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

  return {
    light: subjectiveRatings.light,
    quiet: subjectiveRatings.quiet,
    decoration: subjectiveRatings.decoration,
  };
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
  commuteResults,
  subjectiveRatings,
}: {
  listing: Listing;
  commuteResults: StoredCommuteResult[];
  subjectiveRatings?: ListingSubjectiveRatings;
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

  if (!listing.addressHint) {
    missingFields.push("areaLabel");
  }

  if (!listing.commuteMinutes && commuteResults.length === 0) {
    missingFields.push("commuteMinutes");
  }

  if (listing.compositeScore === undefined) {
    missingFields.push("referenceScore");
  }

  if (!subjectiveRatings) {
    missingFields.push("subjectiveSummary");
  }

  return missingFields;
}

function buildRiskFlags({
  listing,
  commuteResults,
  subjectiveRatings,
}: {
  listing: Listing;
  commuteResults: StoredCommuteResult[];
  subjectiveRatings?: ListingSubjectiveRatings;
}): ComparisonRiskFlag[] {
  const riskFlags: ComparisonRiskFlag[] = [];

  if (listing.utilityType === "commercial") riskFlags.push("commercialUtilities");
  if ((calculateListingRealCost(listing)?.effectiveMonthlyCost ?? 0) >= 7000) riskFlags.push("highRent");
  if (listing.area !== undefined && listing.area < 20) riskFlags.push("lowArea");
  if ((listing.commuteMinutes ?? 0) >= 60) riskFlags.push("longCommute");
  if (!listing.addressHint) {
    riskFlags.push("missingLocation");
  }

  if (!listing.commuteMinutes && commuteResults.length === 0) {
    riskFlags.push("missingCommute");
  }

  if (!subjectiveRatings) {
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
  scoreBreakdown, viewing,
  commuteResults = [],
  subjectiveRatings,
}: BuildComparisonInputOptions): ComparisonInput {
  const cost = calculateListingRealCost(listing);
  const conditions = getRentalTermTags(listing, "conditions");
  if (listing.rentalType && listing.rentalType !== "unknown") conditions.push(rc2Copy.rentalType[listing.rentalType]);
  return {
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
    areaLabel: listing.addressHint ? "已填写地址线索" : undefined,
    status: listing.status,
    sourcePlatform: listing.sourcePlatform,
    sourceUrl: listing.sourceUrl,

    commuteMinutes: listing.commuteMinutes,
    commuteSource: listing.commuteSource,
    commuteSummaries: buildCommuteSummaries(commuteResults),
    lifeCircleScore: listing.lifeCircleScore,

    referenceScore: listing.compositeScore,
    scoreBreakdown: toComparisonScoreBreakdown(scoreBreakdown),

    subjectiveSummary: buildSubjectiveSummary(subjectiveRatings),

    strengths: [],
    weaknesses: [],
    neutralFacts: cost ? [{code: "effectiveCost", level: "info", label: rc2Copy.rentFact(cost.effectiveMonthlyCost)}] : [],
    missingFields: buildMissingFields({
      listing,
      commuteResults,
      subjectiveRatings,
    }),
    riskFlags: buildRiskFlags({
      listing,
      commuteResults,
      subjectiveRatings,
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
