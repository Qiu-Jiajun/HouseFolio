"use client";

import { discreetCopy } from "@/content/zh-cn";
import { useState } from "react";
import { aiPatchCopy as patch, aiSurfaceCopy as ui } from "@/content/zh-cn";
import { adoptAiQuestion } from "@/lib/ai/review-patch-import";
import { detectUnverifiedGaps, type UnverifiedGap } from "@/lib/evidence/unverified-gaps";
import { getListingContractChecklist, safeQuestion } from "@/lib/local-store/listing-contract-checklists";
import { deletePrecheckAnnotation, togglePrecheckAnnotationCollapsed } from "@/lib/local-store/listing-research";
import type { PrecheckAnnotation } from "@/types/listing-research";
import { batchCopy, describeClaimChange, evidenceCopy as copy, researchCopy as research } from "@/content/zh-cn";
import { deriveFieldEvidence, isContractConflictFreeUnmatched, isManualWithoutFact, recordedCount, verifiedCount } from "@/lib/evidence/field-evidence";
import { computeCommunityChannelSpreads, type ChannelSpread } from "@/lib/intake/bundle-merge";
import { getListingContractReview } from "@/lib/local-store/listing-contract-reviews";
import { getListingResearch, getListingResearchRecords, saveListingResearch } from "@/lib/local-store/listing-research";
import { getListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import { loadLocalListings } from "@/lib/local-store/listings";
import type { Listing } from "@/types/listing";
import { CORE_EVIDENCE_FIELDS, EVIDENCE_LEVELS, type CoreEvidenceField, type ListingResearchRecord } from "@/types/listing-research";

function study(listing: Listing, record?: ListingResearchRecord | null) {
  const viewing = getListingViewingRecord(listing.id);
  const review = getListingContractReview(listing.id);
  const fields = deriveFieldEvidence(listing, record, viewing, review);
  const gaps = detectUnverifiedGaps({ listing, research: record, viewing, review, evidence: fields });
  return { fields, gaps, review };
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
    const { fields, gaps } = study(listing, record);
    const ai = record?.precheckAnnotations?.filter(n => n.source === "external-ai");
    return [listing.id, {
      progress: research.compact(recordedCount(fields), verifiedCount(fields)),
      highCount: gaps.filter(g => g.severity === "P0").length,
      aiCount: ai?.length ?? 0,
      latest: ai?.at(-1)?.title,
      change: change ? describeClaimChange(change).join(" · ") : undefined,
      spread: spread && spreadText(spread),
    }];
  }));
}

export function ListingResearchPanel({ listing, record }: { listing: Listing; record: ListingResearchRecord | null }) {
  const [error, setError] = useState(false);
  const { fields, gaps, review } = study(listing, record);
  const count = verifiedCount(fields);
  const spread = computeCommunityChannelSpreads(loadLocalListings()).get(listing.id);
  const changes = record?.priceAndClaimHistory?.slice().reverse();
  const clues = record?.precheckAnnotations?.filter(n => n.source !== "external-ai");
  const cards = record?.precheckAnnotations?.filter(n => n.source === "external-ai");
  const questions = new Set(getListingContractChecklist(listing.id).map(item => item.text));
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
        <span className="font-medium text-[var(--brand)]">{copy.progress(recordedCount(fields), count)}</span>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden="true">{CORE_EVIDENCE_FIELDS.map((key, i) =>
        <span key={key} className={"h-1.5 flex-1 rounded-full " + (i < count ? "bg-[var(--brand)]" : "bg-stone-200")} />)}</div>
      <p className="mt-2 text-sm font-medium">{copy.pending(gaps.length, gaps.filter(g => g.severity === "P0").length)}</p>
      <p className="hf-muted mt-1 text-sm leading-6">{research.hint}</p>
    </div>
    <div data-private=""><GapList gaps={gaps} /></div>
    {(gaps.length > 0 || !!clues?.length || !!cards?.length) &&
      <p className="hf-covered">{discreetCopy.count(gaps.length + (clues?.length ?? 0) + (cards?.length ?? 0))}</p>}
    {!!cards?.length && <section data-private="" id="detail-ai" className="space-y-3">
      <h3 className="text-lg font-semibold">{patch.external} · {cards.length}</h3>
      <p className="hf-muted text-sm">{ui.hint}</p>
      {cards.map(card => <AiCard key={card.id} listingId={listing.id} card={card}
        adopted={questions.has(safeQuestion(card.suggestedQuestion || card.title))} />)}
    </section>}
    {error && <p role="alert" className="text-red-800">{research.failed}</p>}
    <div className="grid gap-x-6 gap-y-2 lg:grid-cols-2">
      {fields.map(item => {
        const { field, manual, level, automatic } = item;
        return <div key={field}
        className="flex flex-wrap items-center justify-between gap-1 border-b border-stone-200 pb-2">
        <div className="text-sm font-medium">{copy.fields[field]}
          {manual && <small className="hf-muted block">{isManualWithoutFact(item) ? copy.missingFact : copy.manual}</small>}
        </div>
        <select aria-label={copy.fields[field]} className="hf-field min-h-11 max-w-full text-sm"
          style={{ width: "auto" }} value={manual ? level : ""} onChange={event => adjust(field, event.target.value)}>
          <option value="">{manual ? copy.auto : automatic ? copy.levels[automatic] : copy.missing}</option>
          {EVIDENCE_LEVELS.map(item => <option key={item} value={item}>{manual && level === item ? copy.levels[item] : research.choose(copy.levels[item])}</option>)}
        </select>
        {level !== "L3" && isContractConflictFreeUnmatched(review, field) &&
          <small className="hf-muted w-full">{copy.unmatched}</small>}
        {field === "totalMonthlyFees" && <small className="hf-muted w-full">{copy.fees(listing)}</small>}
      </div>;
      })}
    </div>
    {(spread || !!changes?.length) && <div id="detail-price-history" className="space-y-2">
      <h3 className="font-semibold">{research.history}</h3>
      {spread && <p className="text-sm font-medium text-[var(--brand)]">{spreadText(spread)}</p>}
      {changes?.map((change, i) => <div key={i} className="flex flex-wrap gap-x-4 text-sm leading-6">
        <time className="hf-muted" dateTime={change.changedAt}>{change.changedAt.slice(0, 10)}</time>
        <ul>{describeClaimChange(change).map(line => <li key={line}>{line}</li>)}</ul>
      </div>)}
    </div>}
    {record?.surroundingNotes && <div><h3 className="font-semibold">{research.nearby}</h3>
      <p className="mt-1 whitespace-pre-line text-sm leading-6">{record.surroundingNotes}</p></div>}
    {!!clues?.length && <div data-private="" id="detail-precheck" className="space-y-2">
      <h3 className="font-semibold">{research.precheck}</h3>
      {clues.map((clue, i) => <div key={i} className="rounded-xl bg-stone-50 p-3 text-sm leading-6">
        <strong className={clue.severity === "risk" ? "text-red-800" : clue.severity === "warn" ? "text-amber-800" : "text-[var(--brand)]"}>
          {research.severity[clue.severity]} · {clue.title}
        </strong>
        <p>{clue.detail}</p>
      </div>)}
    </div>}
  </section>;
}

