import type { Listing, ListingStatus } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { isListingViewed } from "@/lib/local-store/viewing-state";

export type ViewingProgress = "unscheduled" | "scheduled" | "viewed";
export type Decision = "considering" | "prioritized" | "rejected";
export type ListingAxes = { progress: ViewingProgress; viewedWithoutTime: boolean; decision: Decision; incomplete: boolean };

/**
 * A6: "viewed" is decided ONLY by RC1's isListingViewed (covers viewedAt,
 * viewedWithoutTime and legacy status=visited). Rejection never implies viewed.
 */
export function deriveListingAxes(listing: Pick<Listing, "status">, record: ListingViewingRecord | null): ListingAxes {
  const viewed = isListingViewed(listing.status, record);
  const viewedWithoutTime = viewed && !record?.viewedAt;
  const progress: ViewingProgress = viewed ? "viewed" : record?.plannedViewingAt ? "scheduled" : "unscheduled";
  const decision: Decision = listing.status === "shortlisted" ? "prioritized" : listing.status === "rejected" ? "rejected" : "considering";
  return { progress, viewedWithoutTime, decision, incomplete: listing.status === "draft" };
}

/** Decision → stored status. "considering" keeps draft/watching/visited untouched (no silent rewrite). */
export function statusForDecision(current: ListingStatus, next: Decision): ListingStatus {
  if (next === "prioritized") return "shortlisted";
  if (next === "rejected") return "rejected";
  return current === "draft" || current === "visited" || current === "watching" ? current : "watching";
}

/** C2 segments: 进行中 = not rejected; 优先 ⊂ 进行中; 已排除. No 「全部」. */
export function portfolioSegmentCounts(listings: Pick<Listing, "status">[]) {
  const rejected = listings.filter((l) => l.status === "rejected").length;
  const prioritized = listings.filter((l) => l.status === "shortlisted").length;
  return { active: listings.length - rejected, prioritized, rejected };
}
