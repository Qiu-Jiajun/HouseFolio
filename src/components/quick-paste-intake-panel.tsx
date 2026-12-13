"use client";
import { byokHeaders, getByokCredentials } from "@/lib/local-store/byok-credentials";
import { byokCopy } from "@/content/zh-cn";
import { Icon } from "./ui/icon";
import { VisionRedactionModal } from "./vision-redaction-modal";
import { localViewingCopy, quickListingCopy, visionPanelCopy } from "@/content/zh-cn";

import { useSelectedCityCode } from "@/components/use-selected-city";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { transitDetailText, getRentalTermTags, quickPasteIntakeCopy as copy, zhCN } from "@/content/zh-cn";
import { parseListingTextLocal } from "@/lib/intake/local-parser";
import { findPotentialDuplicateListings } from "@/lib/intake/duplicate-check";
import { loadLocalListings } from "@/lib/local-store/listings";
import { loadWorkLocations } from "@/lib/local-store/work-locations";
import { commutePreviewKey, previewTransitCommute, type IntakePreview } from "@/lib/lbs/auto-commute";
import type { ListingIntakeDraft, LocalIntakeParseResult, PoiResolveResponseBody, ResolvedPoiCandidate } from "@/types/listing-intake";
import type { MapLocationRef } from "@/types/map-location";

