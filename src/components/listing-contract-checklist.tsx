"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { contractUpgradeCopy as copy } from "@/content/zh-cn";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getListingContractChecklist, toggleContractChecklistItem, clearListingContractChecklist, type ContractChecklistItem } from "@/lib/local-store/listing-contract-checklists";

export function ListingContractChecklist({ listingId }: { listingId: string }) {
  const [items, setItems] = useState<ContractChecklistItem[]>([]);
  const [confirmingClear, setConfirmingClear] = useState(false);
  useEffect(() => {
    const refresh = () => setItems(getListingContractChecklist(listingId));
    const timer = window.setTimeout(refresh, 0);
    const stop = subscribeToListingChanges(refresh);
    return () => { clearTimeout(timer); stop(); };
  }, [listingId]);
  function toggle(id: string, checked: boolean) {
    toggleContractChecklistItem(listingId, id, checked);
    setItems(getListingContractChecklist(listingId));
  }

  return <section className="hf-panel space-y-3">
    <h2 className="text-xl font-semibold">{copy.title}</h2>
    {items.length ? items.map(item => <label key={item.id} className="flex items-start gap-3 py-2">
      <input type="checkbox" checked={item.checked} onChange={e => toggle(item.id, e.target.checked)} />
      <span>{item.text}</span>
    </label>) : <p>{copy.emptyChecklist}</p>}
    <div className="flex flex-wrap gap-3">
      <Link className="hf-button" href="/contract-review">{copy.openReview}</Link>
      {items.length > 0 && <button className="hf-button" type="button" onClick={() => setConfirmingClear(true)}>{copy.clear}</button>}
    </div>
    <ConfirmDialog
      isOpen={confirmingClear}
      title={copy.clearConfirmTitle}
      description={copy.clearConfirmBody}
      confirmLabel={copy.clearConfirmAction}
      cancelLabel={copy.clearConfirmCancel}
      onCancel={() => setConfirmingClear(false)}
      onConfirm={() => { clearListingContractChecklist(listingId); setConfirmingClear(false); }}
    />
  </section>;
}
