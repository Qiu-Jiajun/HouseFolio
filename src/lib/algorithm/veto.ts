import type { Listing } from "@/types/listing";
import type { AggregatedCommute, CommuteAggregationMode } from "./commute-aggregation";
import { calculateListingRealCost } from "./cost";

export type VetoViolation = {
  code: "budget" | "commute" | "utilities" | "elevator" | "sublease";
  excess?: number;
};

type VetoPreferences = {
  maxMonthlyCost?: number;
  maxCommuteMinutes?: number;
  requireCivilUtilities?: boolean;
  requireElevator?: boolean;
  excludeSublease?: boolean;
  commuteAggregationMode?: CommuteAggregationMode;
};

export function evaluateListingVeto(
  listing: Partial<Listing>,
  preferences: VetoPreferences,
  aggregatedCommute?: Pick<AggregatedCommute, "minutes">,
): { violated: boolean; reasons: VetoViolation[] } {
  const reasons: VetoViolation[] = [];
  const cost = calculateListingRealCost(listing)?.effectiveMonthlyCost;
  if (cost !== undefined && preferences.maxMonthlyCost !== undefined && cost > preferences.maxMonthlyCost) {
    reasons.push({ code: "budget", excess: Number((cost - preferences.maxMonthlyCost).toFixed(2)) });
  }
  const minutes = aggregatedCommute?.minutes ??
    ((!preferences.commuteAggregationMode || preferences.commuteAggregationMode === "single_primary") ? listing.commuteMinutes : undefined);
  if (minutes !== undefined && preferences.maxCommuteMinutes !== undefined && minutes > preferences.maxCommuteMinutes) {
    reasons.push({ code: "commute", excess: Number((minutes - preferences.maxCommuteMinutes).toFixed(2)) });
  }
  const utilities = listing.utilityType;
  if (preferences.requireCivilUtilities && (utilities === "commercial" || utilities === "mixed" || utilities === "submetered")) {
    reasons.push({ code: "utilities" });
  }
  if (preferences.requireElevator && listing.hasElevator === "no") reasons.push({ code: "elevator" });
  if (preferences.excludeSublease && listing.ownershipType === "sublease") reasons.push({ code: "sublease" });
  return { violated: reasons.length > 0, reasons };
}
