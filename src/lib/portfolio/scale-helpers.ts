import type { ListingTag } from "@/lib/keytag/tag-numbers";
import type { Listing } from "@/types/listing";

export function prepareComparePickerListings(
  listings: readonly Listing[],
  tags: ReadonlyMap<string, ListingTag>,
  { showRejected, query }: { showRejected: boolean; query: string },
): Listing[] {
  const term = query.trim().toLowerCase();
  const number = /^#\d+$/.test(term) ? Number(term.slice(1)) : undefined;
  const tagNo = (listing: Listing) => tags.get(listing.id)?.no ?? Infinity;
  return listings.filter(listing => {
    if (!showRejected && listing.status === "rejected") return false;
    if (number !== undefined) return tagNo(listing) === number;
    return !term || [listing.title, listing.addressHint, listing.locationRef?.label, listing.district]
      .some(value => value?.toLowerCase().includes(term));
  }).sort((a, b) => Number(b.status === "shortlisted") - Number(a.status === "shortlisted") || tagNo(a) - tagNo(b));
}

export function shouldCollapseUnscheduledBucket(count: number): boolean {
  return count > 5;
}