type Props = {
  quickStart?: boolean;
  initialSharedText?: string;
  compact?: boolean;
  focusOnMount?: boolean;
  addressHint:string;
  district:string;
  locationRef?:MapLocationRef;
  onDraft:(draft:Partial<ListingIntakeDraft>, supplemental?:boolean)=>void;
  onPlace:(place:ResolvedPoiCandidate, manual?:boolean)=>boolean;
  onPreview:(preview?:IntakePreview)=>void;
  onPending:(pending:boolean)=>void;
  openMap?:()=>void;
};
const places = new Map<string,PoiResolveResponseBody>();
const tag = "inline-flex rounded-full border px-3 py-1 text-sm";
export function QuickPasteIntakePanel({quickStart,initialSharedText,compact,focusOnMount,addressHint,district,locationRef,onDraft,onPlace,onPreview,onPending,openMap}:Props) {
  const city = useSelectedCityCode();
  const [captureOpen, setCaptureOpen] = useState(!quickStart || focusOnMount);
  const [visionOpen,setVisionOpen] = useState(false);
  const [mapConsent, setMapConsent] = useState("");
  const [raw,setRaw] = useState("");
  const [parsed,setParsed] = useState<LocalIntakeParseResult>();
  const [lookup,setLookup] = useState<{key:string; data?:PoiResolveResponseBody}>();
  const [picked,setPicked] = useState<ResolvedPoiCandidate>();
  const [expanded,setExpanded] = useState(false);
  const [preview,setPreview] = useState<IntakePreview>();
  const [confirm,setConfirm] = useState(false);
  const [aiStatus,setAiStatus] = useState("");
  const [duplicates,setDuplicates] = useState<string[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const aiRequest = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [anchors,setAnchors] = useState<ReturnType<typeof loadWorkLocations>>([]);
  useEffect(() => {
    if (focusOnMount) input.current?.focus();
    return () => { clearTimeout(timer.current); aiRequest.current?.abort(); };
  }, [focusOnMount]);

  function change(text:string) {
    setMapConsent("");
    setRaw(text);
    clearTimeout(timer.current);
    aiRequest.current?.abort();
    setParsed(undefined); setLookup(undefined); setPicked(undefined); setPreview(undefined); onPreview();
    setExpanded(false); setConfirm(false); setAiStatus(""); setDuplicates([]);
    onPending(Boolean(text));
    function parse() {
      const result = parseListingTextLocal(text, city);
      setParsed(text ? result : undefined);
      onDraft(result.draft); onPending(false);
      setAnchors(loadWorkLocations().slice(0,3));
      setDuplicates(findPotentialDuplicateListings(result.draft, loadLocalListings()).map(l=>l.title));
    }
    if (text) timer.current = setTimeout(parse,150);
    else parse();
  }

  const prefill = useEffectEvent((text: string) => change(text));
  useEffect(() => {
    if (!initialSharedText) return;
    const timer = window.setTimeout(() => prefill(initialSharedText), 0);
    return () => window.clearTimeout(timer);
  }, [initialSharedText]);
  const query = parsed?.draft.communityQuery;
  const hint = parsed?.draft.district;
  const queryKey = JSON.stringify([city,query,hint]);
  const mapApproved = queryKey === mapConsent;
  useEffect(() => {
    if (!mapApproved && getByokCredentials().amapWebKey) return;
    if (!query || query.length < 2) return;
    const controller = new AbortController();
    const timeout = setTimeout(async()=>{
      try {
        let data = places.get(queryKey);
        if (!data) {
          const res = await fetch("/api/lbs/poi/resolve", {method:"POST", signal:controller.signal,
            mode: "same-origin", redirect: "error", headers: byokHeaders("amap"), body:JSON.stringify({city,query,districtHint:hint})});
          if (!res.ok) throw new Error();
          data = await res.json() as PoiResolveResponseBody;
          places.set(queryKey,data);
        }
        if (controller.signal.aborted) return;
        setLookup({key:queryKey,data});
        const recommended = data.recommendedIndex === null ? undefined : data.candidates[data.recommendedIndex];
        if (recommended && onPlace(recommended)) setPicked(recommended);
      } catch { if (!controller.signal.aborted) setLookup({key:queryKey}); }
    },400);
    return ()=> { clearTimeout(timeout); controller.abort(); };
  },[city,query,hint,queryKey,onPlace,mapApproved]);
  const pickedMatches = lookup?.key === queryKey && picked && addressHint === (picked.address || picked.name) && (!picked.district || district === picked.district);
  const placeMatches = Boolean(locationRef || pickedMatches);
  useEffect(()=>{
    if (!mapApproved && getByokCredentials().amapWebKey) return;
    if (!placeMatches || !anchors.length) return;
    const controller = new AbortController();
    const origin = {addressHint,district,locationRef};
    const key = commutePreviewKey(origin,anchors,city);
    void previewTransitCommute({...origin,workLocations:anchors,city,signal:controller.signal}).then(results=>{
      if (controller.signal.aborted) return;
      const next = {key,results};
      setPreview(next); onPreview(next);
    }).catch(()=>{});
    return ()=>controller.abort();
  },[city,mapApproved,placeMatches,addressHint,district,locationRef,anchors,onPreview]);

  async function askAI() {
    if (!parsed) return;
    aiRequest.current?.abort();
    const controller = new AbortController(); aiRequest.current = controller;
    setConfirm(false); setAiStatus(copy.aiBusy);
    try {
      const res = await fetch("/api/ai/listing-intake-parse",{method:"POST",signal:controller.signal,
        mode: "same-origin", redirect: "error", headers: byokHeaders("text"), body:JSON.stringify({redactedText:parsed.redactedText.slice(0,3000)})});
      if (!res.ok) throw new Error();
      const {fields,isMock} = await res.json();
      if (controller.signal.aborted) return;
      const draft = {...parsed.draft};
      for (const [key,value] of Object.entries(fields)) {
        const field = key as keyof ListingIntakeDraft;
        if (draft[field] == null || field === "sourcePlatform" && draft.sourcePlatform === "manual") Object.assign(draft,{[field]:value});
      }
      draft.addressHint ??= draft.communityQuery;
      draft.title ??= [draft.communityQuery ?? draft.district,draft.layout,draft.rent && draft.rent+"元/月"].filter(Boolean).join(" ") || undefined;
      setParsed({...parsed,draft,missingCoreFields:parsed.missingCoreFields.filter(k=>!draft[k])});
      onDraft(Object.fromEntries(Object.entries(draft).filter(([k,v])=>parsed.draft[k as keyof ListingIntakeDraft] !== v)),true); setAiStatus(copy.aiDone + (isMock ? " · "+copy.mock : ""));
    } catch { if (!controller.signal.aborted) setAiStatus(copy.aiUnavailable); }
  }
  const data = lookup?.key === queryKey ? lookup?.data : undefined;
  const currentPreview = placeMatches && preview?.key === commutePreviewKey({addressHint,district,locationRef},anchors,city) ? preview.results : [];
  return <>
    {quickStart && <div className="hf-capture-bar">
      <Icon name="paste" width={24} height={24} />
      <div className="grow">
        <strong>{copy.captureTitle}</strong>
        <small>{copy.captureHint}</small>
      </div>
      <button type="button" className="hf-button" aria-expanded={captureOpen} onClick={() => {
        setCaptureOpen(!captureOpen);
        if (!captureOpen) requestAnimationFrame(() => input.current?.focus());
      }}>{captureOpen ? copy.collapseCapture : copy.pasteText}</button>
      <button type="button" className="hf-button" onClick={() => {
        setCaptureOpen(true);
        setVisionOpen(true);
      }}>{copy.uploadImage}</button>
    </div>}
    <section hidden={!captureOpen} className="mb-5 grid gap-3" aria-label={copy.heading}>
    <label className="grid gap-2 font-semibold">
      {copy.label}
      <textarea aria-label={copy.label} ref={input} rows={compact ? 2 : quickStart ? 3 : 4} value={raw} onChange={e=>change(e.target.value)}
        placeholder={copy.placeholder} className="w-full rounded-xl border bg-white p-3 text-base font-normal" />
    </label>
    <p className="hf-muted text-sm">{copy.privacy}</p>
    {!quickStart && <button type="button" className="hf-button min-h-11 justify-self-start" onClick={()=>setVisionOpen(true)}>{visionPanelCopy.listing}</button>}
    <VisionRedactionModal open={visionOpen} mode="listing" cityCode={city} onClose={()=>setVisionOpen(false)}
      onListingExtracted={({fields,isMock})=>{
        clearTimeout(timer.current); aiRequest.current?.abort(); onPending(false);
        const base = parsed ?? parseListingTextLocal(raw, city);
        const additions = {...fields};
        if (fields.communityQuery) additions.addressHint = fields.communityQuery;
        const draft = {...base.draft, ...additions};
        const title = [draft.communityQuery ?? draft.district, draft.layout, draft.rent && quickListingCopy.monthlyRent(draft.rent)].filter(Boolean).join(" ");
        if (title) { additions.title = title; draft.title = title; }
        setParsed({...base, draft, missingCoreFields:base.missingCoreFields.filter(k=>!draft[k])});
        onDraft(additions,true);
        setPicked(undefined); setPreview(undefined); onPreview(); setExpanded(false); setConfirm(false);
        setAnchors(loadWorkLocations().slice(0,3));
        setDuplicates(findPotentialDuplicateListings(draft,loadLocalListings()).map(l=>l.title));
        setAiStatus(visionPanelCopy.listingProof + (isMock ? " · "+copy.mock : ""));
      }}/>
    {raw && <div><button type="button" className="hf-button" onClick={()=>{change("");input.current?.focus();}}>{copy.clear}</button></div>}
    {parsed && <>
      <div aria-live="polite" className="flex flex-wrap gap-2">
        {[parsed.draft.communityQuery,parsed.draft.rent && parsed.draft.rent+"元/月", parsed.draft.area && parsed.draft.area+"㎡", parsed.draft.layout,
          zhCN.addListingForm.sourcePlatformOptions[parsed.draft.sourcePlatform], ...getRentalTermTags(parsed.draft, "key")].filter(Boolean).map((v,i)=><span className={tag} key={i}>{v}</span>)}
      </div>
      {parsed.missingCoreFields.length>0 && <p className="hf-muted text-sm">{copy.missing} · {parsed.missingCoreFields.map(k=>copy.field[k]).join("、")}</p>}
      {parsed.redactedPiiTypes.length>0 && <p className="hf-muted text-sm">{copy.masked} · {parsed.redactedPiiTypes.map(k=>copy.pii[k]).join("、")}</p>}
      {duplicates.length>0 && <p role="status">{copy.duplicate} · {duplicates.join("、")}</p>}
      {query && !mapApproved && lookup?.key !== queryKey && <button type="button" className="hf-button min-h-11 justify-self-start"
        onClick={() => setMapConsent(queryKey)}>{byokCopy.locate}</button>}
      {query && lookup?.key === queryKey && <div className="grid gap-2">
        <p>{copy.place} · {pickedMatches ? <span className={tag}>{picked.name}{data?.isMock && " · "+copy.mock}</span> : data?.candidates.length ? copy.choose : copy.noPlace}</p>
        {pickedMatches && (data?.candidates.length ?? 0)>1 && <button type="button" className="hf-button justify-self-start" onClick={()=>setExpanded(!expanded)}>{copy.otherPlaces}</button>}
        {(!pickedMatches || expanded) && <div className="flex flex-wrap gap-2">{data?.candidates.map(p=><button type="button" className="hf-button" key={p.poiId}
          onClick={()=>{if (onPlace(p,true)) setPicked(p);setExpanded(false);}}>{p.name} {p.district}</button>)}</div>}
        {openMap && <button type="button" className="hf-button justify-self-start" onClick={openMap}>{copy.map}</button>}
      </div>}
      {currentPreview.length>0 && <div className="flex flex-wrap gap-2" aria-label={copy.preview}>{currentPreview.map(r=><span className={tag} key={r.anchorId}>
        {r.anchorName} · {[r.durationMinutes + copy.minutes, transitDetailText(r)].filter(Boolean).join(" · ")}{r.isMock && " · "+copy.mock}</span>)}</div>}
      {!anchors.length && (parsed?.draft.addressHint || parsed?.draft.communityQuery || addressHint) && <p>{copy.noWork} <Link className="hf-button min-h-11" href="/settings#anchors">{localViewingCopy.addAnchor}</Link></p>}
      {confirm ? <div className="rounded-xl border p-3">
        <p>{copy.previewLabel}</p><pre className="my-2 max-h-40 overflow-auto whitespace-pre-wrap break-all text-sm">{parsed.redactedText.slice(0,3000)}</pre>
        <button type="button" className="hf-button" onClick={askAI}>{copy.confirm}</button>{" "}
        <button type="button" className="hf-button" onClick={()=>setConfirm(false)}>{copy.cancel}</button>
      </div> : <button type="button" className="hf-button justify-self-start" disabled={aiStatus===copy.aiBusy || parsed.redactedText.trim().length<4} onClick={()=>setConfirm(true)}>{copy.ai}</button>}
      {aiStatus && <p role="status" className="hf-muted text-sm">{aiStatus}</p>}
    </>}
    </section>
  </>;
}
