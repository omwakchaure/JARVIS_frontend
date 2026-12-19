"use client";

import { API_BASE, api } from "@/lib/api";
import { useAsync, useLocalStorage } from "@/lib/hooks";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/PageHeader";
import { CopyButton, Spinner } from "@/components/ui/Visuals";
import { useApp } from "@/components/shell/AppContext";
import { useState } from "react";

const providers = [
  {
    name: "Groq", tag: "Free tier · very fast", url: "https://console.groq.com/keys",
    env: "AI_BASE_URL=https://api.groq.com/openai/v1\nAI_API_KEY=your-groq-key\nAI_MODEL=llama-3.3-70b-versatile",
  },
  {
    name: "Google Gemini", tag: "Free tier", url: "https://aistudio.google.com/apikey",
    env: "AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai\nAI_API_KEY=your-gemini-key\nAI_MODEL=gemini-2.0-flash",
  },
  {
    name: "Ollama", tag: "100% local · no key", url: "https://ollama.com/download",
    env: "AI_BASE_URL=http://localhost:11434/v1\nAI_MODEL=llama3.1",
  },
];

export default function Settings() {
  const { health, apiDown, refreshHealth, theme, toggleTheme } = useApp();
  const [name, setName] = useLocalStorage("jarvis.name", "");
  const [checking, setChecking] = useState(false);
  const feeds = useAsync(() => api.sources().then((r) => r.data.feeds));
  const keyed = feeds.data?.filter((f) => f.needs_key) ?? [];
  const keyEnv = keyed.map((f) => (f.key_env ?? []).map((k) => `${k}=`).join("\n")).join("\n") + "\n# Country for Adzuna + JSearch (in, us, gb, de…)\nJOB_SEARCH_COUNTRY=in\n# Re-run saved searches + company scans every N hours (0 = off)\nAUTO_SCAN_HOURS=6";

  const rows: { label: string; ok: boolean | null; value: string; help?: string }[] = [
    { label: "API server", ok: apiDown ? false : health ? true : null, value: apiDown ? "Offline" : health ? "Online" : "Checking…", help: apiDown ? "Run: go run ./cmd/api (in backend/)" : undefined },
    { label: "PostgreSQL", ok: health ? health.database === "connected" : null, value: health?.database.replace("_", " ") ?? "—", help: health && health.database !== "connected" ? "Set DATABASE_URL in backend/.env, then go run ./cmd/migrate up" : undefined },
    { label: "AI coach", ok: health ? health.ai === "configured" : null, value: health?.ai === "configured" ? `Enabled · ${health.ai_model}` : "Not configured (optional)" },
    { label: "Resume analysis", ok: health ? true : null, value: health ? `${health.analysis_engine} · ${health.resume_formats.join(" ")} · max ${health.max_upload_mb} MB` : "—" },
    { label: "Company job boards", ok: health ? true : null, value: health?.job_connectors.join(", ") ?? "—" },
    { label: "Job search feeds", ok: health ? true : null, value: health ? `${health.job_feeds?.length ?? 0} active: ${health.job_feeds?.join(", ")}` : "—" },
  ];

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader eyebrow="System" title="Settings" subtitle="Personalise JARVIS and check that every integration is healthy." />

      <div className="grid grid-2">
        <section className="card">
          <div className="card-head"><h2>Personal</h2></div>
          <div className="stack" style={{ gap: 14 }}>
            <div className="field">
              <label className="label" htmlFor="nm">Your first name</label>
              <input id="nm" className="input" placeholder="Used for your greeting" value={name} onChange={(e) => setName(e.target.value)} />
              <span className="hint">Stored only in this browser.</span>
            </div>
            <div className="row between">
              <div><b>Appearance</b><div className="small faint">{theme === "dark" ? "Dark" : "Light"} theme</div></div>
              <button className="btn" onClick={toggleTheme}><Icon name={theme === "dark" ? "sun" : "moon"} size={15} /> Switch to {theme === "dark" ? "light" : "dark"}</button>
            </div>
            <div className="row between">
              <div><b>Keyboard</b><div className="small faint">Command palette, search and save</div></div>
              <div className="row tight small"><kbd>Ctrl K</kbd><kbd>/</kbd><kbd>Ctrl S</kbd></div>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>System status</h2>
            <button className="btn sm" onClick={async () => { setChecking(true); await refreshHealth(); setChecking(false); }}>{checking ? <Spinner /> : <Icon name="refresh" size={14} />} Re-check</button>
          </div>
          <div className="list">
            {rows.map((r) => (
              <div key={r.label} className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
                <span className={`dot ${r.ok === null ? "" : r.ok ? "good" : "warn"}`} style={{ marginTop: 7 }} />
                <div className="grow">
                  <div className="row between"><b className="small">{r.label}</b><span className="small faint" style={{ textTransform: "capitalize" }}>{r.value}</span></div>
                  {r.help && <div className="tiny" style={{ color: "var(--warn)" }}>{r.help}</div>}
                </div>
              </div>
            ))}
          </div>
          <p className="tiny faint mt">API base URL: <code>{API_BASE}</code></p>
        </section>
      </div>

      <section className="card" id="ai">
        <div className="card-head">
          <div><h2>AI coach — free providers</h2><div className="card-sub">Add one block to <code>backend/.env</code> and restart the API. Any OpenAI-compatible endpoint works.</div></div>
          {health?.ai === "configured" && <span className="badge good"><Icon name="check" size={12} /> Active: {health.ai_model}</span>}
        </div>
        <div className="grid grid-3">
          {providers.map((p) => (
            <div key={p.name} className="card" style={{ background: "var(--surface-2)", boxShadow: "none" }}>
              <div className="row between"><h3>{p.name}</h3><span className="badge good">{p.tag}</span></div>
              <div className="code-block mt"><pre>{p.env}</pre><CopyButton text={p.env} /></div>
              <a href={p.url} target="_blank" rel="noreferrer" className="btn sm ghost mt-s"><Icon name="external" size={13} /> Get {p.name === "Ollama" ? "Ollama" : "a free key"}</a>
            </div>
          ))}
        </div>
      </section>

      <section className="card" id="feeds">
        <div className="card-head">
          <div><h2>Job search sources</h2><div className="card-sub">Key-free sources work out of the box. Add free keys to <code>backend/.env</code> to unlock aggregators — JSearch brings in LinkedIn, Naukri, Indeed and Glassdoor listings via Google for Jobs.</div></div>
          {feeds.data && <span className="badge good">{feeds.data.filter((f) => f.enabled).length}/{feeds.data.length} active</span>}
        </div>
        {feeds.loading ? <Spinner /> : feeds.error ? <div className="alert warn"><Icon name="alert" /><div>{feeds.error.message}</div></div> : (
          <>
            <div className="grid grid-2" style={{ gap: 10 }}>
              {feeds.data?.map((f) => (
                <div key={f.id} className="list-item" style={{ alignItems: "flex-start" }}>
                  <span className={`dot ${f.enabled ? "good" : ""}`} style={{ marginTop: 6 }} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row between"><b className="small">{f.label}</b><span className={`badge ${f.enabled ? "good" : ""}`}>{f.enabled ? "Active" : f.free}</span></div>
                    <div className="tiny faint">{f.coverage}</div>
                    {!f.enabled && f.key_env && (
                      <div className="row tight mt-s">
                        <code className="tiny">{f.key_env.join(" + ")}</code>
                        {f.signup_url && <a className="btn sm ghost" href={f.signup_url} target="_blank" rel="noreferrer"><Icon name="external" size={13} /> Get a free key</a>}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="code-block mt"><pre>{keyEnv}</pre><CopyButton text={keyEnv} /></div>
            <p className="tiny faint mt-s">Restart the API after editing <code>.env</code>. LinkedIn and Naukri have no free public API, and scraping them breaks their terms — use JSearch, or the “Also search on” links on the Find jobs page.</p>
          </>
        )}
      </section>

      <section className="card">
        <div className="card-head"><div><h2>Company job boards</h2><div className="card-sub">Public, key-free APIs. Paste a company&apos;s careers URL in the format below.</div></div></div>
        <div className="grid grid-2" style={{ gap: 10 }}>
          {[
            ["Greenhouse", "boards.greenhouse.io/<company>  or  job-boards.greenhouse.io/<company>"],
            ["Lever", "jobs.lever.co/<company>"],
            ["Ashby", "jobs.ashbyhq.com/<company>"],
            ["SmartRecruiters", "careers.smartrecruiters.com/<company>"],
            ["Workable", "apply.workable.com/<company>"],
            ["Recruitee", "<company>.recruitee.com"],
            ["Breezy HR", "<company>.breezy.hr"],
          ].map(([n, u]) => (
            <div key={n} className="list-item"><Icon name="link" size={16} /><div><b className="small">{n}</b><div className="tiny faint mono">{u}</div></div></div>
          ))}
        </div>
      </section>
    </div>
  );
}
