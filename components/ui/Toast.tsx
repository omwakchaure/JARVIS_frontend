"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Tone = "good" | "bad" | "info";
type ToastItem = { id: number; tone: Tone; title: string; message?: string };
type ToastFn = (title: string, message?: string) => void;
type ToastApi = { success: ToastFn; error: ToastFn; info: ToastFn };

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((tone: Tone, title: string, message?: string) => {
    const id = Date.now() + Math.random();
    setItems((list) => [...list.slice(-3), { id, tone, title, message }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), tone === "bad" ? 7000 : 4200);
  }, []);
  const [api] = useState<ToastApi>(() => ({
    success: (t, m) => push("good", t, m),
    error: (t, m) => push("bad", t, m),
    info: (t, m) => push("info", t, m),
  }));
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>
            <span className="toast-icon">{t.tone === "good" ? "✓" : t.tone === "bad" ? "!" : "i"}</span>
            <div className="grow">
              <div className="toast-title">{t.title}</div>
              {t.message && <div className="toast-msg">{t.message}</div>}
            </div>
            <button className="btn ghost sm icon" aria-label="Dismiss" onClick={() => setItems((l) => l.filter((x) => x.id !== t.id))}>×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
