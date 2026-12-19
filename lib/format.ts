import type { AppStatus, Job, JobStatus, ResumeType } from "./api";

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "never";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 45) return "just now";
  const units: [number, string][] = [[60, "minute"], [3600, "hour"], [86400, "day"], [604800, "week"], [2629800, "month"], [31557600, "year"]];
  for (let i = units.length - 1; i >= 0; i--) {
    const [secs, name] = units[i];
    if (diff >= secs) {
      const n = Math.floor(diff / secs);
      return `${n} ${name}${n > 1 ? "s" : ""} ago`;
    }
  }
  return "just now";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return "Burning the midnight oil";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export const resumeTypeLabel: Record<ResumeType, string> = {
  frontend: "Frontend", backend: "Backend", full_stack: "Full stack", general: "General", data: "Data / ML", devops: "DevOps", mobile: "Mobile",
};

export const appStatusMeta: Record<AppStatus, { label: string; tone: string; emoji: string }> = {
  saved: { label: "Saved", tone: "neutral", emoji: "🔖" },
  applied: { label: "Applied", tone: "info", emoji: "📨" },
  interviewing: { label: "Interviewing", tone: "warn", emoji: "🎙️" },
  offer: { label: "Offer", tone: "good", emoji: "🎉" },
  rejected: { label: "Rejected", tone: "bad", emoji: "🌧️" },
  withdrawn: { label: "Withdrawn", tone: "muted", emoji: "↩️" },
};

export const jobStatusMeta: Record<JobStatus, { label: string; tone: string }> = {
  discovered: { label: "New", tone: "info" },
  interested: { label: "Interested", tone: "warn" },
  applied: { label: "Applied", tone: "good" },
  ignored: { label: "Ignored", tone: "muted" },
  archived: { label: "Archived", tone: "muted" },
};

export const providerLabel: Record<string, string> = {
  greenhouse: "Greenhouse", lever: "Lever", "lever-eu": "Lever EU", ashby: "Ashby", smartrecruiters: "SmartRecruiters",
  workable: "Workable", recruitee: "Recruitee", breezy: "Breezy HR",
};

export const supportedBoards = "Greenhouse, Lever, Ashby, SmartRecruiters, Workable, Recruitee or Breezy";

/** "LinkedIn", "Remotive", "Greenhouse", "Added by you"… — where a job came from. */
export function jobSource(job: Pick<Job, "source_name" | "via">): string {
  if (job.via) return job.via;
  if (job.source_name === "manual") return "Added by you";
  const provider = job.source_name.split(":")[0];
  return providerLabel[provider] ?? provider;
}

export type ExternalSite = { id: string; label: string; url: string; color: string; note: string };

const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Deep links into job sites that have no free public API (LinkedIn, Naukri, …).
 * They open the site's own search in a new tab — no scraping, no login sharing.
 */
export function externalSearchLinks(keywords: string, location = "", remote = false): ExternalSite[] {
  const k = encodeURIComponent(keywords.trim());
  const l = encodeURIComponent(location.trim());
  const kl = encodeURIComponent(`${keywords} ${remote ? "remote " : ""}jobs ${location}`.trim());
  const naukriPath = `${slug(keywords) || "jobs"}-jobs${location ? `-in-${slug(location)}` : ""}`;
  return [
    { id: "linkedin", label: "LinkedIn", color: "#0a66c2", note: "Largest network",
      url: `https://www.linkedin.com/jobs/search/?keywords=${k}${l ? `&location=${l}` : ""}${remote ? "&f_WT=2" : ""}&sortBy=DD` },
    { id: "naukri", label: "Naukri", color: "#4a90e2", note: "India's #1 job site",
      url: `https://www.naukri.com/${naukriPath}?k=${k}${l ? `&l=${l}` : ""}${remote ? "&wfhType=2" : ""}` },
    { id: "indeed", label: "Indeed", color: "#2164f3", note: "Global aggregator",
      url: `https://www.indeed.com/jobs?q=${k}${l ? `&l=${l}` : ""}${remote ? "&remotejob=1" : ""}&sort=date` },
    { id: "google", label: "Google Jobs", color: "#34a853", note: "Indexes most boards",
      url: `https://www.google.com/search?q=${kl}&ibp=htl;jobs` },
    { id: "glassdoor", label: "Glassdoor", color: "#0caa41", note: "With company reviews",
      url: `https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${k}${l ? `&locKeyword=${l}` : ""}` },
    { id: "foundit", label: "Foundit", color: "#6e3ad6", note: "Formerly Monster India",
      url: `https://www.foundit.in/srp/results?query=${k}${l ? `&locations=${l}` : ""}` },
    { id: "wellfound", label: "Wellfound", color: "#111827", note: "Startups (AngelList)",
      url: `https://wellfound.com/jobs?keywords=${k}` },
  ];
}

export const categoryLabel: Record<string, string> = {
  languages: "Languages", frontend: "Frontend", backend: "Backend", databases: "Databases", cloud_devops: "Cloud & DevOps",
  data_ml: "Data & ML", mobile: "Mobile", testing: "Testing", tools: "Tools", soft_skills: "Soft skills",
};

export function scoreTone(score: number): "good" | "warn" | "bad" {
  if (score >= 70) return "good";
  if (score >= 45) return "warn";
  return "bad";
}

/** Mirrors the backend's job-board detection for instant feedback in forms. */
export function detectProvider(url: string): string {
  const u = url.toLowerCase();
  if (u.includes("greenhouse.io")) return "greenhouse";
  if (u.includes("lever.co")) return u.includes(".eu.") ? "lever-eu" : "lever";
  if (u.includes("ashbyhq.com")) return "ashby";
  if (u.includes("smartrecruiters.com")) return "smartrecruiters";
  if (u.includes("workable.com")) return "workable";
  if (u.includes(".recruitee.com")) return "recruitee";
  if (u.includes(".breezy.hr")) return "breezy";
  return "";
}
