import { discreetCopy, workspaceCopy } from "@/content/zh-cn";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ListingCover, type PortfolioCoverCache } from "./listing-cover";
import { Icon } from "./ui/icon";
import { KeyTag } from "./ui/key-tag";
import type { ListingTag } from "@/lib/keytag/tag-numbers";
import { deriveListingAxes } from "@/lib/keytag/listing-axes";
import { rentDisplay } from "@/lib/keytag/rent-display";
import { isLongCommuteWalk } from "@/lib/algorithm/cost";
import type { ListingResearchRecord } from "@/types/listing-research";
import type { ChannelSpread } from "@/lib/intake/bundle-merge";
import { batchCopy, describeClaimChange, researchCopy, handoverCopy, decisionLabels, getRentalTermTags, keytagCopy as copy, shellCopy, zhCN } from "@/content/zh-cn";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";

export type CardEntry = {
  listing: Listing; tag: ListingTag; record: ListingViewingRecord | null;
  research?: ListingResearchRecord; spread?: ChannelSpread; recorded?: number; verified?: number;
};
export function cardFacts({ listing, record }: CardEntry) {
  const axes = deriveListingAxes(listing, record);
  const viewed = axes.progress === "viewed";
  const progress = copy.progress[axes.progress];
  const date = viewed ? record?.viewedAt : record?.plannedViewingAt;
  return {
    axes, progress, date, ratingLabel: viewed ? copy.rated : copy.expected,
    rating: viewed ? record?.overallRating : record?.expectedRating,
    rent: rentDisplay(listing),
    commute: listing.commuteMinutes !== undefined ? listing.commuteMinutes + zhCN.common.minute : copy.commuteMissing,
    location: [listing.district, listing.addressHint].filter(Boolean).join(" · ") || copy.locationMissing,
    href: "/portfolio/" + encodeURIComponent(listing.id),
  };
}

export function PickBox({ entry, selected, disabled, onPick, compact }: {
  compact?: boolean;
  entry: CardEntry; selected: boolean; disabled: boolean; onPick: (id: string) => void;
}) {
  return <label className="kt-pick">
    <input type="checkbox" checked={selected} disabled={disabled} onChange={() => onPick(entry.listing.id)}
      aria-label={copy.pick(entry.tag.label, entry.listing.title)} />{!compact && shellCopy.compare}
  </label>;
}

function worsened({ before, after }: { before: Partial<Listing>; after: Partial<Listing> }) {
  const costs = ["rent", "serviceFeeMonthly", "agencyFeeMonths", "propertyFeeMonthly", "heatingFeeAnnual", "miscUpfrontFees"] as const;
  const utilityIncreased = before.utilityType === "civil"
    ? after.utilityType === "commercial" || after.utilityType === "mixed" || after.utilityType === "submetered"
    : (before.utilityType === "mixed" || before.utilityType === "submetered") && after.utilityType === "commercial";
  return costs.some(key => before[key] !== undefined && after[key] !== undefined && after[key] > before[key]) ||
    utilityIncreased || (before.ownershipType !== undefined && before.ownershipType !== "sublease" && after.ownershipType === "sublease") ||
    (before.freeRentDays !== undefined && after.freeRentDays !== undefined && after.freeRentDays < before.freeRentDays);
}

