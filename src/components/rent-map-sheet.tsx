"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { resolveSheetDragSnap, resolveSheetKeySnap, type SheetSnap } from "@/lib/rent-map/sheet-state";
import { mapPivotCopy as c } from "@/content/zh-cn";

export function RentMapSheet({ snap, onSnap, heightChange, summary, filterOpen, toggleFilters, contentKey, children }:
  { snap: SheetSnap; onSnap: (snap: SheetSnap) => void; heightChange: (n: number) => void; summary: string;
    filterOpen: boolean; toggleFilters: () => void; contentKey: string; children: ReactNode }) {
  const sheet = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const start = useRef<{ y: number; time: number; h: number; id: number } | null>(null);
  useEffect(() => {
    const el = sheet.current!;
    const observer = new ResizeObserver(() => heightChange(window.matchMedia("(max-width:767px)").matches ? el.getBoundingClientRect().height : 0));
    observer.observe(el);
    return () => observer.disconnect();
  }, [heightChange]);
  useEffect(() => {
    if (!filterOpen) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector('dialog[open], [role="dialog"]')) {
        event.preventDefault(); toggleFilters(); trigger.current?.focus();
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [filterOpen, toggleFilters]);
  return <aside className="hf-map-sheet" ref={sheet} data-snap={snap} aria-label={c.sheet}>
    <button className="hf-sheet-handle" type="button" aria-label={c.handle + " · " + c.panelNames[snap]}
      onKeyDown={event => {
        if (["Enter"," ","ArrowUp","ArrowDown","Home","End"].includes(event.key)) {
          event.preventDefault(); onSnap(resolveSheetKeySnap(snap, event.key));
        }
      }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { y: event.clientY, time: event.timeStamp, h: sheet.current!.offsetHeight, id: event.pointerId };
      }}
      onPointerCancel={() => { start.current = null; }}
      onPointerUp={event => {
        const drag = start.current; start.current = null;
        if (!drag || drag.id !== event.pointerId) return;
        const delta = event.clientY - drag.y;
        const shellHeight = sheet.current!.parentElement!.clientHeight;
        const safeInset = parseFloat(getComputedStyle(sheet.current!).paddingBottom) || 0;
        onSnap(resolveSheetDragSnap(snap, delta, delta / Math.max(1, event.timeStamp - drag.time), drag.h,
          { peek: Math.max(96, 88 + safeInset), half: Math.min(420, Math.max(320, window.innerHeight * .46)), full: shellHeight - 8 }));
      }}
      onClick={event => { if (event.detail === 0) onSnap(resolveSheetKeySnap(snap, "Enter")); }}>
      <span aria-hidden="true"/>
    </button>
    <span className="sr-only" aria-live="polite">{c.sheet + " · " + c.panelNames[snap]}</span>
    <div className="hf-sheet-summary"><strong>{summary}</strong><button type="button" ref={trigger} aria-expanded={filterOpen}
      onClick={toggleFilters}>{filterOpen ? c.apply : c.filters}</button></div>
    <div className="hf-sheet-scroll" key={filterOpen ? "filters" : contentKey}>{children}</div>
  </aside>;
}
