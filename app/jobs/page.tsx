"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api, type Job, type JobStatus, type Match, type RankedJob } from "@/lib/api";
import { jobSource, jobStatusMeta, scoreTone, supportedBoards, timeAgo } from "@/lib/format";
import { useAsync, useDebounced, useLocalStorage } from "@/lib/hooks";
import { Icon } from "@/components/ui/Icon";
import { ConfirmModal, Drawer, Modal } from "@/components/ui/Overlay";
import { PageHeader } from "@/components/ui/PageHeader";
import { errMsg, useToast } from "@/components/ui/Toast";
import { Avatar, EmptyState, SkeletonList, Spinner, useHotkey } from "@/components/ui/Visuals";
import { MatchPanel } from "@/components/resume/MatchPanel";

const PAGE = 40;
const statusTabs: { id: string; label: string }[] = [
  { id: "", label: "Active" }, { id: "discovered", label: "New" }, { id: "interested", label: "Shortlist" },
  { id: "applied", label: "Applied" }, { id: "ignored", label: "Ignored" }, { id: "all", label: "All" },
];

export default function JobsPage() {
  return <Suspense><Jobs /></Suspense>;
}

function Jobs() {
  const toast = useToast();
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [remote, setRemote] = useState(false);
  const [source, setSource] = useLocalStorage("jarvis.jobSource", "");
  const [rankBy, setRankBy] = useLocalStorage<number | "">("jarvis.rankBy", "");
  const [jobs, setJobs] = useState<(Job | RankedJob)[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const debouncedQ = useDebounced(q, 250);
  const resumes = useAsync(() => api.resumes().then((r) => r.data).catch(() => []));
  const feeds = useAsync(() => api.sources().then((r) => r.data.feeds).catch(() => []));

  useHotkey("/", () => search.current?.focus());
  useEffect(() => {
    if (rankBy === "" && resumes.data?.length) {
      const preferred = resumes.data.find((r) => r.is_active) ?? resumes.data[0];
      setRankBy(preferred.id);
    }
  }, [rankBy, resumes.data, setRankBy]);
  useEffect(() => {
    const open = params.get("open");
    if (open) setOpenId(Number(open));
    if (params.get("new")) setAdding(true);
    const q0 = params.get("q");
    if (q0) setQ(q0);
  }, [params]);

  async function load(offset = 0) {
    setLoading(true); setError("");
    try {
      if (rankBy) {
        const { data } = await api.resumeMatches(rankBy, 1000);
        const filtered = data.filter((j) =>
          (!debouncedQ || `${j.title} ${j.company_name} ${j.location}`.toLowerCase().includes(debouncedQ.toLowerCase())) &&
          (!remote || j.is_remote || j.location.toLowerCase().includes("remote")) &&
          (!source || (source === "boards" ? !j.source_name.startsWith("feed:") && j.source_name !== "manual" :
            source === "feeds" ? j.source_name.startsWith("feed:") : source === "manual" ? j.source_name === "manual" : j.source_name === `feed:${source}`)) &&
          (status === "all" || (status ? j.status === status : !["ignored", "archived"].includes(j.status))));
        setJobs(filtered); setTotal(filtered.length);
      } else {
        const res = await api.jobs({
          q: debouncedQ,
          status: status || undefined,
          remote: remote ? 1 : undefined,
          source: source || undefined,
          india: 1,
          limit: PAGE,
          offset,
        });
        setJobs((prev) => (offset ? [...prev, ...res.data] : res.data)); setTotal(res.total);
      }
    } catch (e) { setError(errMsg(e)); }
    setLoading(false);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(0); }, [debouncedQ, status, remote, rankBy, source]);

  function patchLocal(id: number, change: Partial<Job>) {
    setJobs((list) => list.map((j) => (j.id === id ? { ...j, ...change } : j)));
  }

  async function setJobStatus(j: Job, s: JobStatus) {
    const prev = j.status;
    patchLocal(j.id, { status: s });
    try { await api.updateJob(j.id, s); if (s === "ignored") toast.info("Hidden from active jobs", j.title); }
    catch (e) { patchLocal(j.id, { status: prev }); toast.error("Couldn't update", errMsg(e)); }
  }

  const closeDrawer = () => { setOpenId(null); if (params.get("open")) router.replace("/jobs"); };

  return (
    <div className="stack" style={{ gap: 18 }}>
      <PageHeader eyebrow="Workspace" title="Discover jobs"
        subtitle="Indian jobs from your searches and watched companies, ranked by how well they fit the selected resume. Senior roles, other countries and salaries under 4 LPA are hidden."
        actions={<div className="row"><Link className="btn" href="/search"><Icon name="radar" size={16} /> Find more jobs</Link><button className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Add job</button></div>} />

      <section className="card" style={{ padding: 14 }}>
        <div className="row" style={{ gap: 12 }}>
          <div className="input-wrap grow" style={{ minWidth: 220 }}>
            <Icon name="search" size={16} />
            <input ref={search} className="input" placeholder="Search title, company or location" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search jobs" />
            <kbd>/</kbd>
          </div>
          <select className="select" style={{ width: "auto", minWidth: 210 }} value={rankBy} onChange={(e) => setRankBy(e.target.value ? Number(e.target.value) : "")} aria-label="Filter by eligible resume">
            <option value="" disabled>Upload and select a resume first</option>
            {resumes.data?.map((r) => <option key={r.id} value={r.id}>🎯 Best fit: {r.name}</option>)}
          </select>
          <select className="select" style={{ width: "auto", minWidth: 170 }} value={source} onChange={(e) => setSource(e.target.value)} aria-label="Filter by source">
            <option value="">All sources</option>
            <option value="feeds">Job searches (all feeds)</option>
            {feeds.data?.filter((f) => f.enabled).map((f) => <option key={f.id} value={f.id}>· {f.label}</option>)}
            <option value="boards">Company job boards</option>
            <option value="manual">Added by you</option>
          </select>
          <label className="switch"><input type="checkbox" checked={remote} onChange={(e) => setRemote(e.target.checked)} /> Remote only</label>
        </div>
        <div className="segmented mt" role="group" aria-label="Status filter">
          {statusTabs.map((t) => <button key={t.id} aria-pressed={status === t.id} onClick={() => setStatus(t.id)}>{t.label}</button>)}
        </div>
      </section>

      <div className="row between small faint">
        <span>{loading && !jobs.length ? "Loading…" : `${total} job${total === 1 ? "" : "s"}${rankBy ? " ranked by fit" : ""}`}</span>
        <span>Press <kbd>/</kbd> to search · <kbd>Esc</kbd> closes details</span>
      </div>

      {error ? <div className="alert bad"><Icon name="alert" /><div>{error}</div></div> :
        loading && !jobs.length ? <SkeletonList rows={6} h={68} /> :
        !jobs.length ? (
          <div className="card"><EmptyState icon="briefcase" title={q || status || remote || source ? "No jobs match these filters" : "No jobs discovered yet"}
            action={q || status || remote || source ? <button className="btn" onClick={() => { setQ(""); setStatus(""); setRemote(false); setSource(""); }}>Clear filters</button> : <Link className="btn primary" href="/search">Find jobs</Link>}>
            {q || status || remote || source ? "Try a broader search." : `Search free job APIs (Remotive, Himalayas, LinkedIn via JSearch…) or watch companies on ${supportedBoards}.`}
          </EmptyState></div>
        ) : (
          <div className="list">
            {jobs.map((j) => (
              <div key={j.id} className={`list-item clickable ${openId === j.id ? "selected" : ""}`} onClick={() => setOpenId(j.id)}
                role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setOpenId(j.id); }}>
                <Avatar name={j.company_name} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="item-title truncate">{j.title}</div>
                  <div className="item-meta">
                    <span>{j.company_name}</span>
                    {j.location && <span className="truncate" style={{ maxWidth: 280 }}><Icon name="mapPin" size={12} /> {j.location}</span>}
                    {j.salary && <span className="salary">💰 {j.salary}</span>}
                    <span><Icon name="clock" size={12} /> {timeAgo(j.posted_at ?? j.created_at)}</span>
                    <span>via {jobSource(j)}</span>
                    {j.has_application && <span className="badge good">Tracked</span>}
                  </div>
                </div>
                {"score" in j && <span className={`badge ${scoreTone(j.score)}`} title="Resume fit">{j.score}%</span>}
                <span className={`badge ${jobStatusMeta[j.status].tone}`}>{jobStatusMeta[j.status].label}</span>
                <button className={`btn sm ghost icon`} aria-label={j.status === "interested" ? "Remove from shortlist" : "Shortlist"} title="Shortlist"
                  onClick={(e) => { e.stopPropagation(); void setJobStatus(j, j.status === "interested" ? "discovered" : "interested"); }}
                  style={{ color: j.status === "interested" ? "var(--warn)" : undefined }}>
                  <Icon name="star" size={16} fill={j.status === "interested" ? "currentColor" : "none"} />
                </button>
              </div>
            ))}
            {!rankBy && jobs.length < total && (
              <button className="btn" style={{ justifySelf: "center" }} onClick={() => load(jobs.length)} disabled={loading}>
                {loading ? <Spinner /> : null} Load more ({total - jobs.length} left)
              </button>
            )}
          </div>
        )}

      {openId !== null && (
        <JobDrawer id={openId} resumeId={rankBy || resumes.data?.find((r) => r.is_active)?.id} onClose={closeDrawer}
          onChange={(change) => patchLocal(openId, change)} onDeleted={() => { setJobs((l) => l.filter((j) => j.id !== openId)); setTotal((t) => t - 1); closeDrawer(); }} />
      )}
      {adding && <AddJobModal onClose={() => { setAdding(false); if (params.get("new")) router.replace("/jobs"); }} onCreated={(j) => { setJobs((l) => [j, ...l]); setTotal((t) => t + 1); setOpenId(j.id); }} />}
    </div>
  );
}

