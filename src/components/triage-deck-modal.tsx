"use client";
import { useEffect, useId, useReducer, useRef, useState, type CSSProperties } from "react";
import { fieldCopy as copy, keytagCopy, uiCopy, zhCN } from "@/content/zh-cn";
import { currentTriageId, dragStyleValue, openTriage, triageReducer, type TriageDecision } from "@/lib/keytag/triage-machine";
import { statusForDecision } from "@/lib/keytag/listing-axes";
import { updateViewingState } from "@/lib/local-store/viewing-state";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import type { ListingStatus } from "@/types/listing";
import { ListingCardCoverPhoto } from "./listing-card-cover-photo";
import { cardFacts, type CardEntry } from "./listing-card-v3";
import { KeyTag } from "./ui/key-tag";
import { Modal } from "./ui/modal";

export function TriageDeckModal({ entries, onClose }: { entries: CardEntry[]; onClose: () => void }) {
  const titleId = useId();
  const [state, dispatch] = useReducer(triageReducer, entries.map(e => e.listing.id), openTriage);
  const original = useRef(new Map<string, ListingStatus>());
  const startX = useRef<number | null>(null);
  const lock = useRef(false);
  const [dx, setDx] = useState(0);
  const [error, setError] = useState("");
  const entry = entries.find(item => item.listing.id === currentTriageId(state));
  const facts = entry && cardFacts(entry);
  useEffect(() => {
    if (!state.leaving) return;
    const timer = window.setTimeout(() => { dispatch({ type: "leaveDone" }); lock.current = false; }, 180);
    return () => window.clearTimeout(timer);
  }, [state.leaving]);
  function decide(decision: TriageDecision) {
    if (lock.current || !entry || state.leaving) return;
    try {
      const listing = getAllClientListings().find(l => l.id === entry.listing.id);
      if (listing && decision !== "skip") {
        original.current.set(listing.id, listing.status);
        updateViewingState(listing, statusForDecision(listing.status, decision));
      }
      lock.current = true;
      setError(""); setDx(0); dispatch({ type: "decide", decision });
    } catch { setError(uiCopy.saveError); }
  }
  function undo() {
    const last = state.history.at(-1);
    if (!last || lock.current || state.leaving) return;
    try {
      const listing = getAllClientListings().find(item => item.id === last.id);
      const previous = original.current.get(last.id);
      if (listing && previous && last.decision !== "skip") updateViewingState(listing, previous);
      setError(""); dispatch({ type: "undo" });
    } catch { setError(uiCopy.saveError); }
  }
  return <Modal open titleId={titleId} onClose={onClose}><div onKeyDown={event => {
    if (event.repeat) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") { event.preventDefault(); undo(); }
    const action = ({ ArrowLeft: "rejected", ArrowDown: "skip", ArrowRight: "prioritized" } as const)[event.key as "ArrowLeft" | "ArrowDown" | "ArrowRight"];
    if (action) { event.preventDefault(); decide(action); }
  }}>
    <h2 id={titleId} data-modal-autofocus tabIndex={-1} className="text-xl font-semibold">{entry ? copy.triage : copy.deckDone}</h2>
    {entry && facts ? <>
      <p className="hf-muted">{state.index + 1} / {state.queue.length}</p>
      <article className="hf-triage-card hf-panel my-4" data-leaving={state.leaving ?? undefined} style={{ "--dx": dragStyleValue(dx) } as CSSProperties}
        onPointerDown={e => { if (!lock.current) { startX.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); } }}
        onPointerMove={e => { if (startX.current !== null) setDx(e.clientX - startX.current); }}
        onPointerCancel={() => { startX.current = null; setDx(0); }}
        onPointerUp={e => { const delta = startX.current === null ? 0 : e.clientX - startX.current; startX.current = null; setDx(0);
          if (Math.abs(delta) >= 64) decide(delta < 0 ? "rejected" : "prioritized"); }}>
        <ListingCardCoverPhoto listingId={entry.listing.id} title={entry.listing.title} />
        <div className="my-2 flex items-center gap-3"><KeyTag tag={entry.tag} /><h3>{entry.listing.title}</h3></div>
        <p>{facts.location}</p><p>{facts.rent.kind === "rent" ? keytagCopy.yuan(facts.rent.rent) : keytagCopy.rentMissing}</p>
        {facts.rent.kind === "rent" && facts.rent.realMonthly !== undefined && <p>{zhCN.rentalTerms.realMonthlyApprox} {keytagCopy.yuan(facts.rent.realMonthly)}</p>}
        <p>{zhCN.listingCard.fields.commute} · {facts.commute}</p>
        {entry.listing.vetoReasons?.[0] && <p className="kt-veto">{entry.listing.vetoReasons[0]}</p>}
      </article>
      <div className="flex flex-wrap gap-2">{(["rejected","skip","prioritized"] as const).map(action =>
        <button key={action} disabled={!!state.leaving} className="hf-button min-h-11" onClick={() => decide(action)}>
          {action === "skip" ? copy.skip : action === "prioritized" ? copy.decisions.prioritized + " →" : "← " + copy.decisions.rejected}</button>)}</div>
    </> : <p className="my-4">{(["rejected","skip","prioritized"] as const).map(action =>
      (action === "skip" ? copy.skip : copy.decisions[action]) + " " + state.history.filter(item => item.decision === action).length).join(" · ")}</p>}
    {error && <p role="alert">{error}</p>}
    <div className="mt-4 flex gap-2"><button disabled={!!state.leaving || !state.history.length} className="hf-button min-h-11" onClick={undo}>{copy.undoLast}</button>
      <button className="hf-button min-h-11" onClick={onClose}>{copy.close}</button></div>
  </div></Modal>;
}
