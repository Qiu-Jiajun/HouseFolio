"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const ToastContext = createContext<(text: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return <ToastContext.Provider value={setNotice}>
    {children}
    <div role="status" aria-atomic="true" className="kt-toast">{notice}</div>
  </ToastContext.Provider>;
}

export function useToast() { return useContext(ToastContext); }
