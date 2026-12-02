import { deleteCommuteResultsForListing } from "./commute-results";
import { notifyListingChange } from "./change-events";
import type { Listing, ListingRentalFields } from "@/types/listing";

const LOCAL_LISTINGS_KEY = "housefolio:listings";

export function loadLocalListings(): Listing[] {
  if (typeof window === "undefined") {
    return [];
  }

  const raw = window.localStorage.getItem(LOCAL_LISTINGS_KEY);

  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Listing[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalListing(listing: Listing) {
  if (typeof window === "undefined") {
    return;
  }

  const currentListings = loadLocalListings();
  const nextListings = [{ ...listing, updatedAt: new Date().toISOString() }, ...currentListings];

  window.localStorage.setItem(
    LOCAL_LISTINGS_KEY,
    JSON.stringify(nextListings)
  );
  notifyListingChange();
}

export function clearLocalListings() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(LOCAL_LISTINGS_KEY);
}

type EditableListing = ListingRentalFields & Pick<Listing,
  "title" | "sourceUrl" | "sourcePlatform" | "rent" | "area" | "layout" |
  "district" | "addressHint" | "locationRef" | "rentalType"
>;

export function updateLocalListing(id: string, patch: Partial<EditableListing>) {
  const listings = loadLocalListings();
  const index = listings.findIndex(item => item.id === id);
  if (index < 0) throw new Error("房源已删除。");
  const current = listings[index];
  const next = { ...current, ...patch, updatedAt: new Date().toISOString() };
  const addressChanged = next.addressHint !== current.addressHint || next.district !== current.district;
  if (addressChanged && !("locationRef" in patch)) next.locationRef = undefined;
  if (addressChanged || next.locationRef?.longitude !== current.locationRef?.longitude ||
      next.locationRef?.latitude !== current.locationRef?.latitude) {
    deleteCommuteResultsForListing(id);
    next.commuteMinutes = undefined;
    next.commuteSource = undefined;
  }
  listings[index] = next;
  window.localStorage.setItem(LOCAL_LISTINGS_KEY, JSON.stringify(listings));
  notifyListingChange();
}

export function updateListingLocation(listingId: string, locationRef: Listing["locationRef"]) {
  updateLocalListing(listingId, { locationRef });
}

export function deleteLocalListing(listingId: string): void {
  if (typeof window === "undefined") {
    return;
  }

  const nextListings = loadLocalListings().filter(
    (listing) => listing.id !== listingId
  );

  window.localStorage.setItem(LOCAL_LISTINGS_KEY, JSON.stringify(nextListings));
  // Notify after the row is gone: deleteListingCompletely calls this last, so the
  // final change event is observed with the listing already removed.
  notifyListingChange();
}
