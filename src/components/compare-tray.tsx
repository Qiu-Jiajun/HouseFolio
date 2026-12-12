import Link from "next/link";
import { useRef } from "react";
import { KeyTag } from "./ui/key-tag";
import { Icon } from "./ui/icon";
import type { CardEntry } from "./listing-card-v3";
import { keytagCopy as copy, portfolioCompareSelectionCopy as compare, uiCopy } from "@/content/zh-cn";

export function CompareTray({ entries, onRemove, onClear }: { entries: CardEntry[]; onRemove: (id: string) => void; onClear: () => void }) {
  const group = useRef<HTMLDivElement>(null);
  const n = entries.length;
  if (!n) return <p className="kt-zero" role="status">{compare.hints.none}</p>;
  const hint = n === 1 ? compare.hints.tooFew : n === 4 ? compare.hints.maxReached : compare.hints.ready;
  function restore(id: string) {
    document.getElementById("main-content")?.querySelector<HTMLInputElement>(`[data-listing-id="${CSS.escape(id)}"] input[type=checkbox]`)?.focus({preventScroll:true});
    if (document.activeElement === document.body || document.activeElement?.closest(".kt-tray")) document.getElementById("kt-cards-view")?.focus({preventScroll:true});
  }
  const params = new URLSearchParams();
  entries.forEach(({ listing }) => params.append("ids", listing.id));
  return <aside className="kt-tray" aria-label={copy.tray}>
    <div className="kt-tray-tags" ref={group} aria-label={copy.removeHint}>
      {entries.map(({ listing, tag }) => <button type="button" key={listing.id} aria-label={uiCopy.removeSelection + " · " + copy.number(tag.label) + " " + listing.title}
        title={uiCopy.removeSelection + " · " + listing.title} onClick={() => {
          const next = group.current?.querySelector<HTMLButtonElement>(`button:not([data-id="${CSS.escape(listing.id)}"])`);
          if (next) next.focus(); else restore(listing.id);
          onRemove(listing.id);
        }} data-id={listing.id}><KeyTag tag={tag} small /></button>)}
    </div>
    <span role="status" className="kt-tray-count">{n}/4<span className="kt-tray-hint"> · {hint}</span></span>
    <button type="button" className="kt-tray-clear" onClick={() => { restore(entries[0].listing.id); onClear(); }}><Icon name="close" />{copy.clear}</button>
    {n >= 2 ? <Link className="kt-tray-go" href={"/compare?" + params}>{copy.compareCount(n)}<Icon name="arrow" /></Link>
      : <button type="button" className="kt-tray-go" disabled>{copy.compareCount(n)}</button>}
  </aside>;
}
