import type { UserDecisionPreferences } from "@/lib/core/decision-types";
import type { Listing } from "@/types/listing";
import { calculateChinaNetCost } from "./china-finance";
import { calculateListingRealCost } from "./cost";

export type QuoteImpactSummary = {
  rentDelta?: number;
  effectiveMonthlyDelta?: number;
  netMonthlyDelta?: number;
  fullInitialCashflowDelta?: number;
  isReversal: boolean;
  hasMeaningfulChange: boolean;
};

function amounts(listing: Partial<Listing>, preferences: UserDecisionPreferences) {
  const base = calculateListingRealCost(listing);
  const net = calculateChinaNetCost(listing, preferences);
  return {
    rent: listing.rent,
    effectiveMonthlyCost: base?.effectiveMonthlyCost,
    netOutOfPocketMonthly: net?.netOutOfPocketMonthly,
    fullInitialCashflow: net?.fullInitialCashflow ?? base?.initialCashflow,
  };
}

export function computeQuoteImpact(beforeListing: Partial<Listing>, afterListing: Partial<Listing>,
  preferences: UserDecisionPreferences = {}): QuoteImpactSummary {
  const before = amounts(beforeListing, preferences);
  const after = amounts(afterListing, preferences);
  function delta(key: keyof typeof before) {
    const a = before[key], b = after[key];
    return a === undefined || b === undefined ? undefined : Number((b - a).toFixed(2));
  }
  const rentDelta = delta("rent");
  const effectiveMonthlyDelta = delta("effectiveMonthlyCost");
  const netMonthlyDelta = delta("netOutOfPocketMonthly");
  const fullInitialCashflowDelta = delta("fullInitialCashflow");
  const isReversal = rentDelta !== undefined && rentDelta < 0 &&
    ((netMonthlyDelta ?? 0) > 0 || (effectiveMonthlyDelta ?? 0) > 0);
  const hasMeaningfulChange = (Object.keys(before) as (keyof typeof before)[]).some(key => before[key] !== after[key]);
  return { rentDelta, effectiveMonthlyDelta, netMonthlyDelta, fullInitialCashflowDelta, isReversal, hasMeaningfulChange };
}

export function detectBudgetBasisDivergence(listing: Partial<Listing>, preferences: UserDecisionPreferences = {}) {
  const { maxMonthlyCost } = preferences;
  if (maxMonthlyCost === undefined) return;
  const { effectiveMonthlyCost, netOutOfPocketMonthly } = amounts(listing, preferences);
  if (effectiveMonthlyCost === undefined || netOutOfPocketMonthly === undefined) return;
  const baseExceeds = effectiveMonthlyCost > maxMonthlyCost;
  if (baseExceeds === (netOutOfPocketMonthly > maxMonthlyCost)) return;
  return { maxMonthlyCost, effectiveMonthlyCost, netOutOfPocketMonthly, baseExceeds };
}
