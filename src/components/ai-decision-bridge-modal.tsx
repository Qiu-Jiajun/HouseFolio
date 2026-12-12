"use client";

import { useEffect, useId, useRef, useState } from "react";
import { aiBridgeCopy as copy, aiPatchCopy as patch } from "@/content/zh-cn";
import { AI_BRIEF_LIMIT, buildAiDecisionBrief } from "@/lib/ai/decision-context-export";
import { applyAiReviewPatch, parseAiReviewPatch } from "@/lib/ai/review-patch-import";
import { downloadShareBlob } from "@/lib/compare/share-export";
import { useDiscreetMode } from "@/lib/local-store/discreet-mode";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import type { ReviewPreviewItem } from "@/types/ai-review-patch";
import type { AiDecisionBrief } from "@/types/ai-workspace-context";
import { Modal } from "./ui/modal";

type BridgeProps = { mode: keyof typeof copy.entry; initialIds: readonly string[] };

export function AiDecisionBridge(props: BridgeProps) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" aria-haspopup="dialog" className="hf-button hf-ask" onClick={() => setOpen(true)}>
      {copy.entry[props.mode]}
    </button>
    {open && <BridgeModal {...props} onClose={() => setOpen(false)} />}
  </>;
}

function BridgeModal({ mode, initialIds, onClose }: BridgeProps & { onClose: () => void }) {
  const titleId = useId();
  const [inbound, setInbound] = useState(false);
  const discreet = useDiscreetMode();
  const [withNotes, setWithNotes] = useState(false);
  const [choices] = useState(() => {
    const all = getAllClientListings();
    const tags = getListingTagMap(all);
    return all.map(l => ({ id: l.id, title: l.title, tag: "#" + tags.get(l.id)!.label,
      priority: l.status === "shortlisted" })).sort((a, b) => Number(b.priority) - Number(a.priority));
  });
  const [ids, setIds] = useState(() => {
    const preset = initialIds.length ? initialIds : choices.filter(c => c.priority).map(c => c.id);
    return preset.filter(id => choices.some(c => c.id === id)).slice(0, AI_BRIEF_LIMIT);
  });
  const full = ids.length === AI_BRIEF_LIMIT;
  const [draft, setDraft] = useState("");
  return <Modal open titleId={titleId} onClose={onClose}>
    <section className="hf-bridge">
      <header className="hf-bridge-line">
        <h2 id={titleId}>{copy.entry[mode]}</h2>
        <button className="hf-bridge-close" type="button" aria-label={copy.close} onClick={onClose}>×</button>
      </header>
      <div className="hf-bridge-tabs">
        <button type="button" aria-pressed={!inbound} onClick={() => setInbound(false)}>{copy.outbound}</button>
        <button type="button" aria-pressed={inbound} onClick={() => setInbound(true)}>{copy.inbound}</button>
      </div>
      {inbound ? <BringBack draft={draft} onChange={setDraft} onClose={onClose} /> : <>
        {discreet && <p role="status" className="rounded-xl bg-[var(--hf-warn-bg)] p-3 font-medium text-[var(--hf-warn-ink)]">{copy.discreet}</p>}
        <p className="hf-muted">{copy.local}</p>
        {mode !== "detail" && <section>
          <div className="hf-bridge-line"><h3>{copy.pick}</h3><strong>{copy.selected(ids.length)}</strong></div>
          <p role="status" className="hf-muted">{full ? copy.limit : copy.choose}</p>
          <div className="hf-bridge-choices">
            {choices.map(item => {
              const checked = ids.includes(item.id);
              return <button key={item.id} type="button" role="checkbox" aria-checked={checked} disabled={full && !checked}
                onClick={() => setIds(checked ? ids.filter(id => id !== item.id) : [...ids, item.id])}>
                <span aria-hidden="true">{checked ? "✓" : ""}</span>
                <b>{item.tag}</b><span>{item.title}</span>{item.priority && <small>{copy.priority}</small>}
              </button>;
            })}
          </div>
        </section>}
        <button type="button" className="hf-bridge-notes" role="checkbox" aria-checked={withNotes}
          onClick={() => setWithNotes(!withNotes)}><span aria-hidden="true">{withNotes ? "✓" : ""}</span>{copy.withNotes}</button>
        {ids.length > 0 && <Outbound key={JSON.stringify([ids, withNotes])} ids={ids} withNotes={withNotes} />}
      </>}
    </section>
  </Modal>;
}

