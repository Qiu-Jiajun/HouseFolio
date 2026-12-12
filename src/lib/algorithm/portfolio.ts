import type { Listing, ListingStatus } from "@/types/listing";

import { calculateListingRealCost } from "./cost";

export type PortfolioFilters = {
  keyword?: string;
  status?: ListingStatusFilter;
  maxMonthlyCost?: number;
  district?: string;
  rentalType?: Listing["rentalType"];
  civilUtilities?: boolean;
  elevator?: boolean;
};

export function filterListings(listings: Listing[], criteria: PortfolioFilters): Listing[] {
  const keyword = criteria.keyword?.trim().toLocaleLowerCase();
  return listings.filter(listing => {
    if (criteria.status && criteria.status !== "all" && criteria.status !== listing.status) return false;
    if (criteria.district && criteria.district !== listing.district) return false;
    if (criteria.rentalType && criteria.rentalType !== listing.rentalType) return false;
    if (criteria.civilUtilities && listing.utilityType !== "civil") return false;
    if (criteria.elevator && listing.hasElevator !== "yes") return false;
    if (criteria.maxMonthlyCost !== undefined) {
      const monthlyCost = calculateListingRealCost(listing)?.effectiveMonthlyCost;
      if (monthlyCost === undefined || monthlyCost > criteria.maxMonthlyCost) return false;
    }
    return !keyword || [listing.title, listing.district, listing.addressHint, listing.layout, listing.floorInfo]
      .some(value => value?.toLocaleLowerCase().includes(keyword));
  });
}

export type ListingStatusFilter = "all" | ListingStatus;

export type ListingSortKey =
  | "priorityFirst"
  | "createdAtDesc"
  | "rentAsc"
  | "rentDesc"
  | "commuteAsc"
  | "effectiveCostAsc"
  | "scoreDesc";

export function filterListingsByStatus(
  listings: Listing[],
  statusFilter: ListingStatusFilter
): Listing[] {
  if (statusFilter === "all") {
    return listings;
  }

  return listings.filter((listing) => listing.status === statusFilter);
}

export function compareOptionalNumberAsc(
  a: number | undefined,
  b: number | undefined
): number {
  if (a === undefined && b === undefined) return 0;
  if (a === undefined) return 1;
  if (b === undefined) return -1;
  return a - b;
}

export function compareOptionalNumberDesc(
  a: number | undefined,
  b: number | undefined
): number {
  if (a === undefined && b === undefined) return 0;
  if (a === undefined) return 1;
  if (b === undefined) return -1;
  return b - a;
}

export function sortListings(
  listings: Listing[],
  sortKey: ListingSortKey
): Listing[] {
  const nextListings = [...listings];

  return nextListings.sort((a, b) => {
    switch (sortKey) {
      case "priorityFirst":
        return Number(b.status === "shortlisted") - Number(a.status === "shortlisted")
          || compareOptionalNumberAsc(calculateListingRealCost(a)?.effectiveMonthlyCost, calculateListingRealCost(b)?.effectiveMonthlyCost)
          || compareOptionalNumberAsc(a.commuteMinutes, b.commuteMinutes)
          || b.createdAt.localeCompare(a.createdAt);

      case "rentAsc":
        return compareOptionalNumberAsc(a.rent, b.rent);

      case "rentDesc":
        return compareOptionalNumberDesc(a.rent, b.rent);

      case "commuteAsc":
        return compareOptionalNumberAsc(a.commuteMinutes, b.commuteMinutes);

      case "effectiveCostAsc":
        return compareOptionalNumberAsc(calculateListingRealCost(a)?.effectiveMonthlyCost, calculateListingRealCost(b)?.effectiveMonthlyCost);

      case "scoreDesc":
        return compareOptionalNumberDesc(a.compositeScore, b.compositeScore);

      case "createdAtDesc":
      default:
        return b.createdAt.localeCompare(a.createdAt);
    }
  });
}
