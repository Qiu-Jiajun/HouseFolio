"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Notice = { text: string; actionLabel?: string; onAction?: () => void; durationMs?: number };
const ToastContext = createContext<(input: string | Notice) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), notice.durationMs ?? 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return <ToastContext.Provider value={input => setNotice(typeof input === "string" ? { text: input } : input)}>
    {children}
    <div role="status" aria-atomic="true" className="kt-toast">{notice?.text}
      {notice?.actionLabel && notice.onAction && <button type="button" className="min-h-11 px-3 underline"
        onClick={() => { notice.onAction?.(); setNotice(null); }}>{notice.actionLabel}</button>}
    </div>
  </ToastContext.Provider>;
}

export function useToast() { return useContext(ToastContext); }
