"use client";

import { useState } from "react";
import { batchCopy, describeClaimChange, evidenceCopy as copy, researchCopy as research } from "@/content/zh-cn";
import { deriveFieldEvidence, verifiedCount } from "@/lib/evidence/field-evidence";
import { computeCommunityChannelSpreads, type ChannelSpread } from "@/lib/intake/bundle-merge";
import { getListingContractReview } from "@/lib/local-store/listing-contract-reviews";
import { getListingResearch, getListingResearchRecords, saveListingResearch } from "@/lib/local-store/listing-research";
import { getListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import { loadLocalListings } from "@/lib/local-store/listings";
import type { Listing } from "@/types/listing";
import { CORE_EVIDENCE_FIELDS, EVIDENCE_LEVELS, type CoreEvidenceField, type ListingResearchRecord } from "@/types/listing-research";

function evidence(listing: Listing, record?: ListingResearchRecord | null) {
  return deriveFieldEvidence(listing, record, getListingViewingRecord(listing.id), getListingContractReview(listing.id));
}

function spreadText(range: ChannelSpread) {
  return batchCopy.spread(range.spread) + " · ¥" + range.min + "–" + range.max;
}

export function comparisonResearch(all: Listing[], selected: Listing[]) {
  const records = getListingResearchRecords();
  const spreads = computeCommunityChannelSpreads(all, records);
  return new Map(selected.map(listing => {
    const record = records.find(item => item.listingId === listing.id);
    const change = record?.priceAndClaimHistory?.at(-1);
    const spread = spreads.get(listing.id);
    return [listing.id, {
      progress: research.progress(verifiedCount(evidence(listing, record))),
      change: change ? describeClaimChange(change).join(" · ") : undefined,
      spread: spread && spreadText(spread),
    }];
  }));
}

export function ListingResearchPanel({ listing, record }: { listing: Listing; record: ListingResearchRecord | null }) {
  const [error, setError] = useState(false);
  const fields = evidence(listing, record);
  const count = verifiedCount(fields);
  const spread = computeCommunityChannelSpreads(loadLocalListings()).get(listing.id);
  const changes = record?.priceAndClaimHistory?.slice().reverse();
  const clues = record?.precheckAnnotations;
  function adjust(field: CoreEvidenceField, value: string) {
    const current = getListingResearch(listing.id);
    const fieldEvidence = { ...current?.fieldEvidence };
    const level = EVIDENCE_LEVELS.find(item => item === value);
    if (level) fieldEvidence[field] = { level, updatedAt: new Date().toISOString() };
    else delete fieldEvidence[field];
    try {
      saveListingResearch({ ...current, listingId: listing.id, fieldEvidence });
      setError(false);
    } catch { setError(true); }
  }

  return <section id="detail-research" className="hf-panel space-y-5 [overflow-wrap:anywhere]">
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{copy.title}</h2>
        <span className="font-medium text-emerald-800">{research.progress(count)}</span>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden="true">{CORE_EVIDENCE_FIELDS.map((key, i) =>
        <span key={key} className={"h-1.5 flex-1 rounded-full " + (i < count ? "bg-emerald-700" : "bg-stone-200")} />)}</div>
      <p className="hf-muted mt-3 text-sm leading-6">{research.hint}</p>
    </div>
    {error && <p role="alert" className="text-red-800">{research.failed}</p>}
    <div className="grid gap-x-6 gap-y-2 lg:grid-cols-2">
      {fields.map(({ field, manual, level, automatic }) => <div key={field}
        className="flex flex-wrap items-center justify-between gap-1 border-b border-stone-200 pb-2">
        <div className="text-sm font-medium">{copy.fields[field]}
          {manual && <small className="hf-muted block">{copy.manual}</small>}
        </div>
        <select aria-label={copy.fields[field]} className="hf-field min-h-11 max-w-full text-sm"
          style={{ width: "auto" }} value={manual ? level : ""} onChange={event => adjust(field, event.target.value)}>
          <option value="">{manual ? copy.auto : automatic ? copy.levels[automatic] : copy.missing}</option>
          {EVIDENCE_LEVELS.map(item => <option key={item} value={item}>{manual && level === item ? copy.levels[item] : research.choose(copy.levels[item])}</option>)}
        </select>
      </div>)}
    </div>
    {(spread || !!changes?.length) && <div id="detail-price-history" className="space-y-2">
      <h3 className="font-semibold">{research.history}</h3>
      {spread && <p className="text-sm font-medium text-emerald-800">{spreadText(spread)}</p>}
      {changes?.map((change, i) => <div key={i} className="flex flex-wrap gap-x-4 text-sm leading-6">
        <time className="hf-muted" dateTime={change.changedAt}>{change.changedAt.slice(0, 10)}</time>
        <ul>{describeClaimChange(change).map(line => <li key={line}>{line}</li>)}</ul>
      </div>)}
    </div>}
    {record?.surroundingNotes && <div><h3 className="font-semibold">{research.nearby}</h3>
      <p className="mt-1 whitespace-pre-line text-sm leading-6">{record.surroundingNotes}</p></div>}
    {!!clues?.length && <div id="detail-precheck" className="space-y-2">
      <h3 className="font-semibold">{research.precheck}</h3>
      {clues.map((clue, i) => <div key={i} className="rounded-xl bg-stone-50 p-3 text-sm leading-6">
        <strong className={clue.severity === "risk" ? "text-red-800" : clue.severity === "warn" ? "text-amber-800" : "text-emerald-800"}>
          {research.severity[clue.severity]} · {clue.title}
        </strong>
        <p>{clue.detail}</p>
      </div>)}
    </div>}
  </section>;
}
