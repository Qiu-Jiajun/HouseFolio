/**
 * A11 + pitfall 4: in-memory cache of cover objectURLs keyed by listingId, so the
 * same cover is not re-read from IndexedDB and re-encoded on every card mount
 * (portfolio card, viewing card, compare column head all share it).
 *
 * - Concurrent requests for the same listing share one in-flight promise.
 * - LRU-bounded; evicted URLs are revoked (no leaked blobs).
 * - invalidate(listingId) when that listing's photos change (other listings'
 *   in-flight loads are unaffected); clear() on 「清除全部照片」.
 * The loader is injected so this stays testable without IndexedDB.
 */
export type CoverLoader = (listingId: string) => Promise<Blob | null>;

export function createCoverUrlCache(
  loader: CoverLoader,
  options: { max?: number; createUrl?: (b: Blob) => string; revokeUrl?: (u: string) => void } = {},
) {
  const max = options.max ?? 60;
  const createUrl = options.createUrl ?? ((b: Blob) => URL.createObjectURL(b));
  const revokeUrl = options.revokeUrl ?? ((u: string) => URL.revokeObjectURL(u));
  const urls = new Map<string, string | null>(); // insertion order = LRU order
  const inflight = new Map<string, Promise<string | null>>();
  // Per-listing versions: invalidate(A) must not discard B's in-flight load.
  const versions = new Map<string, number>();
  let clearGen = 0;
  const versionOf = (id: string) => `${clearGen}:${versions.get(id) ?? 0}`;

  function touch(id: string, url: string | null) {
    urls.delete(id);
    urls.set(id, url);
    while (urls.size > max) {
      const [oldId, oldUrl] = urls.entries().next().value as [string, string | null];
      urls.delete(oldId);
      if (oldUrl) revokeUrl(oldUrl);
    }
  }

  return {
    /** Synchronous peek: lets a remount render the photo on its first frame. */
    peek(listingId: string): string | null | undefined {
      return urls.get(listingId);
    },
    get(listingId: string): Promise<string | null> {
      if (urls.has(listingId)) {
        const url = urls.get(listingId)!;
        touch(listingId, url);
        return Promise.resolve(url);
      }
      const pending = inflight.get(listingId);
      if (pending) return pending;
      const startedAt = versionOf(listingId);
      const promise = loader(listingId)
        .then((blob) => {
          const url = blob ? createUrl(blob) : null;
          if (startedAt !== versionOf(listingId)) {
            if (url) revokeUrl(url); // invalidated while loading: don't cache stale data
            return null;
          }
          touch(listingId, url);
          return url;
        })
        .catch(() => null)
        .finally(() => {
          // only drop our own entry; a newer request may have replaced it after invalidate()
          if (inflight.get(listingId) === promise) inflight.delete(listingId);
        });
      inflight.set(listingId, promise);
      return promise;
    },
    invalidate(listingId: string) {
      const url = urls.get(listingId);
      urls.delete(listingId);
      inflight.delete(listingId);
      versions.set(listingId, (versions.get(listingId) ?? 0) + 1);
      if (url) revokeUrl(url);
    },
    clear() {
      for (const url of urls.values()) if (url) revokeUrl(url);
      urls.clear();
      inflight.clear();
      versions.clear();
      clearGen += 1;
    },
    size: () => urls.size,
  };
}
