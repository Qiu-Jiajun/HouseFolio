"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { runLegacyMockListingCleanupOnce } from "@/lib/local-store/legacy-mock-cleanup";
import { ensureListingTags } from "@/lib/local-store/listing-tags";
import { uiCopy } from "@/content/zh-cn";

let startup: Promise<unknown> | undefined;

export function ShellStartup({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    startup ??= runLegacyMockListingCleanupOnce().then(ensureListingTags);
    let active = true;
    const done = () => { if (active) setReady(true); };
    void startup.then(done, done);
    return () => { active = false; };
  }, []);
  // RC1 viewing log also runs cleanup on mount. Let shell initialization
  // finish first so both entry points never delete the same legacy rows concurrently.
  if (!ready && pathname === "/viewing-log") return <p role="status">{uiCopy.loading}</p>;
  return children;
}
