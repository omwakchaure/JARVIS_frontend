"use client";

import Link from "next/link";
import { useState } from "react";
import { api, type Application, type AppStatus } from "@/lib/api";
import { appStatusMeta, timeAgo } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { Icon } from "@/components/ui/Icon";
import { ConfirmModal, Modal } from "@/components/ui/Overlay";
import { PageHeader } from "@/components/ui/PageHeader";
import { errMsg, useToast } from "@/components/ui/Toast";
import { Avatar, EmptyState, Skeleton, Spinner, fireConfetti } from "@/components/ui/Visuals";

const columns: AppStatus[] = ["saved", "applied", "interviewing", "offer", "rejected", "withdrawn"];

export default function ApplicationsPage() {
  const toast = useToast();
  const { data, setData, loading, error } = useAsync(() => api.applications().then((r) => r.data));
  const [dragId, setDragId] = useState<number | null>(null);
  const [over, setOver] = useState<AppStatus | null>(null);
  const [open, setOpen] = useState<Application | null>(null);

  async function move(app: Application, status: AppStatus) {
    if (app.status === status) return;
    const prev = app;
    setData((l) => l?.map((a) => (a.id === app.id ? { ...a, status, updated_at: new Date().toISOString() } : a)) ?? null);
    if (status === "offer") { fireConfetti(); toast.success("An offer! 🎉", `${app.job_title} at ${app.company_name} — congratulations!`); }
    try {
      const { data: updated } = await api.updateApplication(app.id, { status });
      setData((l) => l?.map((a) => (a.id === app.id ? updated : a)) ?? null);
    } catch (e) {
      setData((l) => l?.map((a) => (a.id === app.id ? prev : a)) ?? null);
      toast.error("Couldn't move card", errMsg(e));
    }
  }

  const apps = data ?? [];
  const sent = apps.filter((a) => a.status !== "saved").length;
  const responses = apps.filter((a) => ["interviewing", "offer"].includes(a.status)).length;
  const rate = sent ? Math.round((responses / sent) * 100) : 0;

  return (
    <div className="stack" style={{ gap: 18 }}>
      <PageHeader eyebrow="Workspace" title="Applications"
        subtitle="Drag cards between stages. Click a card for notes, the resume you used, and quick links."
        actions={<Link href="/jobs" className="btn primary"><Icon name="plus" size={16} /> Track a job</Link>} />

      {apps.length > 0 && (
        <section className="grid grid-4 stagger">
          <Kpi label="Tracked" value={apps.length} />
          <Kpi label="Sent" value={sent} />
          <Kpi label="Interviews & offers" value={responses} />
          <Kpi label="Response rate" value={`${rate}%`} hint={sent < 5 ? "Needs a few more applications" : rate >= 20 ? "Above typical 10–20%" : "Tailor resumes to lift this"} />
        </section>
      )}

      {error ? <div className="alert bad"><Icon name="alert" /><div>{error.message}</div></div> :
        loading ? <div className="board">{columns.slice(0, 4).map((c) => <Skeleton key={c} h={260} />)}</div> :
        !apps.length ? <div className="card"><EmptyState icon="kanban" title="No applications yet" action={<Link href="/jobs" className="btn primary">Discover jobs</Link>}>Open any job and hit “I applied” or “Save to tracker”. Your pipeline will appear here as a board.</EmptyState></div> : (
          <div className="board" style={{ gridAutoColumns: "minmax(250px, 1fr)" }}>
            {columns.map((col) => {
              const items = apps.filter((a) => a.status === col);
              const meta = appStatusMeta[col];
              return (
                <div key={col} className={`column ${over === col ? "over" : ""}`}
                  onDragOver={(e) => { e.preventDefault(); setOver(col); }} onDragLeave={() => setOver((o) => (o === col ? null : o))}
                  onDrop={(e) => { e.preventDefault(); setOver(null); const app = apps.find((a) => a.id === dragId); if (app) void move(app, col); setDragId(null); }}>
                  <div className="column-head"><span>{meta.emoji}</span>{meta.label}<span className="n">{items.length}</span></div>
                  <div className="column-list">
                    {items.map((a) => (
                      <div key={a.id} className={`kcard ${dragId === a.id ? "dragging" : ""}`} draggable
                        onDragStart={(e) => { setDragId(a.id); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setDragId(null); setOver(null); }}
                        onClick={() => setOpen(a)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setOpen(a); }}
                        aria-label={`${a.job_title} at ${a.company_name}, ${meta.label}`}>
                        <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start", gap: 10 }}>
                          <Avatar name={a.company_name} size={30} />
                          <div style={{ minWidth: 0 }}>
                            <div className="small" style={{ fontWeight: 650, lineHeight: 1.3 }}>{a.job_title}</div>
                            <div className="tiny faint">{a.company_name}</div>
                          </div>
                        </div>
                        <div className="row tight mt-s tiny faint">
                          <Icon name="clock" size={11} /> {a.applied_at ? `applied ${timeAgo(a.applied_at)}` : `saved ${timeAgo(a.created_at)}`}
                          {a.notes && <span title={a.notes}>· 📝</span>}
                        </div>
                        {a.resume_name && <div className="tiny mt-s"><span className="badge accent" style={{ height: 20 }}><Icon name="file" size={11} /> {a.resume_name}</span></div>}
                      </div>
                    ))}
                    {!items.length && <div className="tiny faint" style={{ textAlign: "center", padding: "18px 0", border: "1px dashed var(--border)", borderRadius: 10 }}>Drop here</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      {open && <AppModal app={open} onClose={() => setOpen(null)} onMove={(s) => { void move(open, s); setOpen({ ...open, status: s }); }}
        onSaved={(a) => setData((l) => l?.map((x) => (x.id === a.id ? a : x)) ?? null)}
        onDeleted={() => { setData((l) => l?.filter((x) => x.id !== open.id) ?? null); setOpen(null); }} />}
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return <div className="card stat"><div className="stat-label">{label}</div><div className="stat-value" style={{ fontSize: 26 }}>{value}</div>{hint && <div className="stat-foot">{hint}</div>}</div>;
}

function AppModal({ app, onClose, onMove, onSaved, onDeleted }: {
  app: Application; onClose: () => void; onMove: (s: AppStatus) => void; onSaved: (a: Application) => void; onDeleted: () => void;
}) {
  const toast = useToast();
  const resumes = useAsync(() => api.resumes().then((r) => r.data).catch(() => []));
  const [notes, setNotes] = useState(app.notes);
  const [resumeId, setResumeId] = useState<number | "">(app.resume_id ?? "");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const { data } = await api.updateApplication(app.id, resumeId ? { notes, resume_id: resumeId } : { notes, clear_resume: true });
      onSaved(data); toast.success("Saved"); onClose();
    } catch (e) { toast.error("Couldn't save", errMsg(e)); }
    setBusy(false);
  }
  async function remove() {
    try { await api.deleteApplication(app.id); toast.success("Removed from tracker"); onDeleted(); }
    catch (e) { toast.error("Delete failed", errMsg(e)); }
  }

  return (
    <Modal title={app.job_title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="row tight">
          <span className="muted">{app.company_name}{app.location && ` · ${app.location}`}</span>
          {app.company_address && <span className="tiny faint">Address: {app.company_address}</span>}
          {app.contact_email && <a className="btn sm ghost" href={`mailto:${app.contact_email}`}>{app.contact_email}</a>}
          {app.contact_phone && <a className="btn sm ghost" href={`tel:${app.contact_phone}`}>{app.contact_phone}</a>}
          {app.job_url && <a href={app.job_url} target="_blank" rel="noreferrer" className="btn sm ghost"><Icon name="external" size={13} /> Posting</a>}
          <Link href={`/jobs?open=${app.job_id}`} className="btn sm ghost">Job details</Link>
        </div>
        <div className="field">
        <div className="tiny faint">Application email: {app.email_sent_at ? `sent ${timeAgo(app.email_sent_at)}` : "not sent"} (email provider not connected)</div>
        {app.job_description && <details><summary className="label">Saved job description</summary><div className="pre mt-s">{app.job_description}</div></details>}
          <span className="label">Stage</span>
          <div className="segmented">{columns.map((c) => <button key={c} aria-pressed={app.status === c} onClick={() => onMove(c)}>{appStatusMeta[c].emoji} {appStatusMeta[c].label}</button>)}</div>
        </div>
        <div className="field">
          <label className="label" htmlFor="ar">Resume used</label>
          <select id="ar" className="select" value={resumeId} onChange={(e) => setResumeId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">— None —</option>
            {resumes.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="an">Notes</label>
          <textarea id="an" className="textarea" placeholder="Recruiter name, interview dates, salary range, follow-ups…" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <div className="tiny faint">Created {timeAgo(app.created_at)} · updated {timeAgo(app.updated_at)}{app.applied_at && ` · applied ${new Date(app.applied_at).toLocaleDateString()}`}</div>
        <div className="row between">
          <button className="btn danger sm" onClick={() => setConfirm(true)}><Icon name="trash" size={14} /> Remove</button>
          <div className="row"><button className="btn ghost" onClick={onClose}>Close</button><button className="btn primary" onClick={save} disabled={busy}>{busy && <Spinner />} Save</button></div>
        </div>
      </div>
      {confirm && <ConfirmModal title="Remove from tracker?" message="The job stays in Discover; only this tracking record is removed." confirmLabel="Remove" onClose={() => setConfirm(false)} onConfirm={remove} />}
    </Modal>
  );
}
