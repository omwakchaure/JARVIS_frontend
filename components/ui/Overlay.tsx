"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";

function useEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
}

export function Modal({ title, children, onClose, footer }: { title: string; children: ReactNode; onClose: () => void; footer?: ReactNode }) {
  useEscape(onClose);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector<HTMLElement>("input,textarea,select,button")?.focus(); }, []);
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="row between mb">
          <h2>{title}</h2>
          <button className="btn ghost icon sm" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        {children}
        {footer && <div className="row mt" style={{ justifyContent: "flex-end" }}>{footer}</div>}
      </div>
    </>
  );
}

export function Drawer({ children, header, onClose }: { children: ReactNode; header: ReactNode; onClose: () => void }) {
  useEscape(onClose);
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true">
        <div className="drawer-head">
          <div className="row" style={{ alignItems: "flex-start" }}>
            <div className="grow">{header}</div>
            <button className="btn ghost icon sm" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
          </div>
        </div>
        <div className="drawer-body">{children}</div>
      </aside>
    </>
  );
}

/** Promise-free confirm: render it when you need it. */
export function ConfirmModal({ title, message, confirmLabel = "Delete", onConfirm, onClose, busy }: {
  title: string; message: ReactNode; confirmLabel?: string; onConfirm: () => void; onClose: () => void; busy?: boolean;
}) {
  return (
    <Modal title={title} onClose={onClose} footer={<>
      <button className="btn ghost" onClick={onClose}>Cancel</button>
      <button className="btn danger" onClick={onConfirm} disabled={busy}>{busy && <span className="spinner" />}{confirmLabel}</button>
    </>}>
      <p className="muted">{message}</p>
    </Modal>
  );
}
