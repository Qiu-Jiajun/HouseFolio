export type ListingViewingRecord = {
  listingId: string;
  expectedRating?: number;
  overallRating?: number;
  preVisitMemo?: string;
  postVisitImpression?: string;
  plannedViewingAt?: string;
  viewedWithoutTime?: true;
  viewedAt?: string;
  updatedAt: string;
};
