import type { Listing } from "@/types/listing";

export function ListingDecisionSummary({ listing }: { listing: Listing }) {
  return <>
    {listing.anchorSummary && <p className="mt-2 text-sm">{listing.commuteBasis} · {listing.anchorSummary}</p>}
    {!!listing.vetoReasons?.length && <ul className="mt-2 flex flex-wrap gap-2">
      {listing.vetoReasons.map(reason => <li key={reason} className="rounded-md bg-red-50 px-2 py-1 text-sm font-medium text-red-800">{reason}</li>)}
    </ul>}
  </>;
}
