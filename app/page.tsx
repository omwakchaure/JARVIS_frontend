"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type AppStatus, type RankedJob, type Resume, type Stats } from "@/lib/api";
import { appStatusMeta, greeting, scoreTone, timeAgo } from "@/lib/format";
import { useAsync, useCountUp, useLocalStorage } from "@/lib/hooks";
import { Icon, type IconName } from "@/components/ui/Icon";
import { errMsg, useToast } from "@/components/ui/Toast";
import { Avatar, Bar, ScoreRing, Skeleton, Sparkline } from "@/components/ui/Visuals";

export default function Overview() {
  const toast = useToast();
  const [name] = useLocalStorage("jarvis.name", "");
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  const stats = useAsync(() => api.stats().then((r) => r.data));
  const resumes = useAsync(() => api.resumes().then((r) => r.data));
  const best: Resume | undefined = resumes.data?.filter((r) => r.is_active).sort((a, b) => b.score - a.score)[0];
  const matches = useAsync<RankedJob[]>(() => (best ? api.resumeMatches(best.id, 5).then((r) => r.data) : Promise.resolve([])), [best?.id]);
  const [scanning, setScanning] = useState(false);

  const s = stats.data;
  const dbDown = stats.error?.message.includes("database");

  async function scan() {
    setScanning(true);
    try {
      const { data } = await api.scanAll();
      toast.success(`${data.new_jobs} new job${data.new_jobs === 1 ? "" : "s"} found`, `${data.jobs_found} matches from ${data.results.length} compan${data.results.length === 1 ? "y" : "ies"} and ${data.searches.length} saved search${data.searches.length === 1 ? "" : "es"}`);
      void stats.reload(true); void matches.reload(true);
    } catch (e) { toast.error("Scan failed", errMsg(e)); }
    setScanning(false);
  }

  const steps: { done: boolean; label: string; href: string }[] = [
    { done: (s?.companies ?? 0) > 0, label: "Add a company to your watchlist", href: "/companies?new=1" },
    { done: (s?.resumes ?? 0) > 0, label: "Upload your resume for an instant ATS score", href: "/resumes?upload=1" },
    { done: (s?.jobs ?? 0) > 0, label: "Search jobs across LinkedIn, Naukri, remote boards…", href: "/search" },
    { done: (s?.applications ?? 0) > 0, label: "Track your first application", href: "/jobs" },
  ];
  const stepsDone = steps.filter((x) => x.done).length;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <section className="hero fade-in">
        <div className="row between" style={{ alignItems: "flex-end", gap: 20 }}>
          <div>
            <div className="eyebrow">{now ? now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) : "Personal job intelligence"}</div>
            <h1>{now ? greeting(now) : "Hello"}{name ? `, ${name}` : ""}. <span className="gradient-text">Let&apos;s land the next role.</span></h1>
            <p className="subtitle">
              {s ? <>You have <b>{s.jobs_new_7d}</b> new jobs this week, <b>{s.jobs_interested}</b> shortlisted and <b>{s.applications}</b> applications in flight.</> : "Your command center for resumes, job discovery and applications."}
            </p>
          </div>
          <div className="row">
            <Link href="/resumes?upload=1" className="btn"><Icon name="upload" size={16} /> Upload resume</Link>
            <button className="btn primary" onClick={scan} disabled={scanning || dbDown}>
              {scanning ? <span className="spinner" /> : <Icon name="radar" size={16} />} {scanning ? "Scanning…" : "Scan everything"}
            </button>
          </div>
        </div>
      </section>

      {dbDown && (
        <div className="alert warn">
          <Icon name="alert" />
          <div><b>Database not connected.</b> <span className="muted">Set <code>DATABASE_URL</code> in <code>backend/.env</code> and run <code>go run ./cmd/migrate up</code>. Meanwhile, the <Link href="/analyze" style={{ textDecoration: "underline" }}>quick analyzer</Link> works without a database.</span></div>
        </div>
      )}

      {s && stepsDone < steps.length && (
        <section className="card fade-in">
          <div className="card-head">
            <div><h2>Get set up</h2><div className="card-sub">{stepsDone} of {steps.length} done — about 3 minutes to a fully working JARVIS.</div></div>
            <div style={{ width: 160 }}><Bar value={stepsDone} max={steps.length} /></div>
          </div>
          <div className="checklist">
            {steps.map((st) => (
              <Link key={st.label} href={st.href} className={`check ${st.done ? "done" : ""}`}>
                <span className="check-box"><Icon name="check" size={13} /></span>
                <span className="check-text grow">{st.label}</span>
                {!st.done && <Icon name="arrowRight" size={16} className="faint" />}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-4 stagger">
        <StatCard icon="building" label="Companies watched" value={s?.companies} href="/companies" foot={s?.last_scan_at ? `Last scan ${timeAgo(s.last_scan_at)}` : "Not scanned yet"} />
        <StatCard icon="briefcase" label="Open jobs" value={s?.jobs} href="/jobs" foot={s ? <><span className="delta-up">+{s.jobs_new_7d}</span> this week</> : null} />
        <StatCard icon="kanban" label="Applications" value={s?.applications} href="/applications" foot={s ? `${(s.applications_by_status.interviewing ?? 0) + (s.applications_by_status.offer ?? 0)} interviewing or better` : null} />
        <Link href="/resumes" className="card hoverable stat">
          <div className="stat-label"><span className="stat-icon"><Icon name="trophy" size={16} /></span> Best resume score</div>
          <div className="row" style={{ gap: 14 }}>
            {s ? <ScoreRing score={s.best_resume_score} size={64} stroke={7} /> : <Skeleton h={64} w={64} style={{ borderRadius: "50%" }} />}
            <div className="stat-foot">{s?.resumes ?? 0} resume{s?.resumes === 1 ? "" : "s"} uploaded</div>
          </div>
        </Link>
      </section>

      <div className="split">
        <section className="card">
          <div className="card-head">
            <div><h2>Top matches for you</h2><div className="card-sub">{best ? <>Ranked against <b>{best.name}</b></> : "Upload a resume to rank jobs by fit"}</div></div>
            <Link href="/jobs" className="btn sm ghost">All jobs <Icon name="arrowRight" size={14} /></Link>
          </div>
          {matches.loading || resumes.loading ? <div className="list">{[0, 1, 2].map((i) => <Skeleton key={i} h={58} />)}</div> :
            !best ? <EmptyHint icon="file" text="Upload a resume and JARVIS will rank every discovered job by how well you fit." href="/resumes?upload=1" cta="Upload resume" /> :
            !matches.data?.length ? <EmptyHint icon="radar" text="No jobs yet. Run a search across free job APIs, or add companies to watch." href="/search" cta="Find jobs" /> : (
              <div className="list stagger">
                {matches.data.map((j) => (
                  <Link key={j.id} href={`/jobs?open=${j.id}`} className="list-item clickable">
                    <Avatar name={j.company_name} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="item-title truncate">{j.title}</div>
                      <div className="item-meta"><span>{j.company_name}</span>{j.location && <span>· {j.location}</span>}</div>
                    </div>
                    <span className={`badge ${scoreTone(j.score)}`}>{j.score}% match</span>
                  </Link>
                ))}
              </div>
            )}
        </section>

        <div className="stack">
          <section className="card">
            <div className="card-head"><div><h2>Discovery trend</h2><div className="card-sub">New jobs found · last 14 days</div></div></div>
            {s ? <Sparkline values={s.jobs_per_day.map((d) => d.count)} /> : <Skeleton h={64} />}
          </section>
          <section className="card">
            <div className="card-head"><h2>Pipeline</h2><Link href="/applications" className="btn sm ghost">Board <Icon name="arrowRight" size={14} /></Link></div>
            <Funnel stats={s} />
          </section>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, foot, href }: { icon: IconName; label: string; value?: number; foot?: React.ReactNode; href: string }) {
  const n = useCountUp(value ?? 0);
  return (
    <Link href={href} className="card hoverable stat">
      <div className="stat-label"><span className="stat-icon"><Icon name={icon} size={16} /></span>{label}</div>
      {value === undefined ? <Skeleton h={38} w={80} /> : <div className="stat-value">{n}</div>}
      <div className="stat-foot">{foot}</div>
    </Link>
  );
}

function Funnel({ stats }: { stats: Stats | null }) {
  if (!stats) return <div className="stack">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={14} />)}</div>;
  const order: AppStatus[] = ["saved", "applied", "interviewing", "offer"];
  const max = Math.max(1, ...order.map((k) => stats.applications_by_status[k] ?? 0));
  if (!stats.applications) return <p className="muted small">No applications yet. Track a job from the Discover page to start your pipeline.</p>;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {order.map((k) => (
        <div key={k} className="funnel-row">
          <span>{appStatusMeta[k].emoji} {appStatusMeta[k].label}</span>
          <Bar value={stats.applications_by_status[k] ?? 0} max={max} tone={k === "offer" ? "good" : undefined} />
          <span className="mono" style={{ textAlign: "right" }}>{stats.applications_by_status[k] ?? 0}</span>
        </div>
      ))}
    </div>
  );
}

function EmptyHint({ icon, text, href, cta }: { icon: IconName; text: string; href: string; cta: string }) {
  return (
    <div className="empty" style={{ padding: "24px 10px" }}>
      <div className="empty-icon"><Icon name={icon} size={24} /></div>
      <p>{text}</p>
      <Link href={href} className="btn primary sm">{cta}</Link>
    </div>
  );
}
