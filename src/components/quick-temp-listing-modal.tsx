"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { quickDraftCopy as copy } from "@/content/zh-cn";
import { buildQuickTempListing } from "@/lib/intake/clone-listing";
import { tagLabel } from "@/lib/keytag/tag-numbers";
import { batchListingNotifications } from "@/lib/local-store/change-events";
import { getTagSummary } from "@/lib/local-store/listing-tags";
import { saveListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import { currentLocalMinute } from "@/lib/local-store/viewing-state";
import { loadLocalListings, saveLocalListing, deleteLocalListing } from "@/lib/local-store/listings";
import type { Listing } from "@/types/listing";
import { Modal } from "./ui/modal";
import { useToast } from "./ui/toast";

export function QuickTempListingModal({ sourceListing, onCreated }: { sourceListing?: Listing; onCreated?: () => void }) {
  const [open,setOpen] = useState(false);
  const label = sourceListing ? copy.clone : copy.temporary;
  return <><button type="button" className="hf-button min-h-11" onClick={()=>setOpen(true)}>{label}</button>
    {open && <QuickTempForm label={label} fixed={sourceListing} onClose={()=>setOpen(false)} onCreated={onCreated} />}</>;
}

function QuickTempForm({ label, fixed, onClose, onCreated }: { label:string; fixed?:Listing; onClose:()=>void; onCreated?:()=>void }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [choices] = useState(() => fixed ? [] : loadLocalListings().filter(l=>l.addressHint));
  const [sourceId,setSourceId] = useState("");
  const source = fixed ?? choices.find(l=>l.id === sourceId);
  const [manual,setManual] = useState("");
  const community = source?.addressHint.trim() || manual.trim();
  const [planned,setPlanned] = useState(true);
  const [error,setError] = useState(false);
  const [next] = useState(() => getTagSummary().next);
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!community) return;
    const form = new FormData(e.currentTarget);
    const number = (key:string) => form.get(key) ? Number(form.get(key)) : undefined;
    try {
      const result = batchListingNotifications(() => {
        const listing = saveLocalListing(buildQuickTempListing({cloneFrom:source,community,rent:number("rent"),area:number("area"),
          layout:String(form.get("layout") ?? ""),floorInfo:String(form.get("floorInfo") ?? "")}));
        if (!listing?.tagNo) throw new Error("save_failed");
        if (!fixed && planned) {
          try { saveListingViewingRecord({listingId:listing.id, plannedViewingAt:currentLocalMinute()}); }
          catch (error) { deleteLocalListing(listing.id); throw error; }
        }
        return {id:listing.id,tag:tagLabel(listing.tagNo)};
      });
      onClose(); onCreated?.();
      requestAnimationFrame(() => toast(copy.saved(result.tag)));
      if (fixed) router.push("/portfolio/"+encodeURIComponent(result.id));
    } catch { setError(true); }
  }
  return <Modal open titleId={id} onClose={onClose}><form onSubmit={save} className="grid min-w-0 gap-3">
    <h2 id={id}>{label}</h2><strong>{copy.next(tagLabel(next))}</strong>
    {!fixed && choices.length>0 && <label>{copy.source}<select className="hf-field min-h-11 w-full" value={sourceId} onChange={e=>setSourceId(e.target.value)}>
      <option value="">{copy.manual}</option>{choices.map(l=><option key={l.id} value={l.id}>{l.addressHint} · {l.title}</option>)}
    </select></label>}
    {source?.addressHint.trim() ? <p>{copy.cloned(source.addressHint)}</p> :
      <label>{copy.community}<input data-modal-autofocus required className="hf-field min-h-11 w-full" value={manual} onChange={e=>setManual(e.target.value)} /></label>}
    <div className="grid grid-cols-2 gap-3">{(["rent","layout","area","floorInfo"] as const).map(key=><label key={key}>{copy[key === "floorInfo" ? "floor" : key]}
      <input name={key} className="hf-field min-h-11 w-full min-w-0" type={key === "rent" || key === "area" ? "number" : "text"}
        min="0.01" step="any" data-modal-autofocus={fixed && key === "rent" || undefined} /></label>)}</div>
    {!fixed && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={planned} onChange={e=>setPlanned(e.target.checked)} />{copy.plan}</label>}
    {error && <p role="alert">{copy.failed}</p>}
    <div className="flex flex-wrap gap-2"><button className="hf-button hf-button-primary min-h-11" type="submit" disabled={!community}>{copy.create}</button>
      {fixed && <Link className="hf-button min-h-11" href={"/portfolio/new?cloneFrom="+encodeURIComponent(fixed.id)}>{copy.fullClone}</Link>}
      <button type="button" className="hf-button min-h-11" onClick={onClose}>{copy.cancel}</button></div>
  </form></Modal>;
}
