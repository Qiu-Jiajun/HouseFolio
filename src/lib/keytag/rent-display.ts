import { calculateListingRealCost } from "@/lib/algorithm/cost";
import type { Listing } from "@/types/listing";

/**
 * A13: rent is optional in RC1. B5 tier 2 + friend's card ruling: real monthly
 * cost is shown ONLY when it differs from nominal rent.
 */
export type RentDisplay =
  | { kind: "missing" }
  | { kind: "rent"; rent: number; realMonthly?: number; firstPayment?: number };

export function rentDisplay(listing: Partial<Listing>): RentDisplay {
  const rent = listing.rent;
  if (typeof rent !== "number" || !Number.isFinite(rent) || rent <= 0) return { kind: "missing" };
  const cost = calculateListingRealCost(listing);
  const real = cost ? Math.round(cost.effectiveMonthlyCost) : undefined;
  return {
    kind: "rent",
    rent,
    realMonthly: real !== undefined && real !== Math.round(rent) ? real : undefined,
    firstPayment: cost?.initialCashflow !== undefined ? Math.round(cost.initialCashflow + (listing.miscUpfrontFees ?? 0)) : undefined,
  };
}