function Outbound({ ids, withNotes }: { ids: string[]; withNotes: boolean }) {
  const [brief, setBrief] = useState<AiDecisionBrief>();
  const [failed, setFailed] = useState(false);
  const [feedback, setFeedback] = useState("");
  const preview = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    let active = true;
    buildAiDecisionBrief(ids, { includeNotes: withNotes }).then(result => {
      if (active) setBrief(result);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [ids, withNotes]);
  if (failed) return <p role="alert">{copy.failed}</p>;
  if (!brief) return <p role="status">{copy.preparing}</p>;
  if (!brief.context.listings.length) return <p role="alert">{copy.missing}</p>;
  const { hitCount, categories, blockedFields } = brief.redactedSummary;
  return <>
    {brief.omittedCount > 0 && <p role="status">{copy.omitted(brief.omittedCount)}</p>}
    <div className="hf-bridge-summary">
      <section>
        <h3>{copy.included}</h3>
        <b>{brief.context.listings.map(l => l.factSheet.tagNo).join(" · ")}</b>
        <ul>{brief.includedFields.map(field => <li key={field}>{field}</li>)}</ul>
      </section>
      <section>
        <h3>{copy.blocked}</h3>
        <b>{copy.hits(hitCount)}</b>
        <ul>{blockedFields.map(field => <li key={field}>{field}</li>)}</ul>
        <p className="hf-muted">{categories.map(c => copy.category[c]).join(" · ")}</p>
      </section>
    </div>
    <details ref={preview} className="hf-bridge-preview">
      <summary>{copy.preview}</summary>
      <textarea readOnly className="hf-field" aria-label={copy.preview} rows={7}
        value={brief.markdownPrompt} onFocus={e => e.target.select()} />
    </details>
    <p className="hf-muted">{copy.audit}</p>
    <div className="hf-bridge-actions">
      <button type="button" className="hf-button hf-button-primary" onClick={async () => {
        try { await navigator.clipboard.writeText(brief.markdownPrompt); setFeedback(copy.copied); }
        catch {
          if (preview.current) {
            preview.current.open = true;
            preview.current.querySelector("textarea")?.focus();
          }
          setFeedback(copy.copyFallback);
        }
      }}>{copy.copy}</button>
      <button type="button" className="hf-button" onClick={() => {
        try {
          downloadShareBlob(new Blob([brief.jsonText], { type: "application/json" }), "housefolio-brief.json");
          setFeedback(copy.downloaded);
        } catch { setFeedback(copy.failed); }
      }}>{copy.download}</button>
    </div>
    {feedback && <p role="status">{feedback}</p>}
  </>;
}

function BringBack({ draft, onChange, onClose }: { draft: string; onChange: (text: string) => void; onClose: () => void }) {
  const [rows, setRows] = useState<ReviewPreviewItem[]>();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function readFile(file?: File) {
    if (!file) return;
    try { onChange(await file.text()); setError(""); }
    catch { setError(patch.invalid); }
  }
  function preview() {
    try { setRows(parseAiReviewPatch(draft)); setError(""); }
    catch { setError(patch.invalid); }
  }
  function confirm() {
    try {
      const { added, skipped } = applyAiReviewPatch(draft);
      setSaved(copy.saved(added, skipped));
      onChange("");
    } catch { setError(copy.failed); }
  }
  const count = rows?.filter(r => r.status === "ready").length ?? 0;
  if (saved) return <>
    <p role="status" className="hf-bridge-message">{saved}</p>
    <button type="button" className="hf-button hf-button-primary" onClick={onClose}>{copy.done}</button>
  </>;
  return <>
    <p className="hf-bridge-message">{copy.safe}</p>
    {!rows ? <>
      <label className="grid gap-2 font-medium">{copy.paste}
        <textarea className="hf-field" rows={7} placeholder={copy.hint} value={draft}
          onDragOver={event => event.preventDefault()} onDrop={event => {
            if (event.dataTransfer.files.length) { event.preventDefault(); void readFile(event.dataTransfer.files[0]); }
          }} onChange={event => { onChange(event.target.value); setError(""); }} />
      </label>
      <input ref={input} hidden type="file" accept=".txt,.md,.json" onChange={event => {
        void readFile(event.target.files?.[0]); event.target.value = "";
      }} />
      <div className="hf-bridge-actions">
        <button type="button" className="hf-button hf-button-primary" disabled={!draft.trim()} onClick={preview}>{copy.review}</button>
        <button type="button" className="hf-button" onClick={() => input.current?.click()}>{copy.file}</button>
      </div>
    </> : <>
      <div><h3>{copy.count(count, rows.length - count)}</h3><p className="hf-muted">{copy.verify}</p></div>
      <ol className="hf-bridge-results">{rows.map(row => <li key={row.index}>
        <div className="hf-bridge-line">
          <strong>{row.tag || copy.row(row.index + 1)} · {row.title || patch.status.invalid}</strong>
          <span>{row.status === "ready" ? patch.kind[row.annotation.kind ?? "clue"] : patch.status[row.status]}</span>
        </div>
        {row.status === "ready" && <>
          <p>{row.annotation.detail}</p>
          {row.annotation.suggestedQuestion && <p>{row.annotation.suggestedQuestion}</p>}
          <small className="hf-muted">{row.annotation.modelLabel}</small>
        </>}
      </li>)}</ol>
      <div className="hf-bridge-actions">
        <button type="button" className="hf-button hf-button-primary" disabled={!count} onClick={confirm}>{copy.confirm(count)}</button>
        <button type="button" className="hf-button" onClick={() => { setRows(undefined); setError(""); }}>{copy.change}</button>
      </div>
    </>}
    {error && <p className="hf-error" role="alert">{error}</p>}
  </>;
}
