"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { clearDemoBoard, loadDemoBoard } from "@/lib/local-store/demo-board";
import { localViewingCopy as copy, uiCopy } from "@/content/zh-cn";
import { useToast } from "./ui/toast";

export function DemoBoardAction({ count = 0, home = false }: { count?: number; home?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  const router = useRouter();
  async function act() {
    setBusy(true);
    try {
      if (count) { await clearDemoBoard(); toast(copy.demoCleared); }
      else { loadDemoBoard(); router.push("/portfolio"); }
    } catch { setError(uiCopy.saveError); }
    finally { setBusy(false); }
  }
  return <div className="flex flex-wrap items-center gap-3">{count > 0 && <span>{copy.demoCount(count)}</span>}
    <button type="button" disabled={busy} className="hf-button min-h-11" onClick={act}>{count ? copy.demoClear : home ? copy.demoTry : copy.demoLoad}</button>
    {error && <span role="alert">{error}</span>}</div>;
}
