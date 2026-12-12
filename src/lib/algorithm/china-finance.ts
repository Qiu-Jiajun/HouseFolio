import { chinaPolicyCopy } from "@/content/zh-cn";
import type { UserDecisionPreferences } from "@/lib/local-store/user-preferences";
import type { Listing, ListingPaymentCycle } from "@/types/listing";
import { calculateListingRealCost } from "./cost";

export type BargainingScenario = {
  leaseMonths?: number;
  rentCutYuan?: number;
  freeRentDays?: number;
  waivePropertyFee?: boolean;
  waiveServiceFee?: boolean;
  agencyFeeScale?: 1 | 0.5 | 0;
  paymentCycleOverride?: ListingPaymentCycle;
};
type PolicyFlag = "public_rental_full_fund" | "self_gas_heating" | "short_lease_amortization" | "registration_blocked" | "tax_pass_through_risk";

export function calculateAreaScaledUtility(utilityType: Listing["utilityType"], areaSqm?: number, heatingType?: Listing["heatingType"]) {
  const scale = areaSqm && areaSqm > 0 ? Math.min(2.5, Math.max(0.5, areaSqm / 45)) : 1;
  const base = utilityType === "commercial" ? 250 : utilityType === "mixed" || utilityType === "submetered" ? 150 : 0;
  return { scaledUtilityMonthly: Math.round(base * scale),
    selfHeatingMonthly: heatingType === "self_gas" ? Math.round(1100 * scale * 4 / 12) : 0 };
}

export function calculateChinaNetCost(listing: Partial<Listing>, preferences: UserDecisionPreferences = {},
  options: { monthlyTransitFare?: number; override?: BargainingScenario } = {}) {
  const scenario = options.override ?? {};
  const rent = (listing.rent ?? 0) - Math.max(0, scenario.rentCutYuan ?? 0);
  const leaseMonths = scenario.leaseMonths ?? listing.leaseMonths ?? 12;
  const base = calculateListingRealCost({ ...listing, rent, paymentCycle: scenario.paymentCycleOverride ?? listing.paymentCycle,
    agencyFeeMonths: (listing.agencyFeeMonths ?? 0) * (scenario.agencyFeeScale ?? 1),
    serviceFeeMonthly: scenario.waiveServiceFee ? 0 : listing.serviceFeeMonthly,
    propertyFeeMonthly: scenario.waivePropertyFee ? 0 : listing.propertyFeeMonthly }, { leaseMonths });
  if (!base) return undefined;
  const days = scenario.freeRentDays ?? listing.freeRentDays ?? 0;
  const freeRentDays = Math.min(days, leaseMonths * 30);
  const freeRentMonthlyDiscount = Math.round(rent * (freeRentDays / 30) / leaseMonths);
  const { scaledUtilityMonthly, selfHeatingMonthly } = calculateAreaScaledUtility(listing.utilityType, listing.area, listing.heatingType);
  const deepMonthlyCost = base.contractualMonthlyCost - freeRentMonthlyDiscount + scaledUtilityMonthly + selfHeatingMonthly;
  const miscUpfrontFees = listing.miscUpfrontFees ?? 0;
  const fullInitialCashflow = base.initialCashflow === undefined ? undefined : base.initialCashflow + miscUpfrontFees;
  const isPublicRentalAdvantage = listing.sourcePlatform === "public_rental_platform" || listing.sourcePlatform === "talent_apartment_platform";
  const fullFund = Boolean(isPublicRentalAdvantage && preferences.housingFundFullForPublicRental);
  const housingFundOffsetMonthly = Math.round(fullFund ? rent : Math.min(rent, preferences.housingFundMonthlyCap ?? 0));
  const tier = Number(preferences.iitDeductionTier) || 0;
  const possibleTaxSaving = Math.round(tier * (preferences.iitMarginalTaxRate ?? 0) / 100);
  const iitTaxSavingMonthly = listing.registrationSupport === "no" ? 0 : possibleTaxSaving;
  const hasPolicyOffsets = Boolean(preferences.housingFundFullForPublicRental || preferences.housingFundMonthlyCap || possibleTaxSaving);
  const netOutOfPocketMonthly = Math.max(0, deepMonthlyCost - housingFundOffsetMonthly - iitTaxSavingMonthly);
  const policyFlags: PolicyFlag[] = [];
  if (fullFund) policyFlags.push("public_rental_full_fund");
  if (listing.heatingType === "self_gas") policyFlags.push("self_gas_heating");
  if (leaseMonths < 12 && base.agencyFeeOneTime > 0) policyFlags.push("short_lease_amortization");
  if (listing.registrationSupport === "no") policyFlags.push("registration_blocked");
  if (listing.registrationSupport === "tax_pass_through") policyFlags.push("tax_pass_through_risk");
  return { rent, leaseMonths, freeRentDays, freeRentMonthlyDiscount, miscUpfrontFees, fullInitialCashflow,
    agencyFeeOneTime: base.agencyFeeOneTime, agencyFeeAmortizedMonthly: base.agencyFeeAmortizedMonthly,
    scaledUtilityMonthly, selfHeatingMonthly, deepMonthlyCost, netOutOfPocketMonthly, isPublicRentalAdvantage,
    housingFundOffsetMonthly, iitTaxSavingMonthly, hasPolicyOffsets, policyFlags,
    allInNetMonthly: options.monthlyTransitFare === undefined ? undefined : netOutOfPocketMonthly + options.monthlyTransitFare };
}
export type ChinaNetCostBreakdown = NonNullable<ReturnType<typeof calculateChinaNetCost>>;

function leaseTotal(cost: ChinaNetCostBreakdown) {
  // Use the actual one-off fee and free days, avoiding monthly rounding drift over the lease.
  const recurring = cost.deepMonthlyCost - cost.agencyFeeAmortizedMonthly + cost.freeRentMonthlyDiscount;
  return recurring * cost.leaseMonths + cost.agencyFeeOneTime - cost.rent * cost.freeRentDays / 30;
}

export function simulateBargaining(listing: Partial<Listing>, preferences: UserDecisionPreferences, scenario: BargainingScenario) {
  const before = calculateChinaNetCost(listing, preferences);
  const after = calculateChinaNetCost(listing, preferences, { override: scenario });
  if (!before || !after) return undefined;
  const monthlySavings = Math.round(before.deepMonthlyCost - after.deepMonthlyCost);
  const totalLeaseSavings = Math.round(leaseTotal(before) - leaseTotal(after));
  const upfrontSavings = before.fullInitialCashflow === undefined || after.fullInitialCashflow === undefined ? undefined
    : Math.round(before.fullInitialCashflow - after.fullInitialCashflow);
  return { before, after, monthlySavings, totalLeaseSavings, upfrontSavings,
    summaryText: chinaPolicyCopy.summary(after.rent, after.freeRentDays, monthlySavings, totalLeaseSavings, upfrontSavings) };
}
