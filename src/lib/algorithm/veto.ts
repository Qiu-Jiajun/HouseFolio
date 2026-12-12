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

function commuteMinutes(listing: Partial<Listing>, preferences: VetoPreferences, aggregate?: Pick<AggregatedCommute, "minutes">) {
  return aggregate?.minutes ??
    ((!preferences.commuteAggregationMode || preferences.commuteAggregationMode === "single_primary") ? listing.commuteMinutes : undefined);
}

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
  const minutes = commuteMinutes(listing, preferences, aggregatedCommute);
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

export function hasActiveThresholdPreferences(preferences: VetoPreferences): boolean {
  return preferences.maxMonthlyCost !== undefined || preferences.maxCommuteMinutes !== undefined ||
    !!(preferences.requireCivilUtilities || preferences.requireElevator || preferences.excludeSublease);
}

export function evaluateListingThresholdState(
  listing: Partial<Listing>, preferences: VetoPreferences, aggregatedCommute?: Pick<AggregatedCommute, "minutes">,
): { state: "no_rules" | "violated" | "pending_data" | "matched"; reasons: VetoViolation[]; missingCodes: VetoViolation["code"][] } {
  const missingCodes: VetoViolation["code"][] = [];
  if (!hasActiveThresholdPreferences(preferences)) return { state: "no_rules", reasons: [], missingCodes };
  const { reasons, violated } = evaluateListingVeto(listing, preferences, aggregatedCommute);
  if (preferences.maxMonthlyCost !== undefined && !calculateListingRealCost(listing)) missingCodes.push("budget");
  if (preferences.maxCommuteMinutes !== undefined && commuteMinutes(listing, preferences, aggregatedCommute) === undefined) {
    missingCodes.push("commute");
  }
  if (preferences.requireCivilUtilities && (!listing.utilityType || listing.utilityType === "unknown")) missingCodes.push("utilities");
  if (preferences.requireElevator && (!listing.hasElevator || listing.hasElevator === "unknown")) missingCodes.push("elevator");
  if (preferences.excludeSublease && (!listing.ownershipType || listing.ownershipType === "unknown")) missingCodes.push("sublease");
  return { state: violated ? "violated" : missingCodes.length ? "pending_data" : "matched", reasons, missingCodes };
}
