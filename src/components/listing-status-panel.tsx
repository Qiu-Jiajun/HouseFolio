"use client";
import { zhCN, fieldCopy } from "@/content/zh-cn";
import { ViewingStatusPicker } from "./viewing-log/status-picker";
import { getListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import type { ListingStatus } from "@/types/listing";

export function ListingStatusPanel({ listingId, status, onStatusChange }: {
  listingId: string; status: ListingStatus; onStatusChange: (status: ListingStatus) => void;
}) {
  return <section className="hf-panel">
    <h2 className="mb-3 font-semibold">{zhCN.listingStatusPanel.title}</h2>
    <ViewingStatusPicker listing={{ id: listingId, status }} record={getListingViewingRecord(listingId)} readOnlyProgress onSaved={onStatusChange} />
    <details><summary className="min-h-11 cursor-pointer py-3">{fieldCopy.help}</summary>
      <dl>{Object.values(zhCN.listingStatusPanel.options).map(option => <div key={option.label} className="mb-2">
        <dt>{option.label}</dt><dd className="hf-muted">{option.description}</dd></div>)}</dl></details>
  </section>;
}
