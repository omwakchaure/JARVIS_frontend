"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useToast, errMsg } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { useApp } from "./AppContext";
import { navItems } from "./nav";

type Command = { id: string; label: string; group: string; icon: IconName; hint?: string; keywords?: string; run: () => void | Promise<void> };

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, toggleTheme, theme } = useApp();
  const router = useRouter();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands = useMemo<Command[]>(() => [
    ...navItems.map((n) => ({ id: n.href, label: n.label, group: "Go to", icon: n.icon, keywords: n.keywords, run: () => router.push(n.href) })),
    { id: "upload", label: "Upload a resume", group: "Actions", icon: "upload", keywords: "cv add new", run: () => router.push("/resumes?upload=1") },
    { id: "add-job", label: "Add a job manually", group: "Actions", icon: "plus", keywords: "paste linkedin", run: () => router.push("/jobs?new=1") },
    { id: "add-company", label: "Add a company to watch", group: "Actions", icon: "building", keywords: "watchlist", run: () => router.push("/companies?new=1") },
    {
      id: "scan", label: "Scan everything now (boards + saved searches)", group: "Actions", icon: "radar", keywords: "fetch refresh greenhouse lever ashby feeds",
      run: async () => {
        toast.info("Scanning job boards…", "This can take a few seconds per company.");
        try {
          const { data } = await api.scanAll();
          toast.success(`Scan complete: ${data.new_jobs} new jobs`, `${data.jobs_found} matches from ${data.results.length} compan${data.results.length === 1 ? "y" : "ies"} and ${data.searches.length} saved search${data.searches.length === 1 ? "" : "es"}`);
        } catch (e) { toast.error("Scan failed", errMsg(e)); }
      },
    },
    { id: "theme", label: `Switch to ${theme === "dark" ? "light" : "dark"} theme`, group: "Preferences", icon: theme === "dark" ? "sun" : "moon", keywords: "dark light mode", run: toggleTheme },
  ], [router, toast, theme, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    const searchJobs: Command = { id: "search-jobs", label: `Search jobs for “${query.trim()}”`, group: "Search the web", icon: "globe",
      run: () => router.push(`/search?q=${encodeURIComponent(query.trim())}`) };
    return [...commands
      .map((c) => {
        const hay = `${c.label} ${c.keywords ?? ""}`.toLowerCase();
        let score = hay.includes(q) ? 2 : 0;
        if (!score) { // loose subsequence match
          let i = 0;
          for (const ch of hay) if (ch === q[i]) i++;
          score = i === q.length ? 1 : 0;
        }
        return { c, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.c), searchJobs];
  }, [commands, query, router]);

  useEffect(() => { if (paletteOpen) { setQuery(""); setIndex(0); setTimeout(() => inputRef.current?.focus(), 10); } }, [paletteOpen]);
  useEffect(() => setIndex(0), [query]);

  if (!paletteOpen) return null;
  const close = () => setPaletteOpen(false);
  const run = (c: Command) => { close(); void c.run(); };

  let lastGroup = "";
  return (
    <>
      <div className="overlay" onClick={close} />
      <div className="modal palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="palette-input">
          <Icon name="search" />
          <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a command or page…"
            aria-label="Search commands" role="combobox" aria-expanded="true" aria-controls="palette-list"
            onKeyDown={(e) => {
              if (e.key === "Escape") close();
              if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(filtered.length - 1, i + 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(0, i - 1)); }
              if (e.key === "Enter" && filtered[index]) run(filtered[index]);
            }} />
          <kbd>esc</kbd>
        </div>
        <div className="palette-list" id="palette-list" role="listbox">
          {filtered.length === 0 && <div className="empty"><p>No matching commands.</p></div>}
          {filtered.map((c, i) => {
            const header = c.group !== lastGroup ? <div className="palette-group">{c.group}</div> : null;
            lastGroup = c.group;
            return (
              <div key={c.id}>
                {header}
                <div className="palette-item" role="option" aria-selected={i === index} onMouseEnter={() => setIndex(i)} onClick={() => run(c)}>
                  <Icon name={c.icon} />
                  <span>{c.label}</span>
                  {i === index && <span className="hint">↵</span>}
                </div>
              </div>
            );
          })}
        </div>
        <div className="palette-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> navigate</span><span><kbd>↵</kbd> run</span><span><kbd>Ctrl</kbd> <kbd>K</kbd> toggle</span></div>
      </div>
    </>
  );
}
