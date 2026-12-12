/**
 * G4: key-tag numbers. PURE: no storage access, so it is safe to import from
 * user-preferences.ts and listings.ts without cycles.
 */
export const TAG_NO_MAX = 9999;
export const TAG_COLOR_COUNT = 8;

export type TagColor = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type ListingTag = { no: number; label: string; color: TagColor; provisional: boolean };

type Taggable = { id: string; createdAt?: string; tagNo?: number };

/** One legal range for both tagNo and tagCounter (G4 patch 3). */
export function isTagNo(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= TAG_NO_MAX;
}

export function tagColor(no: number): TagColor {
  return ((((no - 1) % TAG_COLOR_COUNT) + TAG_COLOR_COUNT) % TAG_COLOR_COUNT + 1) as TagColor;
}

/** 7 → "07", 99 → "99", 128 → "128". */
export function tagLabel(no: number): string {
  return no < 100 ? String(no).padStart(2, "0") : String(no);
}

/** Oldest first; empty createdAt (old imports) sorts first; ties broken by id. Deterministic. */
function byAge(a: Taggable, b: Taggable): number {
  const ca = a.createdAt ?? "";
  const cb = b.createdAt ?? "";
  if (ca !== cb) return ca < cb ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function nextTagNo(listings: readonly Taggable[], counter = 0): number {
  const maxExisting = listings.reduce((m, l) => (isTagNo(l.tagNo) ? Math.max(m, l.tagNo) : m), 0);
  const next = Math.max(maxExisting, isTagNo(counter) ? counter : 0) + 1;
  if (next > TAG_NO_MAX) throw new RangeError("tag numbers exhausted");
  return next;
}

/**
 * Give every listing a unique, valid tagNo without renumbering existing ones.
 * - Duplicate tagNo: the older listing keeps it, the newer one is renumbered.
 * - Invalid / missing tagNo: assigned after the current maximum, oldest first.
 * - Gaps are never filled; the counter never goes down (an empty list keeps it: T30).
 * Array order is preserved; untouched rows keep their object identity.
 */
export function backfillTagNumbers<T extends Taggable>(
  listings: readonly T[],
  counter = 0,
): { listings: T[]; counter: number; changed: boolean } {
  const ordered = [...listings].sort(byAge);
  const assigned = new Map<string, number>();
  const used = new Set<number>();
  for (const listing of ordered) {
    if (isTagNo(listing.tagNo) && !used.has(listing.tagNo)) {
      used.add(listing.tagNo);
      assigned.set(listing.id, listing.tagNo);
    }
  }
  let max = Math.max(isTagNo(counter) ? counter : 0, ...used);
  for (const listing of ordered) {
    if (assigned.has(listing.id)) continue;
    max += 1;
    if (max > TAG_NO_MAX) throw new RangeError("tag numbers exhausted");
    assigned.set(listing.id, max);
  }
  let changed = false;
  const next = listings.map((listing) => {
    const tagNo = assigned.get(listing.id)!;
    if (listing.tagNo === tagNo) return listing;
    changed = true;
    return { ...listing, tagNo };
  });
  return { listings: next, counter: max, changed };
}

/**
 * Display map for ALL listings at once (G4 patch 1). Uses the same rule as the
 * write-back, so every page shows identical numbers even before the shell's
 * ensureListingTags() has persisted them. Rows that are not yet stored are
 * marked provisional.
 */
export function buildListingTagMap(listings: readonly Taggable[], counter = 0): Map<string, ListingTag> {
  const { listings: tagged } = backfillTagNumbers(listings, counter);
  const map = new Map<string, ListingTag>();
  tagged.forEach((row, i) => {
    const no = row.tagNo!;
    map.set(row.id, { no, label: tagLabel(no), color: tagColor(no), provisional: listings[i].tagNo !== no });
  });
  return map;
}
