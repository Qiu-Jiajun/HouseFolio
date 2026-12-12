export type ListingStatus =
  | "draft"
  | "watching"
  | "visited"
  | "shortlisted"
  | "rejected";

export type ListingSourcePlatform =
  | "manual"
  | "beike"
  | "lianjia"
  | "58"
  | "anjuke"
  | "woaiwojia"
  | "fangtianxia"
  | "ziroom"
  | "xiangyu"
  | "boyu"
  | "guanyu"
  | "mofang"
  | "baletu"
  | "douban"
  | "xiaohongshu"
  | "xianyu"
  | "wechat_moments"
  | "qq_group"
  | "alumni_forum"
  | "local_agency_store"
  | "landlord_direct"
  | "referral"
  | "community_notice"
  | "public_rental_platform"
  | "talent_apartment_platform"
  | "employer_school_housing"
  | "other";

export type ListingCommuteSource = "listing" | "cachedTransit" | "externalMeasured" | "mockEstimate";

export const listingRentalEnumValues = {
  heatingType: ["central_included", "central_tenant", "self_gas", "ac_only", "none", "unknown"],
  registrationSupport: ["yes", "no", "tax_pass_through", "unknown"],
  paymentCycle: ["deposit1_pay1", "deposit1_pay3", "deposit1_pay6", "deposit1_pay12", "deposit2_pay1", "deposit2_pay3", "other"],
  utilityType: ["civil", "commercial", "mixed", "submetered", "unknown"],
  hasElevator: ["yes", "no", "unknown"],
  orientation: ["south", "south_north", "east", "west", "north", "other"],
  ownershipType: ["landlord_direct", "managed_brand", "sublease", "agency", "unknown"],
} as const;

export type ListingPaymentCycle = typeof listingRentalEnumValues.paymentCycle[number];
export type ListingUtilityType = typeof listingRentalEnumValues.utilityType[number];
export type ListingElevatorType = typeof listingRentalEnumValues.hasElevator[number];
export type ListingOrientation = typeof listingRentalEnumValues.orientation[number];
export type ListingOwnershipType = typeof listingRentalEnumValues.ownershipType[number];

export type ListingRentalFields = {
  leaseMonths?: number;
  freeRentDays?: number;
  miscUpfrontFees?: number;
  heatingType?: typeof listingRentalEnumValues.heatingType[number];
  registrationSupport?: typeof listingRentalEnumValues.registrationSupport[number];
  paymentCycle?: ListingPaymentCycle;
  agencyFeeMonths?: number;
  serviceFeeMonthly?: number;
  propertyFeeMonthly?: number;
  heatingFeeAnnual?: number;
  utilityType?: ListingUtilityType;
  floorInfo?: string;
  hasElevator?: ListingElevatorType;
  orientation?: ListingOrientation;
  ownershipType?: ListingOwnershipType;
  moveInDate?: string;
};

const memberOf = (values: readonly string[]) => (value: unknown) =>
  typeof value === "string" && values.includes(value);
const nonnegativeFee = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

function isMoveInDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const listingRentalFieldValidators = {
  paymentCycle: memberOf(listingRentalEnumValues.paymentCycle),
  agencyFeeMonths: (value: unknown) => nonnegativeFee(value) && value <= 6,
  serviceFeeMonthly: nonnegativeFee,
  propertyFeeMonthly: nonnegativeFee,
  heatingFeeAnnual: nonnegativeFee,
  utilityType: memberOf(listingRentalEnumValues.utilityType),
  floorInfo: (value: unknown) => typeof value === "string" && value.length <= 40,
  hasElevator: memberOf(listingRentalEnumValues.hasElevator),
  orientation: memberOf(listingRentalEnumValues.orientation),
  ownershipType: memberOf(listingRentalEnumValues.ownershipType),
  moveInDate: isMoveInDate,
  leaseMonths: (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 60,
  freeRentDays: (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 90,
  miscUpfrontFees: nonnegativeFee,
  heatingType: memberOf(listingRentalEnumValues.heatingType),
  registrationSupport: memberOf(listingRentalEnumValues.registrationSupport),
} satisfies Record<keyof ListingRentalFields, (value: unknown) => boolean>;

export type Listing = ListingRentalFields & {
  id: string;
  title: string;
  sourcePlatform: ListingSourcePlatform;
  sourceUrl?: string;
  rent?: number;
  area?: number;
  updatedAt?: string;
  layout: string;
  addressHint: string;
  locationRef?: import("./map-location").MapLocationRef;
  rentalType?: "entire" | "shared" | "unknown";
  isDemo?: boolean;
  /** G4: key-tag number, unique on this device, never reused. Colour is derived at runtime. */
  tagNo?: number;
  district: string;
  status: ListingStatus;
  commuteMinutes?: number;
  vetoReasons?: string[];
  /** Derived at read time in C3 priority order; never persisted. */
  vetoCodes?: import("@/lib/algorithm/veto").VetoViolation["code"][];
  anchorSummary?: string;
  commuteBasis?: string;
  scoreCommuteMinutes?: number;
  transitDetails?: import("@/lib/lbs/provider").TransitDetails;
  commuteSource?: ListingCommuteSource;
  lifeCircleScore?: number;
  compositeScore?: number;
  createdAt: string;
};
