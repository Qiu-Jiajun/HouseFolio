/**
 * Pitfall 4: useSyncExternalStore requires getSnapshot() to return the SAME
 * reference until the data actually changes, otherwise React re-renders in a
 * loop ("The result of getSnapshot should be cached").
 *
 * The cache is keyed by a change version bumped by every housefolio change event
 * (same-tab `housefolio-updated` + cross-tab `storage`), so reads between two
 * events are O(1) and referentially stable. No storage writes happen here.
 */
export type VersionedSnapshotStore<T> = {
  subscribe: (onChange: () => void) => () => void;
  getSnapshot: () => T;
  getServerSnapshot: () => T | null;
  /** test helper */
  version: () => number;
};

export function createVersionedSnapshotStore<T>(
  read: () => T,
  subscribeToChanges: (refresh: () => void) => () => void,
): VersionedSnapshotStore<T> {
  let version = 0;
  let cachedVersion = -1;
  let cached: T;
  const listeners = new Set<() => void>();
  let unsubscribeSource: (() => void) | null = null;

  function bump() {
    version += 1;
    for (const listener of [...listeners]) listener();
  }

  return {
    subscribe(onChange) {
      listeners.add(onChange);
      if (!unsubscribeSource) unsubscribeSource = subscribeToChanges(bump);
      return () => {
        listeners.delete(onChange);
        if (listeners.size === 0 && unsubscribeSource) {
          unsubscribeSource();
          unsubscribeSource = null;
          cachedVersion = -1; // re-read on next subscribe; events were not observed meanwhile
        }
      };
    },
    getSnapshot() {
      if (cachedVersion !== version || listeners.size === 0) {
        cached = read();
        cachedVersion = version;
      }
      return cached;
    },
    getServerSnapshot: () => null,
    version: () => version,
  };
}
