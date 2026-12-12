export function subscribeToListingChanges(refresh: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key.startsWith("housefolio:")) refresh();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener("housefolio-updated", refresh);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("housefolio-updated", refresh);
  };
}

let batchDepth = 0;
let pending = false;

function finishBatch() {
  batchDepth -= 1;
  if (batchDepth === 0 && pending) {
    pending = false;
    notifyListingChange();
  }
}

export function batchListingNotifications<T>(write: () => T): T {
  batchDepth += 1;
  try { return write(); } finally { finishBatch(); }
}

export async function batchListingNotificationsAsync<T>(write: () => Promise<T>): Promise<T> {
  batchDepth += 1;
  try { return await write(); } finally { finishBatch(); }
}

export function notifyListingChange() {
  if (batchDepth > 0) { pending = true; return; }
  queueMicrotask(() => window.dispatchEvent(new Event("housefolio-updated")));
}
