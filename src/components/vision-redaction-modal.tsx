"use client";

import { byokHeaders } from "@/lib/local-store/byok-credentials";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { Modal } from "./ui/modal";
import { visionCopy, visionPanelCopy as copy, zhCN } from "@/content/zh-cn";
import { clampMaskRect, renderMaskedVisionImage, validateVisionImageFile, visionImageSizePlan, type VisionMaskRect } from "@/lib/vision/image-prepare";
import type { ListingIntakeDraft } from "@/types/listing-intake";

type ListingResult = { fields: Partial<ListingIntakeDraft>; ocrSummary?: string; isMock: boolean };
type ContractResult = { extractedText: string; isMock: boolean; truncated: boolean };
type Props = { open: boolean; mode: "listing" | "contract"; cityCode?: string; onClose: () => void;
  onListingExtracted?: (result: ListingResult) => void; onContractExtracted?: (result: ContractResult) => void };
type Item = { id: string; file: File; masks: VisionMaskRect[] };
type Prepared = { items: Item[]; images: string[]; bytes: number };

function MaskCanvas({ item, onMask, disabled }: { item: Item; onMask: (rect: VisionMaskRect) => void; disabled: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const origin = useRef<{x: number; y: number; pointer: number} | null>(null);
  const [image, setImage] = useState<HTMLImageElement>();
  const [drag, setDrag] = useState<VisionMaskRect | null>(null);
  useEffect(() => {
    const url = URL.createObjectURL(item.file);
    const img = new Image();
    img.onload = () => setImage(img);
    img.src = url;
    return () => { img.onload = null; URL.revokeObjectURL(url); };
  }, [item.file]);
  useEffect(() => {
    const canvas = ref.current;
    if (!image || !canvas) return;
    const { width, height } = visionImageSizePlan(image.naturalWidth, image.naturalHeight);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, width, height);
    ctx.fillStyle = "#181a14";
    for (const rect of drag ? [...item.masks, drag] : item.masks) {
      ctx.fillRect(rect.x * width, rect.y * height, rect.width * width, rect.height * height);
    }
  }, [image, item.masks, drag]);
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return {x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height};
  }
  function rect(e: PointerEvent<HTMLCanvasElement>) {
    const start = origin.current;
    if (!start || start.pointer !== e.pointerId) return null;
    const end = point(e);
    return clampMaskRect({x:start.x, y:start.y, width:end.x-start.x, height:end.y-start.y});
  }
  return <canvas ref={ref} aria-label={copy.instructions} className="vision-canvas"
    onPointerDown={e => {
      if (disabled || !image || !e.isPrimary || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      origin.current = {...point(e), pointer:e.pointerId};
    }} onPointerMove={e => {if (origin.current) setDrag(rect(e));}}
    onPointerUp={e => {
      const mask = rect(e);
      if (mask && !disabled) onMask(mask);
      origin.current = null; setDrag(null);
    }} onLostPointerCapture={() => {origin.current = null; setDrag(null);}} />;
}

export function VisionRedactionModal(props: Props) {
  return props.open ? <VisionSession {...props} /> : null;
}

