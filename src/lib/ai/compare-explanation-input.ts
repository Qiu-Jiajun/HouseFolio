import type {
  ComparisonInput,
  ComparisonScoreBreakdown,
} from "@/lib/algorithm/comparison";
import type { ComparisonSignal } from "@/types/comparison";
import type {
  CompareExplanationInput,
  CompareExplanationListingInput,
  CompareExplanationScoreSummary,
} from "@/types/ai-compare-explanation";

import { rc2Copy } from "@/content/zh-cn";

const COMPARE_EXPLANATION_LOCALE = "zh-CN" as const;

function getNumericBreakdownValue(
  scoreBreakdown: ComparisonScoreBreakdown | undefined,
  key: string,
): number | undefined {
  if (!scoreBreakdown) {
    return undefined;
  }

  const value = scoreBreakdown[key];

  if (typeof value !== "number" || Number.isNaN(value)) {
    return undefined;
  }

  return value;
}

function buildScoreSummary(
  scoreBreakdown: ComparisonScoreBreakdown | undefined,
): CompareExplanationScoreSummary | undefined {
  const summary: CompareExplanationScoreSummary = {
    commute: getNumericBreakdownValue(scoreBreakdown, "commuteScore"),
    rent: getNumericBreakdownValue(scoreBreakdown, "rentScore"),
    lifeCircle: scoreBreakdown?.lifeCircleActive === false ? undefined : getNumericBreakdownValue(scoreBreakdown, "lifeCircleScore"),
    subjective: getNumericBreakdownValue(scoreBreakdown, "subjectiveScore"),
  };

  const hasAnyScore = Object.values(summary).some(
    (value) => typeof value === "number",
  );

  return hasAnyScore ? summary : undefined;
}

function signalToText(signal: ComparisonSignal): string {
  return signal.label || signal.code;
}

function mapSignals(signals: ComparisonSignal[]): string[] {
  return signals.map((signal) => signalToText(signal));
}

export function buildCompareExplanationListingInput(
  model: ComparisonInput, index = 0,
): CompareExplanationListingInput {
  return {
    listingId: model.listingId,
    displayTitle: rc2Copy.alias(index),

    rentMonthly: model.rentMonthly,
    areaSqm: model.areaSqm,
    layout: model.layout,
    district: model.district,
    // Only the presence label crosses the provider boundary.
    areaLabel: model.areaLabel,
    status: model.status,

    commuteMinutes: model.commuteMinutes,
    commuteSource: model.commuteSource === "externalMeasured" ? "cachedTransit" :
      model.commuteSource === "mockEstimate" ? "listing" : model.commuteSource,
    lifeCircleScore: model.lifeCircleScore,

    referenceScore: model.referenceScore,
    scoreSummary: buildScoreSummary(model.scoreBreakdown),
    subjectiveSummary: model.subjectiveSummary,

    strengths: mapSignals(model.strengths),
    weaknesses: mapSignals(model.weaknesses),
    neutralFacts: mapSignals(model.neutralFacts),

    missingFields: [...model.missingFields],
    riskFlags: [...model.riskFlags],

    hasNotes: model.hasNotes,
    hasPhotos: model.hasPhotos,
    photoCount: model.photoCount,
  };
}

export function buildCompareExplanationInput(
  models: ComparisonInput[],
  generatedAt = new Date().toISOString(),
): CompareExplanationInput {
  return {
    locale: COMPARE_EXPLANATION_LOCALE,
    generatedAt,
    listings: models.map((model, index) => buildCompareExplanationListingInput(model, index)),
  };
}