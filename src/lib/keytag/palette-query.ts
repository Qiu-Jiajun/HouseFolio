/** A14: command palette pure helpers. */

/** "#7" / "07" / "7号" / "＃7" → 7. Bounded to the tag range (≤ 4 digits). */
export function parseTagQuery(query: string): number | null {
  const m = query.trim().match(/^[#＃]?0*(\d{1,4})号?$/);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 ? n : null;
}

/**
 * Enter must not navigate while a Chinese IME is composing (the first Enter
 * commits the pinyin). `keyCode === 229` covers Safari, which reports
 * isComposing=false on the committing keydown.
 */
export function isImeEnter(event: { key: string; isComposing?: boolean; keyCode?: number }): boolean {
  return event.key === "Enter" && (event.isComposing === true || event.keyCode === 229);
}

export type PaletteListing = { id: string; title: string; district: string; tagNo: number };

export function filterPaletteListings(listings: readonly PaletteListing[], query: string, limit = 6): PaletteListing[] {
  const q = query.trim().toLowerCase();
  if (!q) return listings.slice(0, limit);
  const tagNo = parseTagQuery(q);
  const exact = tagNo === null ? [] : listings.filter((l) => l.tagNo === tagNo);
  const text = listings.filter((l) => l.tagNo !== tagNo && (l.title.toLowerCase().includes(q) || l.district.toLowerCase().includes(q)));
  return [...exact, ...text].slice(0, limit);
}

export function movePaletteIndex(current: number, delta: number, total: number): number {
  if (total <= 0) return -1;
  return ((current + delta) % total + total) % total;
}

export function filterPaletteCommands<T extends { label: string; keywords: string }>(commands: readonly T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  return commands.filter(({ label, keywords }) => (label + " " + keywords).toLowerCase().includes(q));
}