function JobDrawer({ id, resumeId, onClose, onChange, onDeleted }: {
  id: number; resumeId?: number; onClose: () => void; onChange: (c: Partial<Job>) => void; onDeleted: () => void;
}) {
  const toast = useToast();
  const { data: job, setData, loading } = useAsync(() => api.job(id).then((r) => r.data), [id]);
  const [match, setMatch] = useState<Match | null>(null);
  const [matching, setMatching] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [showFull, setShowFull] = useState(false);

  useEffect(() => {
    if (!resumeId) return;
    setMatching(true); setMatch(null);
    api.matchResume(resumeId, { job_id: id }).then((r) => setMatch(r.data.match)).catch(() => {}).finally(() => setMatching(false));
  }, [id, resumeId]);

  async function track(status: "saved" | "applied") {
    try {
      await api.createApplication({ job_id: id, resume_id: resumeId ?? null, status });
      const change: Partial<Job> = { has_application: true, status: status === "applied" ? "applied" : "interested" };
      setData((j) => (j ? { ...j, ...change } : j)); onChange(change);
      toast.success(status === "applied" ? "Marked as applied 🚀" : "Saved to your tracker", job?.title);
    } catch (e) { toast.error("Couldn't track", errMsg(e)); }
  }
  async function setStatus(s: JobStatus) {
    try { await api.updateJob(id, s); setData((j) => (j ? { ...j, status: s } : j)); onChange({ status: s }); }
    catch (e) { toast.error("Couldn't update", errMsg(e)); }
  }
  async function remove() {
    try { await api.deleteJob(id); toast.success("Job deleted"); onDeleted(); }
    catch (e) { toast.error("Delete failed", errMsg(e)); }
  }

  const desc = job?.description ?? "";
  return (
    <Drawer onClose={onClose} header={job ? (
      <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <Avatar name={job.company_name} size={44} />
        <div style={{ minWidth: 0 }}>
          <h2>{job.title}</h2>
          <div className="item-meta"><span>{job.company_name}</span>{job.location && <span>· {job.location}</span>}{job.employment_type && <span>· {job.employment_type}</span>}</div>
          {(job.salary || job.is_remote) && <div className="row tight mt-s">{job.salary && <span className="badge good">💰 {job.salary}</span>}{job.is_remote && <span className="badge info">🌍 Remote</span>}</div>}
        </div>
      </div>
    ) : <h2>Loading…</h2>}>
      {loading || !job ? <SkeletonList rows={4} /> : (
        <>
          <div className="row">
            {job.has_application ? <span className="badge good" style={{ height: 32 }}><Icon name="check" size={14} /> In your tracker</span> : (
              <>
                <button className="btn primary" onClick={() => track("applied")}><Icon name="zap" size={15} /> I applied</button>
                <button className="btn" onClick={() => track("saved")}><Icon name="plus" size={15} /> Save to tracker</button>
              </>
            )}
            {job.source_url && <a className="btn" href={job.source_url} target="_blank" rel="noreferrer"><Icon name="external" size={15} /> Open on {jobSource(job) === "Added by you" ? "site" : jobSource(job)}</a>}
          </div>
          <div className="row tight">
          {job.contact_email && <div className="alert good">Application contact: <a href={`mailto:${job.contact_email}`} className="link">{job.contact_email}</a>{job.contact_phone && ` · ${job.contact_phone}`}</div>}
            <span className="small faint">Status:</span>
            {(["discovered", "interested", "ignored"] as JobStatus[]).map((s) => (
              <button key={s} className={`btn sm ${job.status === s ? "" : "ghost"}`} aria-pressed={job.status === s} onClick={() => setStatus(s)}>{jobStatusMeta[s].label}</button>
            ))}
            <span className="tiny faint" style={{ marginLeft: "auto" }}>Posted {timeAgo(job.posted_at ?? job.created_at)} · via {jobSource(job)}</span>
          </div>

          <section className="card" style={{ background: "var(--surface-2)" }}>
            <div className="card-head"><h3>Your fit</h3></div>
            {!resumeId ? <p className="small muted">Upload a resume to see how well you match this role.</p> :
              matching ? <div className="row"><Spinner /> <span className="muted">Comparing with your resume…</span></div> :
              match ? <MatchPanel match={match} /> : <p className="small muted">Couldn&apos;t compute a match.</p>}
          </section>

          <section>
            <h3 className="mb">Description</h3>
            {desc ? (
              <>
                <div className="pre" style={{ maxHeight: showFull ? "none" : 360 }}>{desc}</div>
                {desc.length > 1500 && <button className="btn ghost sm mt-s" onClick={() => setShowFull((v) => !v)}>{showFull ? "Show less" : "Show full description"}</button>}
              </>
            ) : <p className="muted small">No description stored. Open the posting for details.</p>}
          </section>

          {job.source_name === "manual" && <button className="btn danger" style={{ justifySelf: "start" }} onClick={() => setConfirmDel(true)}><Icon name="trash" size={15} /> Delete job</button>}
          {confirmDel && <ConfirmModal title="Delete this job?" message="Any application tracking for it is removed too." onClose={() => setConfirmDel(false)} onConfirm={remove} />}
        </>
      )}
    </Drawer>
  );
}

