import { notifyListingChange } from "./change-events";
import { loadLocalListings, writeLocalListingsSilently } from "./listings";
import { getUserPreferences, writeUserPreferencesSilently } from "./user-preferences";
import { backfillTagNumbers, buildListingTagMap, type ListingTag } from "@/lib/keytag/tag-numbers";
import type { Listing } from "@/types/listing";

export type EnsureTagsResult = { changed: boolean; ok: boolean };

/**
 * G4 §3.2 + patch 1: idempotent backfill. Called ONCE per page load from the
 * shared shell (`(app)/layout.tsx` and the home page client entry), after
 * runLegacyMockListingCleanupOnce(), so a bookmark straight into /viewing-log,
 * /compare or /portfolio/[id] never shows numbers that differ per page.
 *
 * - The counter never goes down here, including for an empty list (T30).
 * - Write failure (quota) is swallowed: pages keep showing the same provisional
 *   numbers via getListingTagMap(), and the next load retries (T23).
 */
export function ensureListingTags(): EnsureTagsResult {
  if (typeof window === "undefined") return { changed: false, ok: true };
  const prefs = getUserPreferences();
  const counter = prefs.tagCounter ?? 0;
  const result = backfillTagNumbers(loadLocalListings(), counter);
  const counterChanged = result.counter !== counter && result.counter > 0;
  if (!result.changed && !counterChanged) return { changed: false, ok: true };
  try {
    if (result.changed) writeLocalListingsSilently(result.listings);
    if (counterChanged) writeUserPreferencesSilently({ tagCounter: result.counter });
  } catch {
    return { changed: false, ok: false };
  }
  notifyListingChange();
  return { changed: true, ok: true };
}

/**
 * Read-only tag map for display. No writes (T13). Pages must use this map, not
 * per-page array indices, so every surface shows the same number and colour.
 */
export function getListingTagMap(listings: Pick<Listing, "id" | "createdAt" | "tagNo">[] = loadLocalListings()): Map<string, ListingTag> {
  return buildListingTagMap(listings, getUserPreferences().tagCounter ?? 0);
}

/** For Settings 「房签编号 · 已分配 N 个 · 下一个 #M」. */
export function getTagSummary() {
  const listings = loadLocalListings();
  const map = getListingTagMap(listings);
  const pending = listings.filter(l => map.get(l.id)?.provisional).length;
  const max = Math.max(getUserPreferences().tagCounter ?? 0, ...[...map.values()].map(t => t.no));
  return { assigned: listings.length - pending, pending, next: max + 1 };
}

/**
 * G4 §10 Q5: called after the sample board's 「清空示例」 removed every isDemo row.
 * Only when NO listing remains is the counter reset, so the user's first real
 * listing becomes 01. Uses writeUserPreferencesSilently, which removes the key
 * instead of leaving `{}` behind when tagCounter was its only field (T30b).
 * The caller notifies once after its own deletions.
 */
export function resetTagCounterIfNoListings(): boolean {
  if (loadLocalListings().length > 0) return false;
  if (getUserPreferences().tagCounter === undefined) return false;
  writeUserPreferencesSilently({ tagCounter: undefined });
  return true;
}

/**
 * G4 patch 3: after an import that brought `housefolio:listings` but NOT
 * `housefolio:user-preferences`, the device's old counter must not leak into the
 * imported set (old counter 50 + 3 imported rows ≠ 51/52/53). Reset the counter
 * to the imported rows' own max tagNo, then backfill.
 */
export function reconcileTagsAfterImport(importedKeys: readonly string[]): EnsureTagsResult {
  const hasListings = importedKeys.includes("housefolio:listings");
  if (!hasListings) return { changed: false, ok: true };
  if (!importedKeys.includes("housefolio:user-preferences")) {
    try {
      writeUserPreferencesSilently({ tagCounter: undefined });
    } catch {
      return { changed: false, ok: false };
    }
  }
  return ensureListingTags();
}
