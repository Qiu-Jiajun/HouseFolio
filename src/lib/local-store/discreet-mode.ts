"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

const key = "housefolio:discreet";
const changed = "housefolio:discreet-changed";
let temporary: boolean | undefined;

export function isDiscreet() {
  if (typeof window === "undefined") return false;
  if (temporary !== undefined) return temporary;
  try { return window.sessionStorage.getItem(key) === "true"; }
  catch { return false; }
}

function reflect(active: boolean) {
  if (active) document.documentElement.dataset.discreet = "true";
  else delete document.documentElement.dataset.discreet;
}

export function toggleDiscreet() {
  const active = !isDiscreet();
  try {
    if (active) window.sessionStorage.setItem(key, "true");
    else window.sessionStorage.removeItem(key);
    temporary = undefined;
  } catch { temporary = active; }
  reflect(active);
  window.dispatchEvent(new Event(changed));
}

export function subscribeDiscreet(notify: () => void) {
  window.addEventListener(changed, notify);
  return () => window.removeEventListener(changed, notify);
}

export function useDiscreetMode() {
  const active = useSyncExternalStore(subscribeDiscreet, isDiscreet, () => false);
  useLayoutEffect(() => { reflect(isDiscreet()); }, [active]);
  return active;
}
