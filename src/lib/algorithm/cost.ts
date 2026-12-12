import type { Listing, ListingPaymentCycle, ListingUtilityType } from "@/types/listing";

const paymentTerms: Record<Exclude<ListingPaymentCycle, "other">, [number, number]> = {
  deposit1_pay1: [1, 1],
  deposit1_pay3: [1, 3],
  deposit1_pay6: [1, 6],
  deposit1_pay12: [1, 12],
  deposit2_pay1: [2, 1],
  deposit2_pay3: [2, 3],
};

const utilitySurcharges: Record<ListingUtilityType, number> = {
  civil: 0, commercial: 250, mixed: 150, submetered: 150, unknown: 0,
};

export type ListingCostFlag =
  | "commercial_utilities"
  | "submetered_utilities"
  | "high_upfront_cashflow"
  | "walkup_building"
  | "sublease_verify_owner";

export type ListingRealCostBreakdown = {
  nominalRentMonthly: number;
  agencyFeeOneTime: number;
  agencyFeeAmortizedMonthly: number;
  serviceFeeMonthly: number;
  propertyFeeMonthly: number;
  heatingFeeMonthly: number;
  contractualMonthlyCost: number;
  utilitySurchargeEstimateMonthly: number;
  effectiveMonthlyCost: number;
  hiddenMonthlyDelta: number;
  rentPerSqmMonthly?: number;
  depositMonths?: number;
  firstPayMonths?: number;
  initialCashflow?: number;
  costFlags: ListingCostFlag[];
};

export function calculateListingRealCost(
  listing: Partial<Listing>,
  { leaseMonths = 12 }: { leaseMonths?: number } = {},
): ListingRealCostBreakdown | undefined {
  const { rent, area, paymentCycle, utilityType = "unknown", serviceFeeMonthly = 0, propertyFeeMonthly = 0 } = listing;
  if (rent === undefined || !Number.isFinite(rent) || rent <= 0) return undefined;

  const agencyFeeOneTime = Math.round(rent * (listing.agencyFeeMonths ?? 0));
  const amortizationMonths = Number.isFinite(leaseMonths) && leaseMonths > 0 ? leaseMonths : 12;
  const agencyFeeAmortizedMonthly = Math.round(agencyFeeOneTime / amortizationMonths);
  const heatingFeeMonthly = Math.round((listing.heatingFeeAnnual ?? 0) / 12);
  const contractualMonthlyCost = rent + serviceFeeMonthly + propertyFeeMonthly + heatingFeeMonthly + agencyFeeAmortizedMonthly;
  const utilitySurchargeEstimateMonthly = utilitySurcharges[utilityType];
  const effectiveMonthlyCost = contractualMonthlyCost + utilitySurchargeEstimateMonthly;

  const terms = paymentCycle && paymentCycle !== "other" ? paymentTerms[paymentCycle] : undefined;
  const [depositMonths, firstPayMonths] = terms ?? [];
  const initialCashflow = depositMonths !== undefined && firstPayMonths !== undefined
    ? rent * (depositMonths + firstPayMonths) + agencyFeeOneTime + serviceFeeMonthly * firstPayMonths
    : undefined;
  const costFlags: ListingCostFlag[] = [];
  if (utilityType === "commercial") costFlags.push("commercial_utilities");
  if (utilityType === "submetered") costFlags.push("submetered_utilities");
  if (initialCashflow !== undefined && initialCashflow >= 4 * rent) costFlags.push("high_upfront_cashflow");
  if (listing.hasElevator === "no") costFlags.push("walkup_building");
  if (listing.ownershipType === "sublease") costFlags.push("sublease_verify_owner");

  return {
    nominalRentMonthly: rent,
    agencyFeeOneTime, agencyFeeAmortizedMonthly, serviceFeeMonthly, propertyFeeMonthly, heatingFeeMonthly,
    contractualMonthlyCost, utilitySurchargeEstimateMonthly, effectiveMonthlyCost,
    hiddenMonthlyDelta: effectiveMonthlyCost - rent,
    rentPerSqmMonthly: area !== undefined && area > 0 ? Number((effectiveMonthlyCost / area).toFixed(1)) : undefined,
    depositMonths, firstPayMonths, initialCashflow, costFlags,
  };
}

export const COMMUTE_WORKDAYS_PER_MONTH = 22;
export const LONG_WALK_THRESHOLD_METERS = 800;

export function calculateMonthlyTransitFare(fare?: number) {
  return fare !== undefined && Number.isFinite(fare) && fare >= 0
    ? Math.round(fare * 2 * COMMUTE_WORKDAYS_PER_MONTH) : undefined;
}

export function isLongCommuteWalk(meters?: number) {
  return meters !== undefined && Number.isFinite(meters) && meters > LONG_WALK_THRESHOLD_METERS;
}

export function calculateAllInMonthlyCost(cost?: number, fare?: number) {
  return cost !== undefined && Number.isFinite(cost) && fare !== undefined && Number.isFinite(fare)
    ? Math.round((cost + fare) * 100) / 100 : undefined;
}
