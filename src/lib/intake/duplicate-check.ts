import type { Listing } from "@/types/listing";
import type { ListingIntakeDraft } from "@/types/listing-intake";

export function normalizeSourceUrl(value?: string) {
  if (!value) return;
  try {
    const url = new URL(value);
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|share|track|spm$|from$|source$|xsec_|timestamp$)/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return url.origin + url.pathname.replace(/\/+$/, "") + url.search;
  } catch { return; }
}
export function findPotentialDuplicateListings(draft: ListingIntakeDraft, existing: Listing[]) {
  const url = normalizeSourceUrl(draft.sourceUrl);
  const address = (draft.communityQuery || draft.addressHint || "").replace(/\s/g, "");
  return existing.filter(item => {
    if (url && url === normalizeSourceUrl(item.sourceUrl)) return true;
    const other = item.addressHint.replace(/\s/g, "");
    return address.length >= 2 && other.length >= 2 && (address.includes(other) || other.includes(address)) &&
      draft.rent !== undefined && item.rent !== undefined && Math.abs(draft.rent - item.rent) <= 100 &&
      Boolean(draft.layout) && draft.layout === item.layout;
  });
}
