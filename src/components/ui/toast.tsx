"use client";
import { createPortal } from "react-dom";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Notice = { text: string; actionLabel?: string; onAction?: () => void; durationMs?: number };
const ToastContext = createContext<(input: string | Notice) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<(Notice & { dialog: Element | null }) | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), notice.durationMs ?? 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  function show(input: string | Notice) {
    const dialog = document.activeElement?.closest("dialog:modal") ?? null;
    setNotice({ ...(typeof input === "string" ? { text: input } : input), dialog });
  }
  const feedback = <div role="status" aria-atomic="true" className="kt-toast">{notice?.text}
      {notice?.actionLabel && notice.onAction && <button type="button" className="min-h-11 px-3 underline"
        onClick={() => { notice.onAction?.(); setNotice(null); }}>{notice.actionLabel}</button>}
    </div>;
  return <ToastContext.Provider value={show}>
    {children}
    {notice?.dialog ? createPortal(feedback, notice.dialog) : feedback}
  </ToastContext.Provider>;
}

export function useToast() { return useContext(ToastContext); }
