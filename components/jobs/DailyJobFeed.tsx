"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, type JSearchDaily } from "@/lib/api";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/PageHeader";
import { Avatar, EmptyState, Skeleton, Spinner } from "@/components/ui/Visuals";

type Provider = "himalayas" | "jsearch";

export function DailyJobFeed({ source }: { source: Provider }) {
  const [daily, setDaily] = useState<JSearchDaily | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const providerName = source === "jsearch" ? "JSearch" : "Himalayas";

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    setError("");
    try {
      const { data } = await api.jsearchDaily(source);
      setDaily(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not load ${providerName} matches.`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [providerName, source]);

  useEffect(() => {
    void refresh(true);
    const timer = window.setInterval(() => void refresh(true), 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return <div className="stack" style={{ gap: 20 }}>
    <PageHeader eyebrow="Daily job matches · 11:00 India time" title="Jobs matching your resumes"
      subtitle="Each morning JARVIS checks jobs from Himalayas and JSearch, matches them against every uploaded resume, and keeps matches above 60%."
      actions={<button className="btn" onClick={() => void refresh()} disabled={refreshing}>{refreshing ? <Spinner /> : <Icon name="refresh" size={15} />} Refresh list</button>} />
    <nav className="row" aria-label="Job providers">
      <Link className={`btn ${source === "himalayas" ? "primary" : ""}`} href="/search"><Icon name="globe" size={15} /> Himalayas</Link>
      <Link className={`btn ${source === "jsearch" ? "primary" : ""}`} href="/search/jsearch"><Icon name="radar" size={15} /> JSearch</Link>
    </nav>
    <section className="card row between">
      <div><h2>{providerName} daily feed</h2><p className="small faint mt-s">India · recent jobs · all uploaded resumes · over 60% fit</p><p className="tiny faint mt-s">Four role searches per day: software, full stack, frontend, and backend.</p></div>
      <span className="badge accent">{daily?.run_at ? `Last run ${new Date(daily.run_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "Waiting for today’s 11:00 scan"}</span>
    </section>
    {error && <div className="alert bad"><Icon name="alert" /><span>{error}</span></div>}
    {loading ? <div className="stack">{[0, 1, 2].map((item) => <Skeleton key={item} h={84} />)}</div> : daily?.jobs.length ? <section className="card stack">
      <div className="row between"><h2>Today’s {providerName} matches</h2><span className="small faint">{daily.jobs.length} matches</span></div>
      <div className="list">{daily.jobs.map((job) => <article key={job.id} className="list-item">
        <Avatar name={job.company_name} />
        <div className="grow" style={{ minWidth: 0 }}>
          <a className="item-title" href={job.source_url || "#"} target="_blank" rel="noreferrer">{job.title}<Icon name="external" size={13} /></a>
          <div className="item-meta"><span>{job.company_name}</span>{job.location && <span><Icon name="mapPin" size={12} /> {job.location}</span>}{job.employment_type && <span>{job.employment_type}</span>}{job.via && <span>{job.via}</span>}</div>
          <div className="row tight mt-s"><span className="badge good">{job.best_score}% fit</span><span className="tiny faint">Matches {job.matched_resumes.map((resume) => `${resume.name} (${resume.score}%)`).join(" · ")}</span></div>
          {job.description && <p className="small faint mt-s">{job.description.slice(0, 260)}{job.description.length > 260 ? "…" : ""}</p>}
        </div>
        {job.contact_email && <a className="btn sm" href={`mailto:${encodeURIComponent(job.contact_email)}?${new URLSearchParams({ subject: `Application: ${job.title} at ${job.company_name}`, body: `Hello ${job.company_name} team,\n\nI’m interested in the ${job.title} role. My resume profile ${job.matched_resumes[0]?.name ?? ""} matches this position. I’ll attach my resume before sending.\n\nRegards` })}`} title="Open a draft in your mail app for review"><Icon name="mail" size={13} /> Draft email</a>}
        {job.source_url && <a className="btn sm" href={job.source_url} target="_blank" rel="noreferrer">Apply <Icon name="external" size={13} /></a>}
      </article>)}</div>
    </section> : <div className="card"><EmptyState icon="target" title={daily?.run_at ? `No ${providerName} jobs above 60% today` : "No daily scan yet"}>{daily?.run_at ? "This provider returned no jobs above your match threshold today. The next scan runs tomorrow at 11:00 India time." : "The Go backend runs both providers at 11:00 India time. Keep it running and this tab will fill after the next scan."}</EmptyState></div>}
  </div>;
}