function VisionSession({ mode, cityCode, onClose, onListingExtracted, onContractExtracted }: Props) {
  const id = useId();
  const [items, setItems] = useState<Item[]>([]);
  const [selected, select] = useState("");
  const [prepared, setPrepared] = useState<Prepared>();
  const [prepareError, setPrepareError] = useState<{items: Item[]; message: string}>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const active = items.find(item => item.id === selected) ?? items[0];
  const request = useRef<AbortController | null>(null);
  const limit = mode === "listing" ? 3 : 4;
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    let alive = true;
    Promise.all(items.map(item => renderMaskedVisionImage(item.file, item.masks))).then(output => {
      if (alive) setPrepared({ items, images: output.map(i => i.dataUrl), bytes: output.reduce((sum,i) => sum+i.sizeBytes, 0) });
    }).catch(error => {
      if (alive) setPrepareError({items, message:error instanceof Error ? error.message : visionCopy.unreadable});
    });
    return () => { alive = false; };
  }, [items]);
  const ready = prepared?.items === items ? prepared : undefined;
  function updateMasks(masks: VisionMaskRect[]) {
    setMessage("");
    setItems(items.map(item => item === active ? {...item, masks} : item));
  }
  async function submit() {
    if (!ready || !items.length || request.current) return;
    const controller = new AbortController();
    request.current = controller; setBusy(true); setMessage("");
    try {
      const body = JSON.stringify({mode, images:ready.images, cityCode:mode === "listing" ? cityCode : undefined});
      if (body.length > 6 * 1024 ** 2) throw new Error(visionCopy.bodyLarge);
      const res = await fetch("/api/ai/vision-extract", {method:"POST", signal:controller.signal, mode: "same-origin", redirect: "error", headers: byokHeaders("vision"), body});
      if (!res.ok) throw new Error(res.status === 429 ? zhCN.rateLimited : res.status === 503 ? visionCopy.noConfig : res.status === 413 ? visionCopy.bodyLarge : visionCopy.unavailable);
      const result = await res.json();
      if (controller.signal.aborted) return;
      if (mode === "listing") onListingExtracted?.(result); else onContractExtracted?.(result);
      onClose();
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error && Object.values(visionCopy).includes(error.message) ? error.message :
        error instanceof Error && error.message === zhCN.rateLimited ? zhCN.rateLimited : visionCopy.unavailable);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return <Modal open onClose={onClose} titleId={id}><div className="vision-panel grid gap-3">
    <h2 id={id}>{copy[mode]}</h2>
    <label className="grid gap-1">{copy.add}
      <input data-modal-autofocus className="min-h-11 max-w-full" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy}
        onChange={e => {
          const files = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = "";
          if (!files.length) return;
          if (files.length + items.length > limit) { setMessage(copy.limit(limit)); return; }
          if (!files.every(validateVisionImageFile)) { setMessage(visionCopy.fileType); return; }
          const added = files.map(file => ({id:crypto.randomUUID(), file, masks:[]}));
          setItems([...items,...added]); select(added[0].id); setMessage("");
        }} /></label>
    {active && <>
      <div className="flex flex-wrap gap-2">{items.map((item,i) => <button type="button" className="hf-button" key={item.id} disabled={busy}
        aria-pressed={item === active} onClick={() => select(item.id)}>{copy.image(i+1)}</button>)}</div>
      <p>{copy.instructions}</p>
      <MaskCanvas key={active.id} item={active} disabled={busy} onMask={mask => updateMasks([...active.masks, mask])} />
      <p aria-live="polite">{copy.masks(active.masks.length)}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="hf-button" disabled={busy || !active.masks.length} onClick={() => updateMasks(active.masks.slice(0,-1))}>{copy.undo}</button>
        <button type="button" className="hf-button" disabled={busy || !active.masks.length} onClick={() => updateMasks([])}>{copy.clear}</button>
        <button type="button" className="hf-button" disabled={busy} onClick={() => {setItems(items.filter(i => i !== active)); setMessage("");}}>{copy.remove}</button>
      </div>
      <strong>{ready ? copy.estimate(items.length, Math.ceil(ready.bytes / 1024)) : prepareError?.items === items ? prepareError.message : copy.prepare}</strong>
    </>}
    <p className="hf-muted">{copy.privacy}</p>
    {message && <p role="alert">{message}</p>}
    <div className="flex flex-wrap gap-2">
      <button className="hf-button hf-button-primary" type="button" disabled={!items.length || !ready || busy} onClick={submit}>{busy ? copy.busy : copy.confirm}</button>
      <button className="hf-button" type="button" onClick={onClose}>{copy.cancel}</button>
    </div>
  </div></Modal>;
}
