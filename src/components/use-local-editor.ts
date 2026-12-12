"use client";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";

// Each form keeps the version it actually displayed, including legacy rows without timestamps.
export function useLocalEditor(version: () => string, reload: () => void) {
  const base = useRef("");
  const dirty = useRef(false);
  const [conflict, setConflict] = useState(false);
  const reset = useCallback((next: string) => {
    base.current = next;
    dirty.current = false;
    setConflict(false);
  }, []);
  const refresh = () => { reload(); reset(version()); };
  const changed = useEffectEvent(() => {
    if (!base.current || base.current === version()) return;
    if (dirty.current) setConflict(true);
    else refresh();
  });
  useEffect(() => subscribeToListingChanges(changed), []);
  return {
    conflict, reset, refresh,
    markDirty: () => { dirty.current = true; },
    canSave(force = false) {
      if (force || base.current === version()) return true;
      setConflict(true);
      return false;
    },
  };
}
