"use client";
import { packCopy } from "@/content/zh-cn";
import { useRecipePreferences } from "@/components/settings-packs-panel";
import { useEffect, useId, useRef, useState } from "react";
import { AntiDepositPressureCard } from "./china-safety-cards";
import { chinaSafetyCopy, fieldCopy, fieldInspectionCopy as copy, inspectionCopy, uiCopy } from "@/content/zh-cn";
import { inspectionItemIds, inspectionStates, summarizeInspection, type InspectionChecks, type InspectionState } from "@/lib/viewing/inspection-checklist";
import { getListingViewingRecord, saveListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import { prepareListingPhoto } from "@/lib/storage/photo-compress";
import { saveListingPhoto } from "@/lib/storage/photos";
import { setPhotoCategory } from "@/lib/storage/photo-categories";
import { Modal } from "./ui/modal";
import { KeyTag } from "./ui/key-tag";
import { useLocalEditor } from "./use-local-editor";
import { LocalEditConflict } from "./local-edit-conflict";

export function InspectionLauncher({ listingId, title, label = copy.open }: { listingId: string; title: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className="hf-button min-h-11" onClick={() => setOpen(true)}>{label}</button>
    {open && <FullscreenInspectionModal listingId={listingId} title={title} onClose={() => setOpen(false)} />}</>;
}

function FullscreenInspectionModal({ listingId, title, onClose }: { listingId: string; title: string; onClose: () => void }) {
  const { focusInspectionIds: focus } = useRecipePreferences();
  const titleId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const read = () => getListingViewingRecord(listingId)?.inspectionChecks ?? {};
  const version = () => JSON.stringify(getListingViewingRecord(listingId));
  const [checks, setChecks] = useState<InspectionChecks>(read);
  const [index, setIndex] = useState(() =>
    Math.max(0, inspectionItemIds.findIndex(key => !checks[key] || checks[key] === "na")));
  const [guardOpen, setGuardOpen] = useState(false);
  const [overview, setOverview] = useState(false);
  const [pending, setPending] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [photos, setPhotos] = useState(0);
  const editor = useLocalEditor(version, () => {
    setChecks(read());
    setPending(false);
    setMessage("");
    setError("");
  });
  const { reset } = editor;
  useEffect(() => { reset(JSON.stringify(getListingViewingRecord(listingId))); }, [listingId, reset]);
  const id = inspectionItemIds[index];
  const summary = summarizeInspection(checks);
  const tag = getListingTagMap().get(listingId);
  function persist(next: InspectionChecks, force = false) {
    if (!editor.canSave(force)) return false;
    try {
      saveListingViewingRecord({ listingId, inspectionChecks: next });
      editor.reset(version()); setPending(false); setMessage(uiCopy.saved); setError("");
      return true;
    } catch { setMessage(""); setError(uiCopy.saveError); return false; }
  }
  function choose(value: InspectionState) {
    const next = { ...checks, [id]: value };
    setChecks(next); setPending(true); editor.markDirty();
    persist(next);
  }
  function close() {
    if (!working && (!pending || persist(checks))) onClose();
  }
  async function addPhotos(files: File[]) {
    if (!files.length) return;
    setWorking(true); setError("");
    try {
      for (const file of files) {
        const photo = await saveListingPhoto({ listingId, ...await prepareListingPhoto(file) });
        setPhotoCategory(listingId, photo.id, "defect"); setPhotos(n => n + 1);
      }
    } catch (e) { setError(e instanceof Error ? e.message : uiCopy.saveError); }
    finally { setWorking(false); }
  }
  return <Modal open titleId={titleId} onClose={close}><div className="hf-inspect" onChange={e => e.stopPropagation()}>
    <header className="flex items-center gap-3">{tag && <KeyTag small tag={tag} />}<span className="min-w-0 flex-1 truncate">{title}</span>
      <button type="button" className="hf-button" disabled={working} onClick={close}>{fieldCopy.close}</button></header>
    <button type="button" className="hf-button mt-3 self-start min-h-11" aria-expanded={guardOpen}
      onClick={()=>setGuardOpen(!guardOpen)}>{guardOpen ? chinaSafetyCopy.depositGuard.back : chinaSafetyCopy.depositGuard.open}</button>
    {guardOpen ? <><h2 id={titleId} className="my-3 text-2xl font-semibold">{chinaSafetyCopy.depositGuard.title}</h2>
      <AntiDepositPressureCard expanded /></> : <>
    <p className="mt-4">{copy.progress(index + 1)} · {inspectionCopy.summary(summary.checked, summary.issueIds.length)}</p>
    <div className="hf-inspect-segments" role="progressbar" aria-label={copy.checked}
      aria-valuemin={0} aria-valuemax={inspectionItemIds.length} aria-valuenow={summary.checked}>
      {inspectionItemIds.map((item, i) =>
        <span key={item} data-state={checks[item] ?? "na"} data-current={i === index} />)}
    </div>
    <button type="button" className="hf-button self-start" onClick={() => setOverview(!overview)}>{overview ? copy.back : copy.overview}</button>
    <main className="flex-1 py-5"><h2 id={titleId} tabIndex={-1} data-modal-autofocus className="text-3xl font-semibold">{overview ? copy.overview : inspectionCopy.items[id].title}
      {!overview && focus?.includes(id) && <span className="hf-recipe-focus">{packCopy.focus}</span>}</h2>
    {overview ? <div className="mt-4 grid gap-2">{inspectionItemIds.map((item, i) => <button type="button" className="hf-button justify-between" key={item}
      onClick={() => { setIndex(i); setOverview(false); }}><span>{inspectionCopy.items[item].title}
          {focus?.includes(item) && <span className="hf-recipe-focus">{packCopy.focus}</span>}</span>
        <span>{inspectionCopy.states[checks[item] ?? "na"]}</span></button>)}</div>
      : <p className="mt-3 leading-7">{inspectionCopy.items[id].hint}</p>}</main>
    {editor.conflict && <LocalEditConflict reload={editor.refresh} overwrite={() => persist(checks, true)} />}
    {error && <p role="alert">{error}</p>}
    {!overview && <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">{inspectionStates.map(state => <button type="button" key={state} data-result={state}
        className="hf-inspection-result" aria-pressed={checks[id] === state} onClick={() => choose(state)}>
        <span aria-hidden="true">{{ pass: "✓", issue: "⚠", na: "○" }[state]}</span> {inspectionCopy.states[state]}</button>)}</div>
      <input className="hidden" type="file" ref={fileInput} multiple capture="environment" accept="image/jpeg,image/png,image/webp"
        onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; void addPhotos(files); }} />
      <button type="button" disabled={working} className="hf-button w-full" data-defect={checks[id] === "issue"} onClick={() => fileInput.current?.click()}>
        {working ? copy.processing : copy.photo}</button>
      <p className="text-sm" aria-live="polite">{photos > 0 && copy.savedPhotos(photos)} {message || (!pending && copy.autosave)}</p>
      <div className="flex flex-wrap justify-between gap-1">
        <button type="button" className="hf-button" disabled={!index} onClick={() => setIndex(index - 1)}>{copy.previous}</button>
        {pending && !editor.conflict && <button type="button" className="hf-button" onClick={() => persist(checks)}>{copy.retry}</button>}
        {index < inspectionItemIds.length - 1 ? <button type="button" className="hf-button" onClick={() => setIndex(index + 1)}>{copy.next}</button>
          : <button type="button" className="hf-button" disabled={working} onClick={close}>{copy.finish}</button>}
      </div>
    </div>}
    </>}
  </div></Modal>;
}
