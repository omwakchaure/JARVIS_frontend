export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080/api/v1";

export type Health = {
  status: string; database: "connected" | "unavailable" | "not_configured"; ai: "configured" | "not_configured";
  ai_model: string; max_upload_mb: number; job_connectors: string[]; job_feeds: string[]; resume_formats: string[]; analysis_engine: string;
};
export type Company = {
  id: number; name: string; careers_url: string; provider: string; job_count: number;
  last_scanned_at: string | null; created_at: string;
};
export type JobStatus = "discovered" | "interested" | "applied" | "ignored" | "archived";
export type Job = {
  id: number; company_id: number | null; title: string; company_name: string; location: string; employment_type: string;
  source_name: string; source_url: string; via: string; salary: string; contact_email: string; contact_phone: string; is_remote: boolean; status: JobStatus; posted_at: string | null; description?: string;
  has_application: boolean; created_at: string;
};
export type MatchSummary = { considered: number; hidden: Record<string, number>; years: number };
export type RankedJob = Job & { score: number; skill_match_score: number; verdict: string; reasons: string[]; concerns: string[]; matched_skills: string[]; missing_skills: string[] };
export type AppStatus = "saved" | "applied" | "interviewing" | "offer" | "rejected" | "withdrawn";
export type Application = {
  id: number; job_id: number; job_title: string; company_name: string; job_url: string; location: string;
  company_address: string; contact_email: string; contact_phone: string; job_description: string; email_sent_at: string | null; resume_id: number | null; resume_name: string | null; status: AppStatus; notes: string; applied_at: string | null;
  created_at: string; updated_at: string;
};
export type ScorePart = { key: string; label: string; score: number; max: number; detail: string };
export type Suggestion = { severity: "high" | "medium" | "low"; area: string; message: string };
export type Analysis = {
  score: number; rating: string; breakdown: ScorePart[]; suggested_type: string; skills: Record<string, string[]>;
  skill_count: number; sections_found: string[] | null; sections_missing: string[] | null;
  contact: { email: string; phone: string; linkedin: string; github: string; website: string };
  stats: {
    word_count: number; bullet_count: number; quantified_bullets: number; action_bullets: number;
    weak_phrases: string[] | null; estimated_pages: number; experience_years: number; reading_minutes: number;
  };
  strengths: string[] | null; suggestions: Suggestion[] | null; analyzed_at: string;
};
export type Match = {
  score: number; verdict: string; matched_skills: string[]; missing_skills: string[]; extra_skills: string[];
  missing_keywords: string[]; skill_score: number; keyword_score: number;
};
export type ResumeType = "frontend" | "backend" | "full_stack" | "general" | "data" | "devops" | "mobile";
export type Resume = {
  id: number; name: string; resume_type: ResumeType; original_filename: string; content_type: string; size_bytes: number;
  score: number; rating: string; skill_count: number; is_active: boolean; has_file: boolean;
  text_content?: string; analysis?: Analysis; ai_review?: string; created_at: string; updated_at: string;
};
export type Stats = {
  companies: number; jobs: number; jobs_new_7d: number; jobs_interested: number; applications: number; resumes: number;
  best_resume_score: number; applications_by_status: Partial<Record<AppStatus, number>>;
  jobs_per_day: { date: string; count: number }[]; last_scan_at: string | null;
};
export type ScanResult = { company_id: number; company_name: string; provider: string; jobs_found: number; new_jobs: number; error?: string };
export type ScanRun = {
  id: number; status: string; company_name: string | null; companies_scanned: number; jobs_found: number;
  error_message: string; details: string; started_at: string | null; finished_at: string | null; created_at: string;
};

export type FeedInfo = {
  id: string; label: string; site: string; coverage: string; needs_key: boolean; enabled: boolean;
  key_env?: string[]; signup_url?: string; free: string;
};
export type FeedResult = { source: string; label: string; found: number; new: number; duplicates: number; error?: string; needs_key?: boolean; ms: number };
export type SearchOutcome = { search_id?: number; label: string; results: FeedResult[]; jobs_found: number; new_jobs: number; run_id: number };
export type SearchQuery = {
  keywords: string; location?: string; remote_only?: boolean; sources?: string[];
  date_posted?: "all" | "today" | "3days" | "week" | "month";
  job_requirements?: string;
  num_pages?: number;
};
export type JSearchDailyMatch = Job & {
  best_score: number;
  matched_resumes: { resume_id: number; name: string; score: number }[];
};
export type JSearchDaily = { date: string; run_at: string | null; jobs: JSearchDailyMatch[] };
export type SavedSearch = {
  id: number; name: string; keywords: string; location: string; remote_only: boolean; sources: string[]; auto_run: boolean;
  last_run_at: string | null; last_found: number; last_new: number; created_at: string;
};
export type ScanAllResult = { run_id: number; results: ScanResult[]; searches: SearchOutcome[]; jobs_found: number; new_jobs: number };

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: init?.body instanceof FormData ? init.headers : { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Can't reach the JARVIS API — is the Go server running?", 0, "offline");
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(payload.error ?? `API error ${response.status}`, response.status, payload.code);
  return payload as T;
}

const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

