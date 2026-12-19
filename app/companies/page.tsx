"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api, type Company, type ScanResult } from "@/lib/api";
import { detectProvider, providerLabel, supportedBoards, timeAgo } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { Icon } from "@/components/ui/Icon";
import { ConfirmModal, Modal } from "@/components/ui/Overlay";
import { PageHeader } from "@/components/ui/PageHeader";
import { errMsg, useToast } from "@/components/ui/Toast";
import { Avatar, EmptyState, Skeleton, Spinner } from "@/components/ui/Visuals";

const examples = [
  { name: "Vercel", url: "https://job-boards.greenhouse.io/vercel" },
  { name: "Linear", url: "https://jobs.ashbyhq.com/linear" },
  { name: "Figma", url: "https://boards.greenhouse.io/figma" },
  { name: "Notion", url: "https://jobs.ashbyhq.com/notion" },
  { name: "Hugging Face", url: "https://apply.workable.com/huggingface" },
];

export default function CompaniesPage() {
  return <Suspense><Companies /></Suspense>;
}

function Companies() {
  const toast = useToast();
  const params = useSearchParams();
  const router = useRouter();
  const { data, loading, error, reload, setData } = useAsync(() => api.companies().then((r) => r.data));
  const runs = useAsync(() => api.scanRuns().then((r) => r.data).catch(() => []));
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState<Set<number>>(new Set());
  const [scanAllBusy, setScanAllBusy] = useState(false);
  const [lastScan, setLastScan] = useState<ScanResult[] | null>(null);
  const [editing, setEditing] = useState<Company | null>(null);
  const [deleting, setDeleting] = useState<Company | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const provider = detectProvider(url);

  useEffect(() => { if (params.get("new")) { nameRef.current?.focus(); router.replace("/companies"); } }, [params, router]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    try {
      const { data: c } = await api.createCompany({ name: name.trim(), careers_url: url.trim() });
      setData((list) => [...(list ?? []), c].sort((a, b) => a.name.localeCompare(b.name)));
      setName(""); setUrl("");
      toast.success(`${c.name} added`, c.provider ? `${providerLabel[c.provider]} board detected — scanning now…` : "No supported job board detected; you can still add jobs manually.");
      if (c.provider) void scan(c);
      nameRef.current?.focus();
    } catch (err) { toast.error("Couldn't add company", errMsg(err)); }
    setAdding(false);
  }

  async function scan(c: Company) {
    setScanning((s) => new Set(s).add(c.id));
    try {
      const { data: r } = await api.scanCompany(c.id);
      toast.success(`${c.name}: ${r.jobs_found} open roles`, r.new_jobs ? `${r.new_jobs} new since last scan` : "No new roles since last scan");
      void reload(true); void runs.reload(true);
    } catch (err) { toast.error(`Scan failed for ${c.name}`, errMsg(err)); void runs.reload(true); }
    setScanning((s) => { const n = new Set(s); n.delete(c.id); return n; });
  }

  async function scanAll() {
    setScanAllBusy(true);
    try {
      const { data: r } = await api.scanAll();
      setLastScan(r.results);
      toast.success(`Scan complete: ${r.new_jobs} new jobs`, `${r.jobs_found} roles from ${r.results.length} companies${r.searches.length ? ` + ${r.searches.length} saved searches` : ""}`);
      void reload(true); void runs.reload(true);
    } catch (err) { toast.error("Scan failed", errMsg(err)); }
    setScanAllBusy(false);
  }

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await api.deleteCompany(deleting.id);
      setData((l) => l?.filter((c) => c.id !== deleting.id) ?? null);
      toast.success(`${deleting.name} removed`);
    } catch (err) { toast.error("Delete failed", errMsg(err)); }
    setDeleting(null);
  }

  const scannable = data?.filter((c) => c.provider).length ?? 0;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader eyebrow="Workspace" title="Company watchlist"
        subtitle="Track the employers you care about. JARVIS reads their public job boards for free — no API keys, no scraping."
        actions={<button className="btn primary" onClick={scanAll} disabled={scanAllBusy || !scannable}>
          {scanAllBusy ? <Spinner /> : <Icon name="radar" size={16} />} {scanAllBusy ? "Scanning…" : `Scan all (${scannable})`}
        </button>} />

      <section className="card glass fade-in">
        <form onSubmit={add} className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.6fr) auto", gap: 12, alignItems: "end" }}>
          <div className="field"><label className="label" htmlFor="cn">Company</label><input id="cn" ref={nameRef} required className="input" placeholder="Stripe" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="field">
            <label className="label" htmlFor="cu">Careers page URL</label>
            <input id="cu" className="input" placeholder="https://boards.greenhouse.io/stripe" value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>
          <button className="btn primary" disabled={adding || !name.trim()} style={{ height: 40 }}>{adding ? <Spinner /> : <Icon name="plus" size={16} />} Add</button>
        </form>
        <div className="small mt-s" aria-live="polite" style={{ minHeight: 20 }}>
          {url && (provider
            ? <span style={{ color: "var(--good)" }}><Icon name="check" size={13} /> {providerLabel[provider]} board detected — jobs will be imported automatically.</span>
            : <span className="faint">Not a supported job board. Supported: {supportedBoards}. Or use <Link href="/search" className="link">Find jobs</Link> to search by keyword.</span>)}
        </div>
        <div className="row tight mt-s">
          <span className="tiny faint">Try:</span>
          {examples.map((ex) => <button key={ex.name} type="button" className="chip" style={{ cursor: "pointer" }} onClick={() => { setName(ex.name); setUrl(ex.url); }}>{ex.name}</button>)}
        </div>
      </section>

      {lastScan && (
        <section className="card fade-in">
          <div className="card-head"><h2>Last scan</h2><button className="btn ghost sm" onClick={() => setLastScan(null)}>Dismiss</button></div>
          <div className="list">
            {lastScan.map((r) => (
              <div key={r.company_id} className="row small">
                <span className={`dot ${r.error ? "bad" : "good"}`} />
                <b>{r.company_name}</b>
                <span className="faint">{r.error ? r.error : `${r.jobs_found} roles · ${r.new_jobs} new`}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {error ? <div className="alert bad"><Icon name="alert" /><div>{error.message}</div></div> :
        loading ? <div className="grid grid-auto">{[0, 1, 2].map((i) => <Skeleton key={i} h={150} />)}</div> :
        !data?.length ? <div className="card"><EmptyState icon="building" title="Your watchlist is empty">Add a company above — pick one of the examples to see JARVIS import live jobs in seconds.</EmptyState></div> : (
          <div className="grid grid-auto stagger">
            {data.map((c) => {
              const busy = scanning.has(c.id);
              return (
                <article key={c.id} className="card hoverable">
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    <Avatar name={c.name} size={44} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <h3 className="truncate">{c.name}</h3>
                      {c.careers_url ? <a href={c.careers_url} target="_blank" rel="noreferrer" className="tiny faint truncate" style={{ display: "block" }}>{c.careers_url.replace(/^https?:\/\//, "")} ↗</a> : <span className="tiny faint">No careers URL</span>}
                    </div>
                  </div>
                  <div className="row tight mt">
                    {c.provider ? <span className="badge accent">{providerLabel[c.provider]}</span> : <span className="badge">Manual only</span>}
                    <Link href={`/jobs?q=${encodeURIComponent(c.name)}`} className="badge info">{c.job_count} jobs</Link>
                    <span className="tiny faint">{c.last_scanned_at ? `scanned ${timeAgo(c.last_scanned_at)}` : "never scanned"}</span>
                  </div>
                  <hr className="divider" />
                  <div className="row between">
                    <button className="btn sm" onClick={() => scan(c)} disabled={busy || !c.provider} title={c.provider ? "Fetch open roles" : "Add a supported careers URL to enable scanning"}>
                      {busy ? <Spinner /> : <Icon name="refresh" size={14} />} {busy ? "Scanning…" : "Scan"}
                    </button>
                    <div className="row tight">
                      <button className="btn sm ghost icon" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}><Icon name="edit" size={15} /></button>
                      <button className="btn sm ghost icon danger" aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)}><Icon name="trash" size={15} /></button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

      {(runs.data?.length ?? 0) > 0 && (
        <section className="card">
          <div className="card-head"><div><h2>Scan history</h2><div className="card-sub">Last 25 runs</div></div></div>
          <div className="list">
            {runs.data!.slice(0, 10).map((r) => (
              <details key={r.id} className="list-item" style={{ display: "block" }}>
                <summary className="row" style={{ cursor: "pointer", listStyle: "none" }}>
                  <span className={`dot ${r.status === "succeeded" ? "good" : r.status === "partial" ? "warn" : "bad"}`} />
                  <b className="small">{r.company_name ?? `All companies (${r.companies_scanned})`}</b>
                  <span className="small faint">{r.jobs_found} new jobs{r.company_name?.startsWith("Search:") ? ` · ${r.companies_scanned} sources` : ""}</span>
                  <span className="tiny faint" style={{ marginLeft: "auto" }}>{timeAgo(r.created_at)}</span>
                </summary>
                <div className="pre mt-s" style={{ fontSize: 12 }}>{[r.details, r.error_message].filter(Boolean).join("\n\n") || "No details"}</div>
              </details>
            ))}
          </div>
        </section>
      )}

      {editing && <EditCompany company={editing} onClose={() => setEditing(null)} onSaved={(c) => setData((l) => l?.map((x) => (x.id === c.id ? { ...x, ...c, job_count: x.job_count, last_scanned_at: x.last_scanned_at } : x)) ?? null)} />}
      {deleting && <ConfirmModal title={`Remove ${deleting.name}?`} onClose={() => setDeleting(null)} onConfirm={confirmDelete} confirmLabel="Remove"
        message="The company leaves your watchlist. Jobs already discovered stay so your applications keep their history." />}
    </div>
  );
}

function EditCompany({ company, onClose, onSaved }: { company: Company; onClose: () => void; onSaved: (c: Company) => void }) {
  const toast = useToast();
  const [name, setName] = useState(company.name);
  const [url, setUrl] = useState(company.careers_url);
  const [busy, setBusy] = useState(false);
  const provider = detectProvider(url);
  return (
    <Modal title="Edit company" onClose={onClose}>
      <form className="stack" style={{ gap: 12 }} onSubmit={async (e) => {
        e.preventDefault(); setBusy(true);
        try { const { data } = await api.updateCompany(company.id, { name, careers_url: url }); onSaved(data); toast.success("Saved"); onClose(); }
        catch (err) { toast.error("Couldn't save", errMsg(err)); }
        setBusy(false);
      }}>
        <div className="field"><label className="label" htmlFor="en">Name</label><input id="en" required className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field">
          <label className="label" htmlFor="eu">Careers page URL</label>
          <input id="eu" className="input" value={url} onChange={(e) => setUrl(e.target.value)} />
          <span className="hint">{provider ? `✓ ${providerLabel[provider]} board` : "Not a supported job board"}</span>
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy && <Spinner />} Save</button>
        </div>
      </form>
    </Modal>
  );
}