export function ListingCardV3({ entry, peeking, onPeek, signed, cache, picked, selected, disabled, onPick }: {
  peeking: boolean; onPeek: (id?: string) => void;
  entry: CardEntry; signed?: boolean; cache: PortfolioCoverCache; picked: string[]; selected: boolean; disabled: boolean; onPick: (id: string) => void;
}) {
  const { listing, tag } = entry;
  const facts = cardFacts(entry);
  const rent = facts.rent;
  const latest = entry.research?.priceAndClaimHistory?.at(-1);
  const terms = getRentalTermTags(listing, "key").slice(0, 3);
  const warnings = listing.vetoReasons ?? [];
  return <article className="kt-card" data-selected={selected}
    style={{ "--tag-color": `var(--tag-${tag.color})` } as CSSProperties}>
    <div className="kt-picture">
      <ListingCover listing={listing} cache={cache} />
      <div className="kt-badges">
        {facts.axes.decision !== "considering" && <span className="kt-decision">{copy.segments[facts.axes.decision]}</span>}
        <span className="kt-progress"><Icon name={facts.axes.progress === "viewed" ? "check" : "clock"} />{facts.progress}{facts.date && " " + facts.date.slice(5, 16).replace("T", " ")}</span>
        {facts.axes.incomplete && <span>{copy.incomplete}</span>}
      </div>
    </div>
    <div className="kt-card-body">
      <div className="kt-identity"><KeyTag tag={tag} /><div>
        <h2><Link className="kt-card-link" href={{pathname: facts.href, query: {pick: picked}}}>{listing.title}</Link></h2><p>{facts.location}</p>
      </div></div>
      {signed && <span className="hf-signed">{handoverCopy.badge}</span>}
      <div className="kt-rent">{rent.kind === "rent" ? <><strong className="kt-digits">{copy.yuan(rent.rent)}</strong><small>/{zhCN.common.month}</small></> : copy.rentMissing}</div>
      {rent.kind === "rent" && <div className="kt-cost">
        {rent.realMonthly !== undefined && <span>{zhCN.rentalTerms.cardApprox} {copy.yuan(rent.realMonthly)}/{zhCN.common.month}</span>}
        <span>{rent.firstPayment === undefined ? zhCN.rentalTerms.amountUnknown : zhCN.rentalTerms.upfrontApprox + " " + copy.yuan(rent.firstPayment)}</span>
      </div>}
      <p className="kt-commute" title={listing.commuteSource && zhCN.listingCard.commuteSource[listing.commuteSource]}>{zhCN.listingCard.fields.commute} · {facts.commute}{listing.commuteSource && <> · {zhCN.listingCard.commuteSource[listing.commuteSource]}</>}{isLongCommuteWalk(listing.transitDetails?.walkingDistanceMeters) && <> · {decisionLabels.walking(listing.transitDetails!.walkingDistanceMeters!)}</>}</p>
      {entry.recorded !== undefined && entry.verified !== undefined && <p className="kt-small whitespace-nowrap">{researchCopy.compact(entry.recorded, entry.verified)}</p>}
      {(latest || entry.spread) && <div className="hf-card-change" data-warn={latest && worsened(latest)}>
        {latest && describeClaimChange(latest).map(text => <p key={text}>{text}</p>)}
        {entry.spread && <p>{batchCopy.spread(entry.spread.spread)}</p>}
      </div>}
      {listing.anchorSummary && <p className="kt-small">{[listing.commuteBasis, listing.anchorSummary].filter(Boolean).join(" · ")}</p>}
      {warnings.length > 0 && <p className="hf-covered">{discreetCopy.count(warnings.length)}</p>}
      {warnings.length > 0 && <p className="kt-veto"><span><Icon name="warning" />{warnings[0]}</span>{warnings.length > 1 && <small>{copy.others(warnings.length - 1)}</small>}</p>}
      {terms.length > 0 && <ul className="kt-terms">{terms.map(t => <li key={t}>{t}</li>)}</ul>}
      <div className="kt-card-end">
        <p className="kt-facts"><span>{listing.area === undefined ? copy.areaMissing : listing.area + "㎡"}</span><span>{listing.layout || copy.layoutMissing}</span></p>
        <div className="kt-card-foot">
          <span>{facts.ratingLabel} {facts.rating ? facts.rating + "/5" : zhCN.common.pending}</span>
          <button type="button" className="kt-peek-trigger" aria-expanded={peeking}
            onClick={() => onPeek(peeking ? undefined : listing.id)}>{workspaceCopy.peek}</button>
          <PickBox entry={entry} selected={selected} disabled={disabled} onPick={onPick} />
        </div>
      </div>
    </div>
  </article>;
}
