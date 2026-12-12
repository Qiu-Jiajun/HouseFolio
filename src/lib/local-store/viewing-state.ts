import type { Listing, ListingStatus } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { getListingViewingRecord, saveListingViewingRecord } from "./listing-viewing-records";
import { saveListingStatus } from "./listing-status";

export function isListingViewed(status: ListingStatus, record: ListingViewingRecord | null) {
  return Boolean(record?.viewedAt || record?.viewedWithoutTime || status === "visited");
}

export function currentLocalMinute() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

type ViewingPatch = Partial<Omit<ListingViewingRecord, "listingId" | "updatedAt">>;

export function updateViewingState(
  listing: Pick<Listing, "id" | "status">,
  nextStatus: ListingStatus,
  patch: ViewingPatch = {},
  resetViewed = false,
) {
  const record = getListingViewingRecord(listing.id);
  const changes = { ...patch };
  if (resetViewed) {
    changes.viewedAt = undefined;
    changes.viewedWithoutTime = undefined;
    if (nextStatus === "visited") nextStatus = "watching";
  } else if (nextStatus === "visited" && listing.status !== "visited" && !record?.viewedAt) {
    changes.viewedAt = changes.viewedAt || record?.viewedAt || currentLocalMinute();
  } else if (listing.status === "visited" && !record?.viewedAt && !changes.viewedAt) {
    changes.viewedWithoutTime = true;
  }
  if (changes.viewedAt) {
    changes.viewedWithoutTime = undefined;
    const firstVisit = !isListingViewed(listing.status, record);
    if (firstVisit && nextStatus === listing.status && ["draft", "watching"].includes(nextStatus)) {
      nextStatus = "visited";
    }
  }
  if (Object.keys(changes).length) saveListingViewingRecord({ listingId: listing.id, ...changes });
  if (nextStatus !== listing.status) saveListingStatus(listing.id, nextStatus);
  return nextStatus;
}