/** Upload with progress (fetch has no upload progress events). */
function upload<T>(path: string, form: FormData, onProgress?: (pct: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}${path}`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100)); };
    xhr.onerror = () => reject(new ApiError("Can't reach the JARVIS API — is the Go server running?", 0, "offline"));
    xhr.onload = () => {
      let payload: { error?: string; code?: string } = {};
      try { payload = JSON.parse(xhr.responseText); } catch { /* empty */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(payload as T);
      else reject(new ApiError(payload.error ?? `Upload failed (${xhr.status})`, xhr.status, payload.code));
    };
    xhr.send(form);
  });
}

type Data<T> = { data: T };

export const api = {
  health: () => request<Health>("/health"),
  stats: () => request<Data<Stats>>("/stats"),

  companies: () => request<Data<Company[]>>("/companies"),
  createCompany: (body: { name: string; careers_url?: string }) => request<Data<Company>>("/companies", json("POST", body)),
  updateCompany: (id: number, body: { name: string; careers_url?: string }) => request<Data<Company>>(`/companies/${id}`, json("PATCH", body)),
  deleteCompany: (id: number) => request<void>(`/companies/${id}`, json("DELETE")),
  scanCompany: (id: number) => request<Data<ScanResult>>(`/companies/${id}/scan`, json("POST")),
  scanAll: () => request<Data<ScanAllResult>>("/scan", json("POST")),
  sources: () => request<Data<{ feeds: FeedInfo[]; boards: string[] }>>("/sources"),
  jsearchDaily: (source: "jsearch" | "himalayas") => request<Data<JSearchDaily>>(`/jsearch/daily?source=${source}`),
  search: (body: SearchQuery) => request<Data<{ outcome: SearchOutcome; jobs: Job[] }>>("/search", json("POST", body)),
  savedSearches: () => request<Data<SavedSearch[]>>("/searches"),
  createSavedSearch: (body: SearchQuery & { name?: string; auto_run?: boolean }) => request<Data<SavedSearch>>("/searches", json("POST", body)),
  updateSavedSearch: (id: number, body: Partial<Omit<SavedSearch, "id">>) => request<Data<SavedSearch>>(`/searches/${id}`, json("PATCH", body)),
  deleteSavedSearch: (id: number) => request<void>(`/searches/${id}`, json("DELETE")),
  runSavedSearch: (id: number) => request<Data<{ outcome: SearchOutcome; jobs: Job[] }>>(`/searches/${id}/run`, json("POST")),
  scanRuns: () => request<Data<ScanRun[]>>("/scan-runs"),

  jobs: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== "") qs.set(k, String(v)); });
    return request<Data<Job[]> & { total: number; limit: number; offset: number }>(`/jobs?${qs}`);
  },
  job: (id: number) => request<Data<Job>>(`/jobs/${id}`),
  createJob: (body: Partial<Job> & { title: string; company_name: string }) => request<Data<Job>>("/jobs", json("POST", body)),
  updateJob: (id: number, status: JobStatus) => request<Data<Job>>(`/jobs/${id}`, json("PATCH", { status })),
  deleteJob: (id: number) => request<void>(`/jobs/${id}`, json("DELETE")),

  applications: () => request<Data<Application[]>>("/applications"),
  createApplication: (body: { job_id: number; resume_id?: number | null; status?: AppStatus; notes?: string }) =>
    request<Data<Application>>("/applications", json("POST", body)),
  updateApplication: (id: number, body: { status?: AppStatus; notes?: string; resume_id?: number; clear_resume?: boolean }) =>
    request<Data<Application>>(`/applications/${id}`, json("PATCH", body)),
  deleteApplication: (id: number) => request<void>(`/applications/${id}`, json("DELETE")),

  resumes: () => request<Data<Resume[]>>("/resumes"),
  resume: (id: number) => request<Data<Resume>>(`/resumes/${id}`),
  uploadResume: (form: FormData, onProgress?: (pct: number) => void) => upload<Data<Resume>>("/resumes", form, onProgress),
  updateResume: (id: number, body: Partial<Pick<Resume, "name" | "resume_type" | "is_active" | "text_content">>) =>
    request<Data<Resume>>(`/resumes/${id}`, json("PATCH", body)),
  deleteResume: (id: number) => request<void>(`/resumes/${id}`, json("DELETE")),
  reanalyze: (id: number) => request<Data<Resume>>(`/resumes/${id}/reanalyze`, json("POST")),
  matchResume: (id: number, body: { job_id?: number; description?: string }) =>
    request<Data<{ match: Match; job: Job | null }>>(`/resumes/${id}/match`, json("POST", body)),
  resumeMatches: (id: number, limit = 100, strict = false) =>
    request<Data<RankedJob[]> & { summary: MatchSummary }>(`/resumes/${id}/matches?limit=${limit}${strict ? "&strict=1" : ""}`),
  findJobsForResume: (id: number) =>
    request<Data<{ queries: string[]; jobs_found: number; new_jobs: number; problems: Record<string, string> }>>(`/resumes/${id}/find-jobs`, json("POST", {})),
  aiReview: (id: number, body: { job_id?: number; description?: string } = {}) =>
    request<Data<{ review: string; model: string }>>(`/resumes/${id}/ai-review`, json("POST", body)),
  coverLetter: (id: number, body: { job_id?: number; description?: string }) =>
    request<Data<{ letter: string; model: string }>>(`/resumes/${id}/cover-letter`, json("POST", body)),
  resumeFileUrl: (id: number, download = false) => `${API_BASE}/resumes/${id}/file${download ? "?download=1" : ""}`,

  quickAnalyze: (form: FormData, onProgress?: (pct: number) => void) =>
    upload<Data<{ analysis: Analysis; text: string; match?: Match }>>("/analyze", form, onProgress),
};
