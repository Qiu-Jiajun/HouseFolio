"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { KeyTag } from "./ui/key-tag";
import { workspaceCopy as copy, shellCopy, uiCopy } from "@/content/zh-cn";
import { filterPaletteCommands, filterPaletteListings, isImeEnter, movePaletteIndex } from "@/lib/keytag/palette-query";
import { loadLocalListings } from "@/lib/local-store/listings";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import { toggleDiscreet, useDiscreetMode } from "@/lib/local-store/discreet-mode";
import type { ListingTag } from "@/lib/keytag/tag-numbers";

type Option = { label: string; href?: string; tag?: ListingTag };

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const discreet = useDiscreetMode();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [source] = useState(() => {
    try {
      const listings = loadLocalListings();
      const tags = getListingTagMap(listings);
      const rows = listings.map(({ id, title, district }) => ({ id, title, district, tagNo: tags.get(id)!.no }));
      return { rows, tags };
    } catch { return null; }
  });
  const groups: { title: string; items: Option[] }[] = [
    { title: copy.listings, items: filterPaletteListings(source?.rows ?? [], query, query.trim() ? 6 : 3).map(row => ({
      label: row.title, href: "/portfolio/" + encodeURIComponent(row.id), tag: source?.tags.get(row.id),
    })) },
    { title: copy.actions, items: filterPaletteCommands([
      { label: discreet ? copy.disable : copy.enable, keywords: copy.privacy },
      { ...copy.add, href: "/portfolio/new" }, { ...copy.import, href: "/portfolio/new?mode=batch" },
      { ...copy.contract, href: "/contract-review" },
    ], query) },
    { title: copy.pages, items: filterPaletteCommands(copy.pagesList, query) },
  ];
  const options = groups.flatMap(group => group.items);
  function execute(option: Option) {
    if (option.href) router.push(option.href);
    else toggleDiscreet();
    onClose();
  }
  function move(delta: number) {
    const next = movePaletteIndex(index, delta, options.length);
    if (next < 0) return;
    setIndex(next);
    document.getElementById("kt-command-" + next)?.scrollIntoView({ block: "nearest" });
  }

  return <Modal open titleId="kt-search-title" onClose={onClose}>
    <div className="hf-command">
      <header><h2 id="kt-search-title">{copy.title}</h2>
        <button type="button" onClick={onClose}>{shellCopy.close}</button>
      </header>
      <p className="hf-muted text-xs">{copy.hint}</p>
      <input className="hf-field" type="text" inputMode="search" data-modal-autofocus role="combobox"
        aria-label={copy.title} aria-expanded="true" aria-controls="kt-commands" aria-autocomplete="list"
        aria-activedescendant={options.length ? "kt-command-" + index : undefined}
        placeholder={copy.placeholder} value={query}
        onChange={e => { setQuery(e.target.value); setIndex(0); document.getElementById("kt-commands")?.scrollTo(0, 0); }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing || isImeEnter(e.nativeEvent)) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            move(e.key === "ArrowDown" ? 1 : -1);
          } else if (e.key === "Enter" && options[index]) {
            e.preventDefault();
            execute(options[index]);
          } else if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          }
        }} />
      {!source && <p role="alert">{uiCopy.loadError}</p>}
      <div id="kt-commands" role="listbox" aria-label={copy.title}>
        {groups.map(group => group.items.length > 0 && <div key={group.title} role="group" aria-label={group.title}>
          <h3>{group.title}</h3>
          {group.items.map(item => {
            const i = options.indexOf(item);
            return <button type="button" role="option" tabIndex={-1} key={item.href ?? item.label} id={"kt-command-" + i}
              aria-selected={i === index} className="kt-result" onPointerMove={() => setIndex(i)}
              onMouseDown={event => event.preventDefault()} onClick={() => execute(item)}>
              {item.tag && <KeyTag small tag={item.tag} />}<span className="truncate">{item.label}</span>
            </button>;
          })}
        </div>)}
      </div>
      {!options.length && <p role="status" className="hf-muted">{copy.empty}</p>}
    </div>
  </Modal>;
}
