"use client";

import { MoveOutTools } from "./humanitarian-aid-panels";
import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { handoverCopy as c } from "@/content/zh-cn";
import { buildLeaseCalendarIcs, computeLeaseEndDate } from "@/lib/handover/lease-calendar";
import { deleteLeaseHandover, saveLeaseHandover, type LeaseHandoverRecord } from "@/lib/local-store/lease-handovers";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getListingPhotoBlob, getListingPhotos, saveListingPhoto } from "@/lib/storage/photos";
import { prepareListingPhoto } from "@/lib/storage/photo-compress";
import { setPhotoCategory } from "@/lib/storage/photo-categories";
import type { Listing } from "@/types/listing";
import type { ListingPhoto } from "@/types/listing-photo";

type Props = { listing: Listing; tagLabel?: string; record: LeaseHandoverRecord | null; active: boolean };
type Evidence = { photo: ListingPhoto; url: string };
const meters = ["water", "electricity", "gas"] as const;
const time = (value: string) => new Date(value).toLocaleString("zh-CN");
const categoryName = (photo: ListingPhoto) => photo.category === "meter" ? c.meter : c.defect;

function calendar(record: LeaseHandoverRecord, listing: Listing, tagLabel?: string) {
  const data = buildLeaseCalendarIcs({ ...record, listingTitle: listing.title, tagLabel, addressHint: listing.addressHint });
  const url = URL.createObjectURL(new Blob([data], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "housefolio-lease-" + (tagLabel ?? listing.id) + ".ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Sheet({ listing, tagLabel, record, photos }: {
  listing: Listing; tagLabel?: string; record: LeaseHandoverRecord; photos: Evidence[];
}) {
  const evidence = photos.filter(item => record.evidencePhotoIds.includes(item.photo.id));
  return <article className="hf-handover-sheet">
    <h1>{c.documentTitle}</h1>
    <h2>{tagLabel && "#" + tagLabel + " "}{listing.title}</h2>
    <p>{[listing.district, listing.addressHint].filter(Boolean).join(" · ")}</p>
    <p>{c.signedTime} {time(record.signedAt)}　{c.recordTime} {time(record.updatedAt)}</p>
    <h2>{c.terms}</h2>
    <p>{record.leaseStartDate} — {computeLeaseEndDate(record.leaseStartDate, record.leaseMonths)}
      {" · "}{c.monthsValue(record.leaseMonths)}{" · "}{c.deposit} {record.depositYuan ?? "—"}</p>
    <h2>{c.readings} {record.meters.recordedAt && time(record.meters.recordedAt)}</h2>
    <table><thead><tr>{meters.map(key => <th key={key}>{c[key]}</th>)}</tr></thead>
      <tbody><tr>{meters.map(key => <td key={key}>{record.meters[key] || "—"}</td>)}</tr></tbody></table>
    <h2>{c.keys}</h2><p>{record.keyInventory || "—"}</p>
    <h2>{c.defects}</h2><p>{record.existingDefectsNote || "—"}</p>
    {!!evidence.length && <h2>{c.images}</h2>}
    <div className="hf-evidence-grid">{evidence.map(({ photo, url }) => <figure key={photo.id}>
      <Image unoptimized src={url} alt={categoryName(photo)} width={520} height={320} loading="eager" />
      <figcaption>{categoryName(photo)} · {time(photo.createdAt)}</figcaption>
    </figure>)}</div>
    {evidence.length !== record.evidencePhotoIds.length && <p>{c.missingImages}</p>}
    <footer>{c.signatures}</footer>
  </article>;
}

export function LeaseHandoverPanel({ listing, tagLabel, record, active }: Props) {
  const toast = useToast();
  const [open, setOpen] = useState(!!record);
  const [dirty, setDirty] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selected, setSelected] = useState(record?.evidencePhotoIds ?? []);
  const [photos, setPhotos] = useState<Evidence[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => subscribeToListingChanges(() => setRevision(n => n + 1)), []);
  useEffect(() => {
    if (!open) return;
    let active = true;
    const urls: string[] = [];
    async function refresh() {
      const all = await getListingPhotos(listing.id);
      const matches = all.filter(p => p.category === "meter" || p.category === "defect");
      const loaded = await Promise.all(matches.map(async photo => ({ photo, binary: await getListingPhotoBlob(photo.id) })));
      if (!active) return;
      const previews: Evidence[] = [];
      for (const { photo, binary } of loaded) {
        if (!binary) continue;
        const url = URL.createObjectURL(binary.blob);
        urls.push(url);
        previews.push({ photo, url });
      }
      setPhotos(previews);
      setReady(true);
    }
    void refresh().catch(() => { if (active) setError(c.photoError); });
    return () => { active = false; urls.forEach(url => URL.revokeObjectURL(url)); };
  }, [listing.id, open, revision]);

  async function upload(file: File, category: "meter" | "defect") {
    setUploading(true);
    setError("");
    try {
      const photo = await saveListingPhoto({ listingId: listing.id, ...await prepareListingPhoto(file) });
      setPhotoCategory(listing.id, photo.id, category);
      setSelected(ids => [...ids, photo.id]);
      setDirty(true);
    } catch { setError(c.photoError); }
    finally { setUploading(false); }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim() || undefined;
    const now = new Date().toISOString();
    const readings = { water: value("water"), electricity: value("electricity"), gas: value("gas") };
    const changed = meters.some(key => record?.meters[key] !== readings[key]);
    try {
      saveLeaseHandover({
        listingId: listing.id, signedAt: record?.signedAt ?? now, updatedAt: now,
        leaseStartDate: String(data.get("start")), leaseMonths: Number(value("months")),
        noticeDaysBeforeEnd: Number(value("notice")), rentDueDay: value("due") ? Number(value("due")) : undefined,
        depositYuan: value("deposit") ? Number(value("deposit")) : undefined,
        meters: { ...readings, recordedAt: changed ? now : record?.meters.recordedAt },
        keyInventory: value("keys"), existingDefectsNote: value("defects"), evidencePhotoIds: selected,
      });
      toast(c.saved);
    } catch { setError(c.saveError); }
  }

  const missing = selected.filter(id => !photos.some(item => item.photo.id === id));
  return <section className="hf-panel hf-vault" data-signed={!!record}>
    {!record && <button type="button" className="hf-button w-full" aria-expanded={open}
      onClick={() => setOpen(!open)}>{open ? c.collapse : c.open}</button>}
    <form hidden={!open} onSubmit={save} onChange={() => setDirty(true)}>
      <h2 className="text-xl font-semibold">{c.title}</h2>
      <p className="hf-muted">{c.hint}</p>
      <div className="hf-vault-fields">
        <label>{c.start}<input className="hf-field" name="start" type="date" required defaultValue={record?.leaseStartDate ?? listing.moveInDate} /></label>
        <label>{c.months}<input className="hf-field" name="months" type="number" min={1} max={60} required defaultValue={record?.leaseMonths ?? listing.leaseMonths ?? 12} /></label>
        <label>{c.noticeDays}<input className="hf-field" name="notice" type="number" min={1} max={90} required defaultValue={record?.noticeDaysBeforeEnd ?? 30} /></label>
        <label>{c.due}<input className="hf-field" name="due" type="number" min={1} max={31} defaultValue={record?.rentDueDay} /></label>
        <label>{c.deposit}<input className="hf-field" name="deposit" type="number" min={0} step="0.01" defaultValue={record?.depositYuan} /></label>
        {meters.map(key => <label key={key}>{c[key]}<input className="hf-field" name={key} maxLength={40} defaultValue={record?.meters[key]} /></label>)}
      </div>
      <div className="hf-vault-notes">
        <label>{c.keys}<textarea className="hf-field" name="keys" rows={3} maxLength={200} defaultValue={record?.keyInventory} /></label>
        <label>{c.defects}<textarea className="hf-field" name="defects" rows={3} maxLength={500} defaultValue={record?.existingDefectsNote} /></label>
      </div>
      <h3 className="font-semibold">{c.images} · {selected.length}/20</h3>
      <div className="hf-vault-actions">
        {(["meter", "defect"] as const).map(category => <label key={category} className="hf-button hf-vault-upload">
          {category === "meter" ? c.uploadMeter : c.uploadDefect}
          <input type="file" accept="image/jpeg,image/png,image/webp" data-category={category}
            disabled={uploading || selected.length >= 20} onChange={e => {
              const file = e.currentTarget.files?.[0];
              if (file) void upload(file, category);
              e.currentTarget.value = "";
            }} />
        </label>)}
      </div>
      {uploading && <p role="status">{c.uploading}</p>}
      <div className="hf-evidence-grid">{photos.map(({ photo, url }) => <label key={photo.id}>
        <Image unoptimized src={url} alt={categoryName(photo)} width={360} height={210} />
        <span><input type="checkbox" checked={selected.includes(photo.id)} disabled={uploading || (selected.length >= 20 && !selected.includes(photo.id))}
          onChange={e => setSelected(e.target.checked ? [...selected, photo.id] : selected.filter(id => id !== photo.id))} />
          {categoryName(photo)} · {time(photo.createdAt)}</span>
      </label>)}</div>
      {ready && !!missing.length && !uploading && <div><p>{c.missingImages}</p>
        <button type="button" className="hf-button" onClick={() => { setSelected(selected.filter(id => !missing.includes(id))); setDirty(true); }}>{c.unselectMissing}</button></div>}
      {error && <p role="alert">{error}</p>}
      <div className="hf-vault-actions">
        <button className="hf-button hf-button-primary" disabled={uploading}>{c.save}</button>
        {record && <button type="button" className="hf-button" disabled={uploading} onClick={() => setRemoving(true)}>{c.remove}</button>}
      </div>
      {record && <>
        {dirty && <p role="status">{c.saveFirst}</p>}
        <div className="hf-vault-actions">
          <button className="hf-button" type="button" disabled={dirty} onClick={() => calendar(record, listing, tagLabel)}>{c.calendar}</button>
          <button className="hf-button" type="button" disabled={dirty || !ready} onClick={() => window.print()}>{c.print}</button>
        </div>
      </>}
    </form>
    <ConfirmDialog isOpen={removing} title={c.deleteTitle} description={c.deleteNote} confirmLabel={c.confirm} cancelLabel={c.cancel}
      onCancel={() => setRemoving(false)} onConfirm={() => {
        try { deleteLeaseHandover(listing.id); toast(c.removed); }
        catch { setError(c.saveError); }
        setRemoving(false);
      }} />
    <MoveOutTools listing={listing} depositYuan={record?.depositYuan} />
    {active && record && ready && createPortal(<Sheet listing={listing} tagLabel={tagLabel} record={record} photos={photos} />, document.body)}
  </section>;
}
