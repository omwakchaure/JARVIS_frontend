"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api, type Job } from "@/lib/api";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/PageHeader";
import { Avatar, EmptyState, Spinner } from "@/components/ui/Visuals";

const roleOptions = ["Software developer", "Full stack developer", "Frontend developer", "Backend developer"];

export default function JSearchPage() {
  const [query, setQuery] = useState(roleOptions[0]);
  const [location, setLocation] = useState("");
  const [datePosted, setDatePosted] = useState("all");
  const [numPages, setNumPages] = useState(20);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function search(event?: FormEvent) {
    event?.preventDefault();
    if (!query.trim()) { setError("Enter a job title or keywords to search."); return; }
    setLoading(true); setError("");
    try {
      const response = await api.search({
        keywords: query,
        location: location.trim(),
        sources: ["jsearch"],
        date_posted: datePosted,
        job_requirements: "no_experience,under_3_years_experience",
        num_pages: numPages,
      });
      setJobs(response.data.jobs);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "JSearch request failed.");
      setJobs([]);
    } finally { setLoading(false); }
  }

  return <div className="stack" style={{ gap: 20 }}>
    <PageHeader eyebrow="Workspace" title="Find jobs everywhere" subtitle="Search JSearch listings from Google for Jobs and public job boards." />
    <nav className="row" aria-label="Job search sources">
      <Link className="btn" href="/search"><Icon name="radar" size={15} /> Find jobs</Link>
      <Link className="btn primary" href="/search/jsearch"><Icon name="globe" size={15} /> JSearch jobs</Link>
    </nav>
    <section className="hero">
      <form className="search-grid" onSubmit={(event) => void search(event)}>
        <select className="input input-lg" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Role">
          {roleOptions.map((role) => <option key={role} value={role}>{role}</option>)}
        </select>
        <input className="input input-lg" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Optional city or region" aria-label="Optional city or region" maxLength={100} />
        <select className="input" value={datePosted} onChange={(event) => setDatePosted(event.target.value)} aria-label="Date posted">
          <option value="all">Any posting date</option><option value="today">Last 24 hours</option><option value="3days">Last 3 days</option><option value="week">Last week</option><option value="month">Last month</option>
        </select>
        <select className="input" value={numPages} onChange={(event) => setNumPages(Number(event.target.value))} aria-label="Result pages">
          <option value={1}>First page (up to 10)</option><option value={5}>Up to 50 jobs</option><option value={10}>Up to 100 jobs</option><option value={20}>All available (up to 200)</option>
        </select>
        <button className="btn primary btn-lg" disabled={loading}>{loading ? <Spinner /> : <Icon name="search" size={16} />} Search JSearch</button>
      </form>
      <p className="tiny faint mt-s">India · 0–3 years of experience, including no experience. “All available” requests up to 20 pages; JSearch charges one request credit per page.</p>
      {error && <p role="alert" className="small" style={{ color: "var(--bad)", marginTop: 12 }}>{error}</p>}
    </section>
    {jobs.length ? <section className="card stack">
      <div className="row between"><h2>JSearch results</h2><span className="small faint">{jobs.length} listings loaded</span></div>
      <div className="list">{jobs.map((job) => <article key={job.id} className="list-item">
        <Avatar name={job.company_name} />
        <div className="grow" style={{ minWidth: 0 }}>
          <a className="item-title" href={job.source_url || "#"} target="_blank" rel="noreferrer">{job.title || "Untitled role"}<Icon name="external" size={13} /></a>
          <div className="item-meta"><span>{job.company_name || "Company not listed"}</span>{job.location && <span><Icon name="mapPin" size={12} /> {job.location}</span>}{job.employment_type && <span>{job.employment_type}</span>}{job.via && <span>{job.via}</span>}</div>
          {job.description && <p className="small faint mt-s">{job.description.slice(0, 260)}{job.description.length > 260 ? "…" : ""}</p>}
        </div>
        {job.source_url && <a className="btn sm" href={job.source_url} target="_blank" rel="noreferrer">Apply <Icon name="external" size={13} /></a>}
      </article>)}</div>
    </section> : !loading && !error ? <div className="card"><EmptyState icon="search" title="Search JSearch jobs">Enter a job title and location to find current listings.</EmptyState></div> : null}
  </div>;
}