function AddJobModal({ onClose, onCreated }: { onClose: () => void; onCreated: (j: Job) => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ title: "", company_name: "", location: "", source_url: "", description: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { const { data } = await api.createJob(form); toast.success("Job added", `${data.title} · ${data.company_name}`); onCreated(data); onClose(); }
    catch (err) { toast.error("Couldn't add job", errMsg(err)); }
    setBusy(false);
  }
  return (
    <Modal title="Add a job manually" onClose={onClose}>
      <form className="stack" style={{ gap: 12 }} onSubmit={submit}>
        <p className="small muted">Found a role on LinkedIn or a referral? Paste it here to match it against your resumes and track it.</p>
        <div className="grid grid-2" style={{ gap: 12 }}>
          <div className="field"><label className="label" htmlFor="jt">Title *</label><input id="jt" required className="input" value={form.title} onChange={set("title")} placeholder="Senior Frontend Engineer" /></div>
          <div className="field"><label className="label" htmlFor="jc">Company *</label><input id="jc" required className="input" value={form.company_name} onChange={set("company_name")} placeholder="Acme" /></div>
          <div className="field"><label className="label" htmlFor="jl">Location</label><input id="jl" className="input" value={form.location} onChange={set("location")} placeholder="Remote · EU" /></div>
          <div className="field"><label className="label" htmlFor="ju">Posting URL</label><input id="ju" type="url" className="input" value={form.source_url} onChange={set("source_url")} placeholder="https://…" /></div>
        </div>
        <div className="field"><label className="label" htmlFor="jd">Description</label><textarea id="jd" className="textarea" value={form.description} onChange={set("description")} placeholder="Paste the full job description for accurate matching" /></div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? <Spinner /> : <Icon name="plus" size={15} />} Add job</button>
        </div>
      </form>
    </Modal>
  );
}
