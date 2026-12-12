import { quickListingCopy } from "@/content/zh-cn";
import type { Listing } from "@/types/listing";
import type { ListingIntakeDraft } from "@/types/listing-intake";

export function buildSameCommunityCloneDraft(source: Listing): Partial<ListingIntakeDraft> {
  const { district, addressHint, locationRef, propertyFeeMonthly, heatingFeeAnnual, utilityType, hasElevator,
    ownershipType, paymentCycle, rentalType, heatingType, registrationSupport, sourcePlatform } = source;
  return { district, addressHint, communityQuery: addressHint.trim() || undefined, locationRef,
    propertyFeeMonthly, heatingFeeAnnual, utilityType, hasElevator, ownershipType, paymentCycle, rentalType, heatingType, registrationSupport, sourcePlatform };
}

type QuickListingInput = Partial<Pick<Listing, "district" | "title" | "rent" | "area" | "layout" | "floorInfo" | "rentalType">> & {
  cloneFrom?: Listing;
  community?: string;
};

export function buildQuickTempListing(input: QuickListingInput): Listing {
  const shared = input.cloneFrom ? buildSameCommunityCloneDraft(input.cloneFrom) : {};
  const { communityQuery, ...common } = shared;
  const addressHint = input.community?.trim() || communityQuery || "";
  const district = input.district?.trim() || shared.district || "";
  const layout = input.layout?.trim() || "";
  const floorInfo = input.floorInfo?.trim() || undefined;
  const { rent, area } = input;
  const title = input.title?.trim() || [addressHint || district || quickListingCopy.fallback, layout, floorInfo,
    rent ? quickListingCopy.monthlyRent(rent) : ""].filter(Boolean).join(" ");
  return { ...common, id: "listing-" + crypto.randomUUID(), createdAt: new Date().toISOString(), status: "draft",
    sourcePlatform: shared.sourcePlatform ?? "manual", rentalType: input.rentalType ?? shared.rentalType,
    district, addressHint, locationRef: addressHint === communityQuery && district === shared.district ? shared.locationRef : undefined,
    title, layout, floorInfo, rent, area };
}
