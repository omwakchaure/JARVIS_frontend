"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError, type Job, type Match, type RankedJob, type Resume, type ResumeType } from "@/lib/api";
import { formatBytes, hiddenReasonLabel, resumeTypeLabel, scoreTone, timeAgo } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { Icon } from "@/components/ui/Icon";
import { Markdown } from "@/components/ui/Markdown";
import { ConfirmModal } from "@/components/ui/Overlay";
import { errMsg, useToast } from "@/components/ui/Toast";
import { Avatar, CopyButton, EmptyState, Skeleton, SkeletonList, Spinner } from "@/components/ui/Visuals";
import { AnalysisView } from "@/components/resume/AnalysisView";
import { MatchPanel } from "@/components/resume/MatchPanel";
import { useApp } from "@/components/shell/AppContext";

type Tab = "analysis" | "matches" | "match" | "ai" | "text";
const tabs: { id: Tab; label: string }[] = [
  { id: "analysis", label: "Analysis" }, { id: "matches", label: "Best-fit jobs" }, { id: "match", label: "Match a job" },
  { id: "ai", label: "AI coach" }, { id: "text", label: "Edit text" },
];

export default function ResumeDetail() {
  const { id } = useParams<{ id: string }>();
  const rid = Number(id);
  const toast = useToast();
  const router = useRouter();
  const { data: r, setData, loading, error } = useAsync(() => api.resume(rid).then((x) => x.data), [rid]);
  const [tab, setTab] = useState<Tab>("analysis");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState<string>("");

  useEffect(() => { if (r) document.title = `${r.name} · JARVIS`; }, [r]);

  if (loading) return <div className="stack"><Skeleton h={60} /><Skeleton h={200} /><Skeleton h={300} /></div>;
  if (error || !r) return <EmptyState icon="file" title="Resume not found" action={<Link href="/resumes" className="btn">Back to resumes</Link>}>{error?.message}</EmptyState>;

  async function patch(body: Partial<Pick<Resume, "name" | "resume_type" | "is_active" | "text_content">>, okMsg?: string) {
    try {
      const prev = r!.score;
      const { data } = await api.updateResume(rid, body);
      setData(data);
      if (body.text_content !== undefined) {
        const diff = data.score - prev;
        toast.success(`Re-analysed: score ${prev} → ${data.score}`, diff > 0 ? `▲ ${diff} points — nice!` : diff < 0 ? `▼ ${-diff} points` : "No change in score");
      } else if (okMsg) toast.success(okMsg);
    } catch (e) { toast.error("Update failed", errMsg(e)); }
  }

  async function reanalyze() {
    setBusy("reanalyze");
    try { const { data } = await api.reanalyze(rid); setData(data); toast.success("Re-analysed", `Score ${data.score} · ${data.rating}`); }
    catch (e) { toast.error("Failed", errMsg(e)); }
    setBusy("");
  }

  async function remove() {
    setBusy("delete");
    try { await api.deleteResume(rid); toast.success("Resume deleted"); router.push("/resumes"); }
    catch (e) { toast.error("Delete failed", errMsg(e)); setBusy(""); }
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <Link href="/resumes" className="btn ghost sm" style={{ justifySelf: "start" }}><Icon name="arrowLeft" size={14} /> All resumes</Link>
      <header className="page-head fade-in" style={{ marginBottom: 0 }}>
        <div style={{ minWidth: 0 }}>
          <div className="eyebrow">Resume · {r.original_filename || "pasted text"}</div>
          {editingName ? (
            <form className="row" onSubmit={(e) => { e.preventDefault(); setEditingName(false); if (nameDraft.trim() && nameDraft !== r.name) void patch({ name: nameDraft.trim() }, "Renamed"); }}>
              <input className="input" autoFocus value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} onBlur={(e) => e.currentTarget.form?.requestSubmit()} style={{ fontSize: 22, fontWeight: 700, height: 46, maxWidth: 480 }} />
            </form>
          ) : (
            <h1 className="row" style={{ gap: 8 }}>{r.name}
              <button className="btn ghost sm icon" aria-label="Rename" onClick={() => { setNameDraft(r.name); setEditingName(true); }}><Icon name="edit" size={15} /></button>
            </h1>
          )}
          <div className="row tight mt-s">
            <select className="select" aria-label="Profile type" style={{ height: 30, width: "auto", fontSize: 13 }} value={r.resume_type} onChange={(e) => patch({ resume_type: e.target.value as ResumeType }, "Profile type updated")}>
              {Object.entries(resumeTypeLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <span className={`badge ${scoreTone(r.score)}`}>{r.score} · {r.rating}</span>
            <span className="tiny faint">{formatBytes(r.size_bytes)} · updated {timeAgo(r.updated_at)}</span>
          </div>
        </div>
        <div className="row">
          {r.has_file && <a className="btn" href={api.resumeFileUrl(rid)} target="_blank" rel="noreferrer"><Icon name="eye" size={15} /> View original</a>}
          <button className="btn" onClick={reanalyze} disabled={!!busy}>{busy === "reanalyze" ? <Spinner /> : <Icon name="refresh" size={15} />} Re-analyse</button>
          <button className="btn danger icon" aria-label="Delete resume" onClick={() => setDeleting(true)}><Icon name="trash" size={15} /></button>
        </div>
      </header>

      <div className="tabs" role="tablist">
        {tabs.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>

      {tab === "analysis" && (r.analysis ? <AnalysisView analysis={r.analysis} storageKey={`resume-${rid}`} /> : <p className="muted">No analysis yet — click Re-analyse.</p>)}
      {tab === "matches" && <BestFit resumeId={rid} />}
      {tab === "match" && <MatchJob resumeId={rid} />}
      {tab === "ai" && <AICoach resume={r} onSaved={(review) => setData({ ...r, ai_review: review })} />}
      {tab === "text" && <TextEditor initial={r.text_content ?? ""} onSave={(t) => patch({ text_content: t })} />}

      {deleting && <ConfirmModal title="Delete this resume?" busy={busy === "delete"} onClose={() => setDeleting(false)} onConfirm={remove} message="The file and its analysis will be permanently removed." />}
    </div>
  );
}

function BestFit({ resumeId }: { resumeId: number }) {
  const toast = useToast();
  const [strict, setStrict] = useState(false);
  const [finding, setFinding] = useState(false);
  const { data: res, loading, error, setData, reload } = useAsync(() => api.resumeMatches(resumeId, 50, strict), [resumeId, strict]);
  const list = res?.data ?? [];
  const hidden = Object.entries(res?.summary.hidden ?? {}).sort((a, b) => b[1] - a[1]);

  async function track(j: RankedJob) {
    try {
      await api.createApplication({ job_id: j.id, resume_id: resumeId, status: "saved" });
      setData((r) => (r ? { ...r, data: r.data.map((x) => (x.id === j.id ? { ...x, has_application: true } : x)) } : r));
      toast.success("Added to your tracker", `${j.title} · ${j.company_name}`);
    } catch (e) { toast.error("Couldn't track", errMsg(e)); }
  }
  async function findJobs() {
    setFinding(true);
    try {
      const { data } = await api.findJobsForResume(resumeId);
      const failed = Object.keys(data.problems);
      toast.success(`${data.new_jobs} new Indian jobs checked`, `Searched: ${data.queries.join(", ")}${failed.length ? `. No answer from ${failed.join(", ")}` : ""}`);
      await reload(true);
    } catch (e) { toast.error("Search failed", errMsg(e)); }
    setFinding(false);
  }

  const findButton = (
    <button className="btn primary" onClick={findJobs} disabled={finding}>
      {finding ? <Spinner /> : <Icon name="radar" size={15} />} {finding ? "Searching, about a minute…" : "Find jobs for this resume"}
    </button>
  );
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="row between">
        <div className="small muted">
          {res ? <><b>{list.length}</b> Indian job{list.length === 1 ? "" : "s"} that fit, from {res.summary.considered} checked</> : "Indian jobs that fit your skills and experience"}
          {hidden.length > 0 && <div className="tiny faint">Hidden: {hidden.map(([k, n]) => `${n} ${hiddenReasonLabel[k] ?? k}`).join(" · ")}</div>}
        </div>
        <div className="row">
          <label className="switch" title="Only jobs that state a 4+ LPA salary, 1 year or less of experience and a contact email. Few public listings do.">
            <input type="checkbox" checked={strict} onChange={(e) => setStrict(e.target.checked)} /> Confirmed details only
          </label>
          {findButton}
        </div>
      </div>
      {loading ? <SkeletonList rows={5} /> :
        error ? <div className="alert bad"><Icon name="alert" />{error.message}</div> :
        !list.length ? (
          <div className="card"><EmptyState icon="radar" title={strict ? "No job confirms every detail" : "No good fits yet"}>
            {strict ? "Most listings leave out the salary or email. Turn off “Confirmed details only” to see jobs where those are unknown."
              : "Press “Find jobs for this resume” and JARVIS will search India for your role and strongest skills."}
          </EmptyState></div>
        ) : (
          <div className="list stagger">
            {list.map((j, i) => (
              <div key={j.id} className="list-item" style={{ alignItems: "flex-start" }}>
                <div className="mono faint" style={{ width: 22, paddingTop: 10 }}>{i + 1}</div>
                <Avatar name={j.company_name} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <Link href={`/jobs?open=${j.id}`} className="item-title">{j.title}</Link>
                  <div className="item-meta">
                    <span>{j.company_name}</span>
                    {j.location && <span><Icon name="mapPin" size={12} /> {j.location}</span>}
                    {j.salary && <span className="salary">{j.salary}</span>}
                    <span><Icon name="clock" size={12} /> {timeAgo(j.posted_at ?? j.created_at)}</span>
                  </div>
                  <div className="chips mt-s">
                    {j.matched_skills.map((s) => <span key={s} className="chip good">{s}</span>)}
                    {j.missing_skills.slice(0, 4).map((s) => <span key={s} className="chip bad" title="Not on your resume">{s}</span>)}
                  </div>
                  <div className="tiny faint mt-s">
                    {j.reasons.length > 0 && <span>✓ {j.reasons.join(" · ")}</span>}
                    {j.concerns.length > 0 && <span style={{ color: "var(--warn)" }}>{j.reasons.length > 0 ? " · " : ""}Check: {j.concerns.join(" · ")}</span>}
                  </div>
                </div>
                <div className="stack" style={{ gap: 8, justifyItems: "end" }}>
                  <span className={`badge ${scoreTone(j.score)}`} title={j.verdict}>{j.score}% · {j.verdict}</span>
                  {j.has_application ? <span className="badge good"><Icon name="check" size={12} /> Tracked</span> : <button className="btn sm" onClick={() => track(j)}><Icon name="plus" size={14} /> Track</button>}
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}

function JobPicker({ value, onChange }: { value: number | ""; onChange: (id: number | "") => void }) {
  const { data } = useAsync(() => api.jobs({ limit: 200, status: "all" }).then((r) => r.data).catch(() => [] as Job[]));
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : "")}>
      <option value="">— Paste a description instead —</option>
      {data?.map((j) => <option key={j.id} value={j.id}>{j.title} · {j.company_name}</option>)}
    </select>
  );
}

function MatchJob({ resumeId }: { resumeId: number }) {
  const toast = useToast();
  const [jobId, setJobId] = useState<number | "">("");
  const [desc, setDesc] = useState("");
  const [match, setMatch] = useState<Match | null>(null);
  const [busy, setBusy] = useState(false);
  async function run() {
    if (!jobId && desc.trim().length < 40) { toast.error("Pick a job or paste a longer description"); return; }
    setBusy(true);
    try { setMatch((await api.matchResume(resumeId, jobId ? { job_id: jobId } : { description: desc })).data.match); }
    catch (e) { toast.error("Match failed", errMsg(e)); }
    setBusy(false);
  }
  return (
    <div className="split">
      <section className="card">
        <div className="card-head"><div><h2>Compare with a job</h2><div className="card-sub">Pick a discovered job or paste any posting (LinkedIn, Indeed…)</div></div></div>
        <div className="stack" style={{ gap: 12 }}>
          <JobPicker value={jobId} onChange={setJobId} />
          {!jobId && <textarea className="textarea" style={{ minHeight: 220 }} placeholder="Paste the job description…" value={desc} onChange={(e) => setDesc(e.target.value)} />}
          <button className="btn primary" onClick={run} disabled={busy} style={{ justifySelf: "start" }}>{busy ? <Spinner /> : <Icon name="target" size={16} />} Calculate match</button>
        </div>
      </section>
      <section className="card">
        {match ? <MatchPanel match={match} /> : <EmptyState icon="target" title="Your match appears here">See matched skills, gaps to close and keywords to add before you apply.</EmptyState>}
      </section>
    </div>
  );
}

function AICoach({ resume, onSaved }: { resume: Resume; onSaved: (review: string) => void }) {
  const { health } = useApp();
  const toast = useToast();
  const [review, setReview] = useState(resume.ai_review ?? "");
  const [jobId, setJobId] = useState<number | "">("");
  const [letter, setLetter] = useState("");
  const [busy, setBusy] = useState("");
  const enabled = health?.ai === "configured";

  async function runReview() {
    setBusy("review");
    try { const { data } = await api.aiReview(resume.id, jobId ? { job_id: jobId } : {}); setReview(data.review); if (!jobId) onSaved(data.review); }
    catch (e) { toast.error("AI review failed", errMsg(e)); }
    setBusy("");
  }
  async function runLetter() {
    if (!jobId) { toast.error("Pick a job for the cover letter"); return; }
    setBusy("letter");
    try { setLetter((await api.coverLetter(resume.id, { job_id: jobId })).data.letter); }
    catch (e) { toast.error("Cover letter failed", e instanceof ApiError && e.code === "ai_not_configured" ? "Configure AI in backend/.env" : errMsg(e)); }
    setBusy("");
  }

  if (!enabled) {
    return (
      <section className="card hero">
        <div className="row" style={{ alignItems: "flex-start", gap: 18 }}>
          <div className="dropzone-icon"><Icon name="wand" size={24} /></div>
          <div className="grow">
            <h2>Unlock the AI coach — free</h2>
            <p className="muted mt-s">Get a recruiter-style review, rewritten bullets with metrics, and tailored cover letters. JARVIS works with any OpenAI-compatible API, including free tiers from Groq and Google Gemini, or a fully local Ollama model.</p>
            <Link href="/settings#ai" className="btn primary mt">Set up in 1 minute <Icon name="arrowRight" size={14} /></Link>
          </div>
        </div>
      </section>
    );
  }
  return (
    <div className="stack">
      <section className="card">
        <div className="row between">
          <div className="grow" style={{ minWidth: 260 }}>
            <label className="label">Tailor to a job (optional)</label>
            <div className="mt-s"><JobPicker value={jobId} onChange={setJobId} /></div>
          </div>
          <div className="row" style={{ alignSelf: "flex-end" }}>
            <button className="btn primary" onClick={runReview} disabled={!!busy}>{busy === "review" ? <Spinner /> : <Icon name="wand" size={16} />} {review ? "Regenerate review" : "Get AI review"}</button>
            <button className="btn" onClick={runLetter} disabled={!!busy || !jobId}>{busy === "letter" ? <Spinner /> : <Icon name="mail" size={16} />} Cover letter</button>
          </div>
        </div>
        <p className="tiny faint mt-s">Model: {health?.ai_model}. Your resume text is sent to the configured provider.</p>
      </section>
      {busy && <section className="card"><div className="stack"><Skeleton h={18} w="40%" /><Skeleton h={14} /><Skeleton h={14} w="90%" /><Skeleton h={14} w="70%" /></div></section>}
      {letter && !busy && (
        <section className="card fade-in">
          <div className="card-head"><h2>Cover letter</h2><CopyButton text={letter} /></div>
          <div className="pre">{letter}</div>
        </section>
      )}
      {review && !busy && (
        <section className="card fade-in">
          <div className="card-head"><h2>AI review</h2><CopyButton text={review} /></div>
          <Markdown text={review} />
        </section>
      )}
    </div>
  );
}

function TextEditor({ initial, onSave }: { initial: string; onSave: (t: string) => Promise<void> }) {
  const [text, setText] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = text !== initial;
  useEffect(() => setText(initial), [initial]);
  return (
    <section className="card">
      <div className="card-head">
        <div><h2>Extracted text</h2><div className="card-sub">Fix extraction glitches or try rewrites — saving re-runs the analysis so you can see the score move.</div></div>
        <div className="row">
          {dirty && <button className="btn ghost" onClick={() => setText(initial)}>Reset</button>}
          <button className="btn primary" disabled={!dirty || saving} onClick={async () => { setSaving(true); await onSave(text); setSaving(false); }}>
            {saving ? <Spinner /> : <Icon name="check" size={16} />} Save & re-score
          </button>
        </div>
      </div>
      <textarea className="textarea mono" style={{ minHeight: 480, fontSize: 13 }} value={text} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); if (dirty) void onSave(text); } }} />
      <p className="tiny faint mt-s">{text.split(/\s+/).filter(Boolean).length} words · <kbd>Ctrl</kbd> <kbd>S</kbd> to save</p>
    </section>
  );
}
