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

export function notifyListingChange() {
  queueMicrotask(() => window.dispatchEvent(new Event("housefolio-updated")));
}
