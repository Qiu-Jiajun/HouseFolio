"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { shellCopy as copy, uiCopy } from "@/content/zh-cn";
import { filterPaletteListings, isImeEnter } from "@/lib/keytag/palette-query";
import { loadLocalListings } from "@/lib/local-store/listings";
import { getListingTagMap } from "@/lib/local-store/listing-tags";

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [rows] = useState(() => {
    try {
      const listings = loadLocalListings();
      const tags = getListingTagMap(listings);
      return listings.map(({ id, title, district }) => ({ id, title, district, tagNo: tags.get(id)!.no, label: tags.get(id)!.label }));
    } catch { return null; }
  });
  const matches = filterPaletteListings(rows ?? [], query);
  const href = (id: string) => "/portfolio/" + encodeURIComponent(id);
  return <Modal open titleId="kt-search-title" onClose={onClose}>
    <h2 id="kt-search-title" className="hf-title">{copy.search}</h2>
    <input className="hf-field my-4" type="text" inputMode="search" role="searchbox" data-modal-autofocus aria-label={copy.search} placeholder={copy.searchHint}
      value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
        if (e.key === "Enter" && !isImeEnter(e.nativeEvent) && matches[0]) {
          e.preventDefault(); onClose(); router.push(href(matches[0].id));
        }
      }} />
    <ul>{matches.map(row => <li key={row.id}><Link href={href(row.id)} onClick={onClose} className="kt-result">
      <b>#{rows?.find(r => r.id === row.id)?.label}</b> {row.title}
    </Link></li>)}</ul>
    {!matches.length && <p role="status" className="hf-muted">{rows ? copy.noMatches : uiCopy.loadError}</p>}
    <button type="button" className="hf-button mt-4" onClick={onClose}>{copy.close}</button>
  </Modal>;
}
