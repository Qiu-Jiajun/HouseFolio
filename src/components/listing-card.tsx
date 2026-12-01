import { ListingDecisionSummary } from "./listing-decision-summary";
import Link from "next/link";
import { ListingCardCoverPhoto } from "@/components/listing-card-cover-photo";
import { transitDetailText, getRentalTermTags, portfolioCompareSelectionCopy, uiCopy, zhCN } from "@/content/zh-cn";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import type { Listing } from "@/types/listing";

type ListingCardProps = {
  listing: Listing;
  selectable?: boolean;
  selected?: boolean;
  selectionDisabled?: boolean;
  onToggleSelect?: (listingId: string) => void;
  onDelete?: (listingId: string) => void;
  deleteDisabled?: boolean;
};

export function ListingCard({
  listing,
  selectable = false,
  selected = false,
  selectionDisabled = false,
  onToggleSelect,
  onDelete,
  deleteDisabled = false,
}: ListingCardProps) {
  const detailUrl = "/portfolio/" + encodeURIComponent(listing.id);
  const cost = calculateListingRealCost(listing);
  const terms = getRentalTermTags(listing, "key");
  return (
    <article className="hf-listing-card" data-selected={selected}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-flex rounded-full bg-[#eeeee3] px-2.5 py-1 text-xs text-[#526037]">
            {zhCN.common.listingStatus[listing.status]}
          </span>
          <h2 className="mt-3 text-xl font-semibold leading-7">
            <Link href={detailUrl} className="hover:underline">
              {listing.title}
            </Link>
          </h2>
          <p className="hf-muted mt-1 text-sm">
            {[listing.district, listing.addressHint].filter(Boolean).join(" · ") || "位置待补充"}
          </p>
        </div>
        {selectable ? (
          <button
            type="button"
            className={
              selected
                ? "hf-button hf-button-primary shrink-0 !px-3"
                : "hf-button shrink-0 !px-3"
            }
            disabled={selectionDisabled}
            aria-pressed={selected}
            onClick={() => onToggleSelect?.(listing.id)}
          >
            {selected
              ? portfolioCompareSelectionCopy.cardSelected
              : portfolioCompareSelectionCopy.cardSelect}
          </button>
        ) : null}
      </div>
      <ListingCardCoverPhoto listingId={listing.id} title={listing.title} />
      <dl className="grid grid-cols-2 gap-4 border-y border-[#e2dfd2] py-4">
        <div>
          <dt className="hf-muted text-xs">{zhCN.listingCard.fields.rent}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">
            {listing.rent === undefined ? "待补充" : "¥" + listing.rent.toLocaleString("zh-CN")}
            {listing.rent !== undefined && <span className="hf-muted ml-1 text-xs font-normal">
              /{zhCN.common.month}
            </span>}
          </dd>
          {cost && (
            <dd className="mt-1 text-sm font-medium text-[#526037]">
              {zhCN.rentalTerms.cardApprox} ¥{cost.effectiveMonthlyCost.toLocaleString("zh-CN")}/{zhCN.common.month}
            </dd>
          )}
          {cost?.initialCashflow !== undefined && (
            <dd className="hf-muted mt-1 text-xs">{zhCN.rentalTerms.upfrontApprox} ¥{cost.initialCashflow.toLocaleString("zh-CN")}</dd>
          )}
        </div>
        <div>
          <dt className="hf-muted text-xs">
            {zhCN.listingCard.fields.commute}
          </dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">
            {typeof listing.commuteMinutes === "number"
              ? listing.commuteMinutes + zhCN.common.minute
              : zhCN.common.pending}
          </dd>
          {listing.transitDetails && transitDetailText(listing.transitDetails) && (
            <dd className="mt-1 text-xs">{transitDetailText(listing.transitDetails)}</dd>
          )}
          {listing.commuteSource ? (
            <dd className="hf-muted mt-1 text-xs">
              {listing.commuteSource === "cachedTransit"
                ? zhCN.listingCard.commuteSource.cachedTransit
                : zhCN.listingCard.commuteSource.listing}
            </dd>
          ) : null}
        </div>
      </dl>
      <div className="hf-muted mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <span>
          {listing.area === undefined ? "待补充" : listing.area + zhCN.common.sqm}
        </span>
        <span>{listing.layout || "待补充"}</span>
        <span>
          {zhCN.listingCard.fields.referenceScore}{" "}
          {typeof listing.compositeScore === "number"
            ? listing.compositeScore.toFixed(1) + " / 10"
            : zhCN.common.pending}
        </span>
      </div>
      <ListingDecisionSummary listing={listing} />
      {terms.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {terms.map((tag) => (
            <li key={tag} className="rounded-full bg-[#f0eee5] px-2 py-1 text-xs text-[#57594a]">{tag}</li>
          ))}
        </ul>
      )}
      <details className="mt-2">
        <summary>{uiCopy.scoreDetails}</summary>
        <p className="hf-muted mb-3 text-sm leading-6">
          {zhCN.listingCard.referenceScoreNote}
        </p>
        <p className="hf-muted text-sm">
          {zhCN.listingCard.fields.lifeCircle}：
          {typeof listing.lifeCircleScore === "number"
            ? listing.lifeCircleScore.toFixed(1)
            : zhCN.common.pending}
        </p>
      </details>
      <div className="mt-3 flex items-start justify-between gap-3">
        <Link href={detailUrl} className="hf-button">
          {zhCN.listingCard.actions.viewDetails}
        </Link>
        {onDelete ? (
          <details className="text-right">
            <summary>{uiCopy.manage}</summary>
            <button
              type="button"
              onClick={() => onDelete(listing.id)}
              disabled={deleteDisabled}
              className="hf-button hf-button-danger"
            >
              {zhCN.listingCard.actions.deleteListing}
            </button>
          </details>
        ) : null}
      </div>
    </article>
  );
}
