"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { ToastProvider } from "@/components/ui/Toast";
import { AppProvider, useApp } from "./AppContext";
import { CommandPalette } from "./CommandPalette";
import { navItems } from "./nav";

function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const pathname = usePathname();
  const { health, apiDown, theme, toggleTheme, setPaletteOpen } = useApp();
  const sections = [...new Set(navItems.map((n) => n.section))];
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  let tone = "warn", label = "Connecting…";
  if (apiDown) { tone = "bad"; label = "API offline"; }
  else if (health) {
    tone = health.database === "connected" ? "good" : "warn";
    label = health.database === "connected" ? "All systems go" : "API up · no database";
  }

  return (
    <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Main navigation">
      <Link href="/" className="brand" onClick={onNavigate}>
        <div className="brand-mark">J</div>
        <div><div className="brand-name">JARVIS</div><div className="brand-sub">Job intelligence</div></div>
      </Link>
      <button className="search-trigger" onClick={() => setPaletteOpen(true)}>
        <Icon name="search" size={15} /> Search & commands <kbd>Ctrl K</kbd>
      </button>
      <nav className="nav">
        {sections.map((s) => (
          <div key={s}>
            <div className="nav-section">{s}</div>
            {navItems.filter((n) => n.section === s).map((n) => (
              <Link key={n.href} href={n.href} className={isActive(n.href) ? "active" : ""} aria-current={isActive(n.href) ? "page" : undefined} onClick={onNavigate}>
                <Icon name={n.icon} /> {n.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-foot">
        <button className="btn ghost sm" style={{ justifyContent: "flex-start" }} onClick={toggleTheme}>
          <Icon name={theme === "dark" ? "sun" : "moon"} size={15} /> {theme === "dark" ? "Light" : "Dark"} mode
        </button>
        <Link href="/settings" className="conn" onClick={onNavigate} title="System status">
          <span className={`dot ${tone}`} /> {label}
        </Link>
      </div>
    </aside>
  );
}

function OfflineBanner() {
  const { apiDown, refreshHealth } = useApp();
  const [busy, setBusy] = useState(false);
  if (!apiDown) return null;
  return (
    <div className="alert bad mb fade-in">
      <Icon name="alert" />
      <div className="grow">
        <b>Can&apos;t reach the JARVIS API.</b>
        <div className="small muted">Start it with <code>go run ./cmd/api</code> in <code>backend/</code>. The quick analyzer needs the API too, but no database.</div>
      </div>
      <button className="btn sm" disabled={busy} onClick={async () => { setBusy(true); await refreshHealth(); setBusy(false); }}>
        {busy ? <span className="spinner" /> : <Icon name="refresh" size={14} />} Retry
      </button>
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="shell">
      <Sidebar open={open} onNavigate={() => setOpen(false)} />
      {open && <div className="overlay" style={{ zIndex: 65 }} onClick={() => setOpen(false)} />}
      <div style={{ minWidth: 0 }}>
        <div className="mobile-bar">
          <button className="btn ghost icon" aria-label="Open menu" onClick={() => setOpen(true)}><Icon name="menu" /></button>
          <div className="brand-mark" style={{ width: 28, height: 28, fontSize: 13 }}>J</div>
          <b style={{ letterSpacing: ".2em" }}>JARVIS</b>
        </div>
        <main className="main" id="main">
          <OfflineBanner />
          {children}
        </main>
      </div>
      <CommandPalette />
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AppProvider>
      <ToastProvider>
        <Frame>{children}</Frame>
      </ToastProvider>
    </AppProvider>
  );
}
