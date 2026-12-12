"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getListingContractReview, type ListingContractReviewSummary } from "@/lib/local-store/listing-contract-reviews";
import { contractDeskCopy as desk, contractUpgradeCopy as copy } from "@/content/zh-cn";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getListingContractChecklist, toggleContractChecklistItem, clearListingContractChecklist, type ContractChecklistItem } from "@/lib/local-store/listing-contract-checklists";

export function ListingContractChecklist({ listingId }: { listingId: string }) {
  const [archive, setArchive] = useState<ListingContractReviewSummary | null>(null);
  const [items, setItems] = useState<ContractChecklistItem[]>([]);
  const [confirmingClear, setConfirmingClear] = useState(false);
  useEffect(() => {
    const refresh = () => {setItems(getListingContractChecklist(listingId)); setArchive(getListingContractReview(listingId));};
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
    {archive && <p className="contract-archive"><strong>{desk.archived}</strong> · {desk.counts(archive.highCount, archive.mediumCount, archive.lowCount)} · {desk.conflictCount(archive.reconciliationSummary.filter(r => r.status === "conflict").length)}
      <br/><time dateTime={archive.reviewedAt}>{new Date(archive.reviewedAt).toLocaleString("zh-CN")}</time></p>}
    {items.length ? items.map(item => <label key={item.id} className="flex min-h-11 items-center gap-3 py-2">
      <input type="checkbox" checked={item.checked} onChange={e => toggle(item.id, e.target.checked)} />
      <span>{item.text}</span>
    </label>) : <p>{copy.emptyChecklist}</p>}
    <div className="flex flex-wrap gap-3">
      <Link className="hf-button min-h-11" href={"/contract-review?listingId=" + encodeURIComponent(listingId)}>{copy.openReview}</Link>
      {items.length > 0 && <button className="hf-button min-h-11" type="button" onClick={() => setConfirmingClear(true)}>{copy.clear}</button>}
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
