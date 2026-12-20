"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { api, type Job, type RankedJob, type SavedSearch, type SearchOutcome } from "@/lib/api";
import { externalSearchLinks, jobSource, scoreTone, timeAgo } from "@/lib/format";
import { useAsync, useCountUp, useLocalStorage } from "@/lib/hooks";
import { Icon } from "@/components/ui/Icon";
import { ConfirmModal } from "@/components/ui/Overlay";
import { PageHeader } from "@/components/ui/PageHeader";
import { errMsg, useToast } from "@/components/ui/Toast";
import { Avatar, EmptyState, Skeleton, Spinner, fireConfetti, useHotkey } from "@/components/ui/Visuals";

const roleIdeas = ["React developer", "Golang", "Full stack", "Node.js", "Python", "Data analyst", "DevOps", "Java Spring"];
const placeIdeas = ["India", "Bengaluru", "Pune", "Hyderabad", "Remote"];

type Form = { keywords: string; location: string; remote: boolean };

export default function SearchPage() {
  return <Suspense><JobSearch /></Suspense>;
}

function JobSearch() {
  const toast = useToast();
  const params = useSearchParams();
  const [form, setForm] = useLocalStorage<Form>("jarvis.lastSearch", { keywords: "", location: "India", remote: false });
  const sources = useAsync(() => api.sources().then((r) => r.data.feeds));
  const saved = useAsync(() => api.savedSearches().then((r) => r.data).catch(() => [] as SavedSearch[]));
  const resumes = useAsync(() => api.resumes().then((r) => r.data).catch(() => []));
  const [running, setRunning] = useState<string[] | null>(null); // feed IDs being searched
  const [outcome, setOutcome] = useState<SearchOutcome | null>(null);
  const [found, setFound] = useState<(Job | RankedJob)[]>([]); // everything the search returned, best fit first
  const [showAll, setShowAll] = useState(false);
  const [viaFilter, setViaFilter] = useState("");
  const [deleting, setDeleting] = useState<SavedSearch | null>(null);
  const kwRef = useRef<HTMLInputElement>(null);

  useHotkey("/", () => kwRef.current?.focus());
  useEffect(() => {
    const q = params.get("q");
    if (q) setForm((f) => ({ ...f, keywords: q }));
    kwRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const feeds = sources.data ?? [];
  const enabled = feeds.filter((f) => f.enabled);
  const selected = enabled.map((f) => f.id);
  const links = useMemo(() => externalSearchLinks(form.keywords || "software engineer", form.location, form.remote), [form]);

  async function run(fn: () => Promise<{ data: { outcome: SearchOutcome; jobs: Job[] } }>, feedIds: string[]) {
    setRunning(feedIds); setOutcome(null); setFound([]); setShowAll(false); setViaFilter("");
    try {
      const { data } = await fn();
      setOutcome(data.outcome);
      setRunning(null); // the sources are done; ranking follows
      const preferredResume = resumes.data?.find((r) => r.is_active) ?? resumes.data?.[0];
      if (preferredResume) {
        const { data: qualified } = await api.resumeMatches(preferredResume.id, 1000);
        const ranked = new Map<number, Job | RankedJob>(qualified.map((job) => [job.id, job]));
        setFound(data.jobs.map((job): Job | RankedJob => ranked.get(job.id) ?? job)
          .sort((a, b) => ("score" in b ? b.score : 0) - ("score" in a ? a.score : 0)));
      } else {
        setFound(data.jobs);
        setShowAll(true); // nothing to rank against
      }
      const o = data.outcome;
      if (o.new_jobs > 0) {
        toast.success(`${o.new_jobs} new job${o.new_jobs === 1 ? "" : "s"} found`, `${o.jobs_found} matches across ${o.results.filter((r) => !r.error).length} sources`);
        if (o.new_jobs >= 10) fireConfetti();
      } else if (o.jobs_found > 0) toast.info("No new jobs", `${o.jobs_found} matches — all already in your list`);
      else toast.info("Nothing matched", "Try broader keywords, drop the location, or enable more sources.");
      void saved.reload(true);
    } catch (e) { toast.error("Search failed", errMsg(e)); }
    setRunning(null);
  }

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!form.keywords.trim()) { kwRef.current?.focus(); toast.info("What role are you looking for?", "Type a few keywords, e.g. “react developer”."); return; }
    void run(() => api.search({ keywords: form.keywords, location: form.location.trim() || "India", remote_only: form.remote, sources: [] }), selected);
  }

  async function saveSearch() {
    if (!form.keywords.trim()) return;
    try {
      const { data } = await api.createSavedSearch({ keywords: form.keywords, location: form.location.trim() || "India", remote_only: form.remote, sources: [] });
      saved.setData((l) => [...(l ?? []), data]);
      toast.success("Search saved", "It runs with “Scan everything” and on the auto-scan timer.");
    } catch (e) { toast.error("Couldn't save", errMsg(e)); }
  }

  async function toggleAuto(s: SavedSearch) {
    saved.setData((l) => l?.map((x) => (x.id === s.id ? { ...x, auto_run: !s.auto_run } : x)) ?? null);
    try { await api.updateSavedSearch(s.id, { auto_run: !s.auto_run }); }
    catch (e) { saved.setData((l) => l?.map((x) => (x.id === s.id ? s : x)) ?? null); toast.error("Couldn't update", errMsg(e)); }
  }

  async function removeSaved() {
    if (!deleting) return;
    try { await api.deleteSavedSearch(deleting.id); saved.setData((l) => l?.filter((x) => x.id !== deleting.id) ?? null); toast.success("Saved search removed"); }
    catch (e) { toast.error("Delete failed", errMsg(e)); }
    setDeleting(null);
  }

  async function shortlist(j: Job) {
    const next = j.status === "interested" ? "discovered" : "interested";
    setFound((l) => l.map((x) => (x.id === j.id ? { ...x, status: next } : x)));
    try { await api.updateJob(j.id, next); }
    catch (e) { setFound((l) => l.map((x) => (x.id === j.id ? j : x))); toast.error("Couldn't update", errMsg(e)); }
  }

  const fits = useMemo(() => found.filter((j) => "score" in j), [found]);
  const jobs = showAll ? found : fits;
  const vias = useMemo(() => {
    const m = new Map<string, number>();
    jobs.forEach((j) => m.set(jobSource(j), (m.get(jobSource(j)) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [jobs]);
  const shown = viaFilter ? jobs.filter((j) => jobSource(j) === viaFilter) : jobs;
  const alreadySaved = saved.data?.some((s) => s.keywords.toLowerCase() === form.keywords.trim().toLowerCase() && s.location.toLowerCase() === form.location.trim().toLowerCase() && s.remote_only === form.remote);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader eyebrow="Workspace" title="Find jobs everywhere"
        subtitle="One search across free job APIs — remote boards, aggregators and (with a free key) LinkedIn, Naukri & Indeed listings via Google Jobs. Results land in Discover, de-duplicated and ready to rank against your resume." />

      <nav className="row" aria-label="Job search sources">
        <Link className="btn primary" href="/search"><Icon name="radar" size={15} /> Find jobs</Link>
        <Link className="btn" href="/search/jsearch"><Icon name="globe" size={15} /> JSearch jobs</Link>
      </nav>

      <section className="hero fade-in">
        <form onSubmit={submit} className="stack" style={{ gap: 14 }}>
          <div className="search-grid">
            <div className="input-wrap">
              <Icon name="search" size={16} />
              <input ref={kwRef} className="input input-lg" placeholder="Role, skill or tech — e.g. React developer" value={form.keywords}
                onChange={(e) => setForm({ ...form, keywords: e.target.value })} aria-label="Keywords" maxLength={120} />
              <kbd>/</kbd>
            </div>
            <div className="input-wrap">
              <Icon name="mapPin" size={16} />
              <input className="input input-lg" placeholder="India, Pune, Bengaluru…" value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })} aria-label="Location" maxLength={80} />
            </div>
            <button className="btn primary btn-lg" disabled={!!running || !sources.data || resumes.loading}>
              {running ? <Spinner /> : <Icon name="radar" size={17} />} {running ? "Searching…" : `Search ${selected.length} feeds`}
            </button>
          </div>
          <div className="row between">
            <div className="row tight">
              <span className="tiny faint">Try:</span>
              {roleIdeas.map((r) => <button key={r} type="button" className={`chip ${form.keywords === r ? "good" : ""}`} style={{ cursor: "pointer" }} onClick={() => setForm({ ...form, keywords: r })}>{r}</button>)}
            </div>
            <div className="row">
              <div className="row tight">
                {placeIdeas.map((p) => (
                  <button key={p} type="button" className={`chip ${form.location === p || (p === "Remote" && form.remote) ? "good" : ""}`} style={{ cursor: "pointer" }}
                    onClick={() => (p === "Remote" ? setForm({ ...form, remote: !form.remote }) : setForm({ ...form, location: form.location === p ? "" : p }))}>
                    {p === "Remote" ? "🌍 " : "📍 "}{p}
                  </button>
                ))}
              </div>
              <label className="switch"><input type="checkbox" checked={form.remote} onChange={(e) => setForm({ ...form, remote: e.target.checked })} /> Remote only</label>
            </div>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="row" style={{ alignItems: "flex-start" }}>
          <Icon name="building" size={18} />
          <div>
            <h2>Greenhouse company boards</h2>
            <p className="card-sub">Greenhouse has no universal keyword search. Add companies on the <Link href="/companies" className="link">Company watchlist</Link>, then scan their public boards to import current openings. This keyword search continues to use the available job feeds.</p>
          </div>
        </div>
      </section>

      {(running || outcome) && <ResultsSummary outcome={outcome} running={!!running} />}

      {outcome && (
        <section className="card fade-in">
          <div className="card-head">
            <div><h2>Results</h2><div className="card-sub">{outcome.label} · {showAll ? "everything found" : `${fits.length} of ${found.length} fit your resume`}</div></div>
            <div className="row tight">
              {resumes.data?.length ? <label className="switch"><input type="checkbox" checked={showAll} onChange={(e) => { setShowAll(e.target.checked); setViaFilter(""); }} /> Show all {found.length}</label> : null}
              {!outcome.search_id && !alreadySaved && <button className="btn sm" onClick={saveSearch}><Icon name="star" size={14} /> Save search</button>}
              <Link className="btn sm" href="/jobs"><Icon name="briefcase" size={14} /> Open in Discover</Link>
            </div>
          </div>
          {vias.length > 1 && (
            <div className="segmented mb" role="group" aria-label="Filter by source">
              <button aria-pressed={!viaFilter} onClick={() => setViaFilter("")}>All<span className="n">{jobs.length}</span></button>
              {vias.map(([v, n]) => <button key={v} aria-pressed={viaFilter === v} onClick={() => setViaFilter(v)}>{v}<span className="n">{n}</span></button>)}
            </div>
          )}
          {!shown.length ? <EmptyState icon="search" title="No matching jobs">{found.length ? `${found.length} Indian jobs came back, but none fit your skills and experience. Turn on “Show all” to see them.` : "Nothing in India for these words right now. Try one skill, such as “react”."}</EmptyState> : (
            <div className="list">
              {shown.map((j) => (
                <div key={j.id} className="list-item">
                  <Avatar name={j.company_name} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <Link href={`/jobs?open=${j.id}`} className="item-title truncate" style={{ display: "block" }}>{j.title}</Link>
                    <div className="item-meta">
                      <span>{j.company_name}</span>
                      {j.location && <span><Icon name="mapPin" size={12} /> {j.location}</span>}
                      {j.salary && <span className="salary">💰 {j.salary}</span>}
                      <span><Icon name="clock" size={12} /> {timeAgo(j.posted_at ?? j.created_at)}</span>
                    </div>
                  </div>
                  {"score" in j && <span className={`badge ${scoreTone(j.score)}`} title={j.verdict}>{j.score}%</span>}
                  <span className="badge accent" title="Source">{jobSource(j)}</span>
                  {j.source_url && <a className="btn sm ghost icon" href={j.source_url} target="_blank" rel="noreferrer" aria-label="Open original posting"><Icon name="external" size={15} /></a>}
                  <button className="btn sm ghost icon" aria-label={j.status === "interested" ? "Remove from shortlist" : "Shortlist"} onClick={() => shortlist(j)}
                    style={{ color: j.status === "interested" ? "var(--warn)" : undefined }}>
                    <Icon name="star" size={16} fill={j.status === "interested" ? "currentColor" : "none"} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="split">
        <section className="card">
          <div className="card-head">
            <div><h2>Saved searches</h2><div className="card-sub">Auto-run ones are included in “Scan everything” and the auto-scan timer.</div></div>
            {form.keywords.trim() && !alreadySaved && <button className="btn sm" onClick={saveSearch}><Icon name="plus" size={14} /> Save current</button>}
          </div>
          {saved.loading ? <Skeleton h={60} /> : !saved.data?.length ? (
            <EmptyState icon="star" title="No saved searches yet">Save a search to have JARVIS re-run it for you and surface only what&apos;s new.</EmptyState>
          ) : (
            <div className="list">
              {saved.data.map((s) => (
                <div key={s.id} className="list-item">
                  <div className="stat-icon"><Icon name="radar" size={16} /></div>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <button className="item-title truncate linklike" onClick={() => setForm({ keywords: s.keywords, location: s.location, remote: s.remote_only })} title="Load into the search box">{s.name}</button>
                    <div className="item-meta">
                      <span>{s.sources.length ? `${s.sources.length} sources` : "All sources"}</span>
                      <span>{s.last_run_at ? `ran ${timeAgo(s.last_run_at)} · ${s.last_found} found · ${s.last_new} new` : "never run"}</span>
                    </div>
                  </div>
                  <label className="switch" title="Include in Scan everything / auto-scan"><input type="checkbox" checked={s.auto_run} onChange={() => toggleAuto(s)} /> Auto</label>
                  <button className="btn sm" disabled={!!running} onClick={() => { setForm({ keywords: s.keywords, location: s.location, remote: s.remote_only }); void run(() => api.runSavedSearch(s.id), s.sources.length ? s.sources : enabled.map((f) => f.id)); }}>
                    <Icon name="refresh" size={14} /> Run
                  </button>
                  <button className="btn sm ghost icon danger" aria-label={`Delete ${s.name}`} onClick={() => setDeleting(s)}><Icon name="trash" size={15} /></button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head"><div><h2>Also search on</h2><div className="card-sub">Sites without a free public API open their own search in a new tab.</div></div></div>
          <div className="ext-grid">
            {links.map((l) => (
              <a key={l.id} href={l.url} target="_blank" rel="noreferrer" className="ext-link" style={{ ["--brand" as string]: l.color }}>
                <span className="ext-dot">{l.label[0]}</span>
                <span className="grow" style={{ minWidth: 0 }}><b className="small">{l.label}</b><span className="tiny faint" style={{ display: "block" }}>{l.note}</span></span>
                <Icon name="external" size={14} />
              </a>
            ))}
          </div>
          <p className="tiny faint mt">Found something there? Use <Link href="/jobs?new=1" className="link">Add job</Link> to paste it in — JARVIS will match it against your resume and track it.</p>
        </section>
      </div>

      {deleting && <ConfirmModal title={`Delete “${deleting.name}”?`} message="Jobs it already found stay in Discover." confirmLabel="Delete" onClose={() => setDeleting(null)} onConfirm={removeSaved} />}
    </div>
  );
}

function ResultsSummary({ outcome, running }: { outcome: SearchOutcome | null; running: boolean }) {
  const found = useCountUp(outcome?.jobs_found ?? 0);
  const fresh = useCountUp(outcome?.new_jobs ?? 0);
  const ok = outcome?.results.filter((r) => !r.error).length ?? 0;
  const dupes = outcome?.results.reduce((n, r) => n + r.duplicates, 0) ?? 0;
  return (
    <section className="grid grid-4 fade-in">
      {[
        { label: "Matches found", value: running ? "…" : found, icon: "search" as const },
        { label: "New to you", value: running ? "…" : fresh, icon: "sparkles" as const, good: true },
        { label: "Sources answered", value: running ? "…" : `${ok}/${outcome?.results.length ?? 0}`, icon: "radar" as const },
        { label: "Duplicates merged", value: running ? "…" : dupes, icon: "layers" as const },
      ].map((s) => (
        <div key={s.label} className="card stat">
          <div className="stat-label"><span className="stat-icon"><Icon name={s.icon} size={15} /></span>{s.label}</div>
          <div className="stat-value" style={s.good && !running && (outcome?.new_jobs ?? 0) > 0 ? { color: "var(--good)" } : undefined}>{running ? <Spinner /> : s.value}</div>
        </div>
      ))}
    </section>
  );
}
