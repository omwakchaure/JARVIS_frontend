"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api, type Resume, type ResumeType } from "@/lib/api";
import { formatBytes, resumeTypeLabel, scoreTone, timeAgo } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { Icon } from "@/components/ui/Icon";
import { ConfirmModal } from "@/components/ui/Overlay";
import { PageHeader } from "@/components/ui/PageHeader";
import { errMsg, useToast } from "@/components/ui/Toast";
import { EmptyState, ScoreRing, Skeleton } from "@/components/ui/Visuals";
import { Dropzone } from "@/components/resume/Dropzone";

export default function ResumesPage() {
  return <Suspense><Resumes /></Suspense>;
}

function Resumes() {
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const { data, loading, error, reload, setData } = useAsync(() => api.resumes().then((r) => r.data));
  const [type, setType] = useState<ResumeType | "auto">("auto");
  const [name, setName] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Resume | null>(null);
  const [busy, setBusy] = useState(false);
  const uploadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (params.get("upload")) uploadRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [params]);

  async function upload(file: File) {
    const form = new FormData();
    form.append("file", file);
    if (name.trim()) form.append("name", name.trim());
    form.append("resume_type", type);
    setProgress(0);
    try {
      const { data: r } = await api.uploadResume(form, setProgress);
      toast.success(`Analysed “${r.name}” — score ${r.score}`, r.rating);
      router.push(`/resumes/${r.id}`);
    } catch (e) {
      toast.error("Upload failed", errMsg(e));
      setProgress(null);
    }
  }

  async function toggleActive(r: Resume) {
    setData((list) => list?.map((x) => (x.id === r.id ? { ...x, is_active: !x.is_active } : x)) ?? null);
    try { await api.updateResume(r.id, { is_active: !r.is_active }); }
    catch (e) { toast.error("Couldn't update", errMsg(e)); void reload(true); }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.deleteResume(deleting.id);
      toast.success("Resume deleted");
      setData((list) => list?.filter((x) => x.id !== deleting.id) ?? null);
      setDeleting(null);
    } catch (e) { toast.error("Delete failed", errMsg(e)); }
    setBusy(false);
  }

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader eyebrow="Resume lab" title="My resumes"
        subtitle="Keep a version per target role. Each upload gets an instant ATS-style score, skill map and a fix list — fully offline."
        actions={<Link href="/analyze" className="btn"><Icon name="sparkles" size={16} /> Quick analyze (no save)</Link>} />

      <section className="card glass fade-in" ref={uploadRef}>
        <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) 260px", gap: 18 }}>
          <Dropzone onFile={upload} progress={progress} disabled={progress !== null} />
          <div className="stack" style={{ alignContent: "start", gap: 12 }}>
            <div className="field">
              <label className="label" htmlFor="rname">Name (optional)</label>
              <input id="rname" className="input" placeholder="e.g. Backend — Go focus" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="rtype">Profile type</label>
              <select id="rtype" className="select" value={type} onChange={(e) => setType(e.target.value as ResumeType | "auto")}>
                <option value="auto">✨ Auto-detect from skills</option>
                {Object.entries(resumeTypeLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <p className="hint">Files stay on your machine in <code>backend/uploads/</code>.</p>
          </div>
        </div>
      </section>

      {error ? <div className="alert bad"><Icon name="alert" /><div>{error.message}</div></div> :
        loading ? <div className="grid grid-auto">{[0, 1, 2].map((i) => <Skeleton key={i} h={190} />)}</div> :
        !data?.length ? (
          <div className="card"><EmptyState icon="file" title="No resumes yet">Drop your first resume above — you&apos;ll get a score, a skill map and concrete fixes in a couple of seconds.</EmptyState></div>
        ) : (
          <div className="grid grid-auto stagger">
            {data.map((r) => (
              <article key={r.id} className="card hoverable" style={{ opacity: r.is_active ? 1 : 0.65 }}>
                <Link href={`/resumes/${r.id}`} className="row" style={{ gap: 16, flexWrap: "nowrap" }}>
                  <ScoreRing score={r.score} size={76} stroke={8} label="score" />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <h3 className="truncate">{r.name}</h3>
                    <div className="row tight mt-s">
                      <span className="badge accent">{resumeTypeLabel[r.resume_type]}</span>
                      <span className={`badge ${scoreTone(r.score)}`}>{r.rating || "—"}</span>
                    </div>
                    <div className="tiny faint mt-s">{r.skill_count} skills · {formatBytes(r.size_bytes)} · updated {timeAgo(r.updated_at)}</div>
                  </div>
                </Link>
                <hr className="divider" />
                <div className="row between">
                  <label className="switch" title="Inactive resumes are hidden from matching on the overview">
                    <input type="checkbox" checked={r.is_active} onChange={() => toggleActive(r)} /> Active
                  </label>
                  <div className="row tight">
                    {r.has_file && <a className="btn sm ghost icon" href={api.resumeFileUrl(r.id, true)} aria-label="Download original" title="Download original"><Icon name="download" size={15} /></a>}
                    <button className="btn sm ghost icon danger" onClick={() => setDeleting(r)} aria-label={`Delete ${r.name}`} title="Delete"><Icon name="trash" size={15} /></button>
                    <Link href={`/resumes/${r.id}`} className="btn sm">Open <Icon name="arrowRight" size={14} /></Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

      {deleting && (
        <ConfirmModal title="Delete resume?" busy={busy} onClose={() => setDeleting(null)} onConfirm={confirmDelete}
          message={<>“{deleting.name}” and its file will be removed. Applications that used it keep their history.</>} />
      )}
    </div>
  );
}
