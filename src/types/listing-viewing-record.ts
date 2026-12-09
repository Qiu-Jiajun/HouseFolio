import type { InspectionChecks } from "@/lib/viewing/inspection-checklist";

export type ListingViewingRecord = {
  listingId: string;
  contactName?: string;
  contactChannel?: string;
  verbalPromises?: string;
  inspectionChecks?: InspectionChecks;
  expectedRating?: number;
  overallRating?: number;
  preVisitMemo?: string;
  postVisitImpression?: string;
  plannedViewingAt?: string;
  viewedWithoutTime?: true;
  viewedAt?: string;
  updatedAt: string;
};
