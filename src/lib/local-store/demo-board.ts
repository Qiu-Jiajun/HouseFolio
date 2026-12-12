import type { Listing } from "@/types/listing";
import { localViewingCopy as copy } from "@/content/zh-cn";
import { batchListingNotifications, batchListingNotificationsAsync, notifyListingChange } from "./change-events";
import { deleteListingCompletely } from "./listing-deletion";
import { loadLocalListings, saveLocalListing } from "./listings";
import { resetTagCounterIfNoListings } from "./listing-tags";
import { loadWorkLocations, saveWorkLocations } from "./work-locations";
import { currentLocalMinute, updateViewingState } from "./viewing-state";

export const DEMO_WORK_LOCATION_ID = "demo-work-anchor-01";
export const countDemoListings = (listings: readonly Listing[]) => listings.filter(l => l.isDemo === true).length;

export function loadDemoBoard() {
  batchListingNotifications(() => {
    const existing = new Set(loadLocalListings().map(l => l.id));
    const now = new Date().toISOString();
    const local = currentLocalMinute();
    copy.demoPlaces.forEach(([title, district, addressHint, layout], i) => {
      const id = "demo-sample-0" + (i + 1);
      if (existing.has(id)) return;
      const listing: Listing = { id, title, district, addressHint, layout, rent: [4800,5600,8600,undefined][i],
        area: [42,61,51,undefined][i], status: i === 3 ? "draft" : i === 1 ? "shortlisted" : "watching",
        isDemo: true, sourcePlatform: "manual", createdAt: now, rentalType: i === 3 ? "shared" : "entire",
        ...(i === 2 ? { utilityType: "commercial", serviceFeeMonthly: 350, vetoReasons: [copy.demoWarning] } : {}) };
      saveLocalListing(listing);
      if (i === 0) updateViewingState(listing, listing.status, { plannedViewingAt: local, expectedRating: 4, preVisitMemo: copy.demoMemo });
      if (i === 1) updateViewingState(listing, listing.status, { viewedAt: local, overallRating: 4 });
    });
    if (!loadWorkLocations().length) {
      const anchor = { id: DEMO_WORK_LOCATION_ID, isDemo: true, name: copy.demoAnchor, addressHint: copy.demoAddress, createdAt: now, updatedAt: now };
      saveWorkLocations([anchor]);
    }
  });
}

export async function clearDemoBoard() {
  await batchListingNotificationsAsync(async () => {
    for (const listing of loadLocalListings().filter(l => l.isDemo === true)) await deleteListingCompletely(listing.id);
    const anchors = loadWorkLocations();
    const kept = anchors.filter(a => !(a.id === DEMO_WORK_LOCATION_ID && "isDemo" in a && a.isDemo === true));
    if (kept.length !== anchors.length) saveWorkLocations(kept);
    if (resetTagCounterIfNoListings()) notifyListingChange();
  });
}