function GapList({ gaps }: { gaps: UnverifiedGap[] }) {
  return <section id="detail-gaps" className="space-y-3">
    <h3 className="text-lg font-semibold">{ui.gaps}</h3>
    {!gaps.length && <p className="hf-muted text-sm">{ui.clear}</p>}
    <div className="grid gap-4 lg:grid-cols-2">
      {(["P0", "P1"] as const).map(priority => {
        const group = gaps.filter(gap => gap.severity === priority);
        if (!group.length) return null;
        return <section key={priority} className="rounded-xl bg-stone-50 px-4 py-3" data-priority={priority}>
          <h4 className={"mb-1 text-sm font-semibold " + (priority === "P0" ? "text-red-800" : "text-amber-800")}>
            {ui.priority[priority]} · {ui.items(group.length)}
          </h4>
          {group.map(gap => <details className="border-t border-stone-200 text-sm leading-6" key={gap.id}>
            <summary className="min-h-11 cursor-pointer py-2.5 font-medium">{gap.title}</summary>
            <p className="hf-muted">{gap.reason}</p>
            <p className="mt-1 pb-3">{gap.suggestedAction}</p>
          </details>)}
        </section>;
      })}
    </div>
  </section>;
}

function AiCard({ listingId, card, adopted }: { listingId: string; card: PrecheckAnnotation; adopted: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  function perform(action: () => void) {
    try { action(); setFailed(false); }
    catch { setFailed(true); }
  }
  return <article className="rounded-xl border border-stone-200 p-4 text-sm leading-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <strong className={card.severity === "risk" ? "text-red-800" : "text-[var(--brand)]"}>
          {patch.kind[card.kind ?? "clue"]}
        </strong>
        <span className="hf-muted">{card.modelLabel || patch.external}</span>
        <time className="hf-muted" dateTime={card.createdAt}>{card.createdAt.slice(0, 10)}</time>
      </div>
      <button type="button" className="min-h-11 min-w-11 font-medium underline" aria-expanded={!card.collapsed}
        onClick={() => perform(() => togglePrecheckAnnotationCollapsed(listingId, card.id, !card.collapsed))}>
        {card.collapsed ? ui.expand : ui.fold}
      </button>
    </div>
    <h4 className="font-semibold">{card.title}</h4>
    {!card.collapsed && <>
      <p className="whitespace-pre-line">{card.detail}</p>
      {card.suggestedQuestion && <p className="my-2 border-l-2 border-lime-700 pl-3">{card.suggestedQuestion}</p>}
      {!!card.references?.length && <details className="hf-muted">
        <summary className="min-h-11 cursor-pointer py-2.5">{ui.sources}</summary>
        <ul>{card.references.map((ref, index) => <li key={index}>{ref}</li>)}</ul>
      </details>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className="hf-button min-h-11" disabled={adopted}
          onClick={() => perform(() => adoptAiQuestion(listingId, card.id))}>{adopted ? ui.adopted : ui.adopt}</button>
        {!confirming && <button type="button" className="min-h-11 min-w-11 text-red-800"
          onClick={() => setConfirming(true)}>{ui.remove}</button>}
      </div>
      {confirming && <div className="mt-2 flex flex-wrap items-center gap-2">
        <p>{ui.removeHint}</p>
        <button type="button" className="hf-button" onClick={() => setConfirming(false)}>{ui.cancel}</button>
        <button type="button" className="hf-button hf-button-danger"
          onClick={() => perform(() => deletePrecheckAnnotation(listingId, card.id))}>{ui.confirm}</button>
      </div>}
    </>}
    {failed && <p className="hf-error" role="alert">{research.failed}</p>}
  </article>;
}
