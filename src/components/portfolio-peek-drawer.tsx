"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { workspaceCopy as copy, keytagCopy, detailEssentialsCopy, shellCopy, discreetCopy, uiCopy } from "@/content/zh-cn";
import { statusForDecision } from "@/lib/keytag/listing-axes";
import { updateViewingState } from "@/lib/local-store/viewing-state";
import { saveListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import { getListingContractReview } from "@/lib/local-store/listing-contract-reviews";
import { detectUnverifiedGaps } from "@/lib/evidence/unverified-gaps";
import { pickNextQuestion } from "@/lib/evidence/next-question";
import { cardFacts, type CardEntry } from "./listing-card-v3";
import { QuestionStrip } from "./question-strip";
import { KeyTag } from "./ui/key-tag";
import { useToast } from "./ui/toast";

type Props = {
  entries: CardEntry[];
  peekId?: string;
  setPeekId: (id?: string) => void;
  picked: string[];
  toggle: (id: string) => void;
  listView: boolean;
};

export function PortfolioPeekDrawer({ entries, peekId, setPeekId, picked, toggle, listView }: Props) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const toast = useToast();
  const pane = useRef<HTMLElement>(null);
  const index = entries.findIndex(e => e.listing.id === peekId);
  const entry = entries[index];
  const dirty = Object.keys(drafts).length > 0;
  const original = useRef<HTMLElement | null>(null);

  function close() {
    setPeekId();
    original.current?.focus({ preventScroll: true });
    if (dirty) toast(copy.draft);
  }
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (!peekId) return;
    if (document.activeElement instanceof HTMLElement && document.activeElement.matches(".kt-peek-trigger")) {
      original.current = document.activeElement;
    }
    pane.current?.focus({ preventScroll: true });
    pane.current?.scrollTo(0, 0);
  }, [peekId]);

  useEffect(() => {
    if (!peekId) return;
    const wide = window.matchMedia("(min-width: 1280px)");
    const hide = () => setPeekId();
    if (!wide.matches || index < 0) {
      const frame = requestAnimationFrame(hide);
      return () => cancelAnimationFrame(frame);
    }
    function keyDown(event: KeyboardEvent) {
      if (event.isComposing || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") { close(); return; }
      if (event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable=true]")) return;
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      const next = entries[index + (event.key === "ArrowDown" ? 1 : -1)];
      if (next) setPeekId(next.listing.id);
    }
    wide.addEventListener("change", hide);
    window.addEventListener("keydown", keyDown);
    return () => {
      wide.removeEventListener("change", hide);
      window.removeEventListener("keydown", keyDown);
    };
  });

  if (!entry) return null;
  const { listing, tag, record, research } = entry;
  const { rent, axes, commute, href } = cardFacts(entry);
  const review = getListingContractReview(listing.id);
  const gaps = detectUnverifiedGaps({ listing, viewing: record, review, research });
  const question = pickNextQuestion({ listing, gaps, viewing: record, review });
  const params = new URLSearchParams();
  picked.forEach(id => params.append("pick", id));
  if (listView) params.set("view", "list");
  const full = href + (params.size ? "?" + params : "");
  const field = axes.progress === "viewed" ? "postVisitImpression" : "preVisitMemo";
  const draftKey = field + ":" + listing.id;
  const memo = drafts[draftKey] ?? record?.[field] ?? "";
  const selected = picked.includes(listing.id);
  function changeMemo(text?: string) {
    const next = { ...drafts };
    if (text === undefined || text === (record?.[field] ?? "")) delete next[draftKey];
    else next[draftKey] = text;
    setDrafts(next);
  }
  function save() {
    try {
      saveListingViewingRecord({ listingId: listing.id, [field]: memo || undefined });
      changeMemo();
      toast(copy.saved);
    } catch { toast(uiCopy.saveError); }
  }

  return <aside ref={pane} className="hf-peek-drawer" aria-label={copy.peek} tabIndex={-1}
    onClickCapture={event => {
      if (dirty && event.target instanceof Element && event.target.closest("a") && !window.confirm(copy.leave)) event.preventDefault();
    }}>
    <header>
      <strong aria-live="polite">{copy.position(index + 1, entries.length)}</strong>
      <button type="button" disabled={!index} onClick={() => setPeekId(entries[index - 1].listing.id)}>{copy.previous}</button>
      <button type="button" disabled={index === entries.length - 1} onClick={() => setPeekId(entries[index + 1].listing.id)}>{copy.next}</button>
      <button type="button" onClick={close}>{shellCopy.close}</button>
    </header>
    <div className="hf-peek-identity">
      <KeyTag tag={tag} small />
      <div><h2>{listing.title}</h2>
        <p className="hf-muted text-sm">{[listing.district, listing.layout, listing.area && listing.area + "㎡"].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
    <div className="hf-peek-cost">
      <div>{keytagCopy.columns.real}<b>{rent.kind === "rent" ? keytagCopy.yuan(rent.realMonthly ?? rent.rent) : keytagCopy.pending}</b>{detailEssentialsCopy.budget}</div>
      <div>{copy.first}<b>{rent.kind === "rent" && rent.firstPayment !== undefined ? keytagCopy.yuan(rent.firstPayment) : keytagCopy.pending}</b></div>
      <div>{detailEssentialsCopy.commute}<b>{commute}</b></div>
    </div>
    {question && <QuestionStrip key={listing.id} question={{ ...question, targetHash: full + question.targetHash }} />}
    <div className="hf-peek-decisions">
      {(["prioritized", "considering", "rejected"] as const).map(decision =>
        <button type="button" key={decision} aria-pressed={axes.decision === decision} onClick={() => {
          try { updateViewingState(listing, statusForDecision(listing.status, decision)); }
          catch { toast(uiCopy.saveError); }
        }}>{copy.decisions[decision]}</button>)}
    </div>
    <div data-private="">
      <label>{copy.memo[field]}<textarea className="hf-field mt-2" rows={3} value={memo} onChange={e => changeMemo(e.target.value)} /></label>
      {dirty && <p role="status" className="hf-muted text-xs">{copy.draft}</p>}
      <button type="button" className="hf-button mt-2" onClick={save} disabled={drafts[draftKey] === undefined}>{copy.save}</button>
    </div>
    <p className="hf-covered">{discreetCopy.notes}</p>
    <footer>
      <Link className="hf-button" href={full}>{copy.full}</Link>
      <button type="button" className="hf-button hf-button-primary" disabled={!selected && picked.length >= 4}
        onClick={() => toggle(listing.id)}>{selected ? copy.remove : copy.compare}</button>
    </footer>
  </aside>;
}
