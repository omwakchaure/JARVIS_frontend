"use client";

import type { Analysis } from "@/lib/api";
import { categoryLabel, resumeTypeLabel, scoreTone } from "@/lib/format";
import { useLocalStorage } from "@/lib/hooks";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Bar, ScoreRing } from "@/components/ui/Visuals";

const sectionNames: Record<string, string> = {
  summary: "Summary", experience: "Experience", education: "Education", skills: "Skills", projects: "Projects",
  certifications: "Certifications", achievements: "Achievements",
};

/** Full resume report. `storageKey` lets users tick off suggestions they've fixed. */
export function AnalysisView({ analysis: a, storageKey }: { analysis: Analysis; storageKey?: string }) {
  const [done, setDone] = useLocalStorage<string[]>(`jarvis.fixed.${storageKey ?? "quick"}`, []);
  const suggestions = a.suggestions ?? [];
  const fixedCount = suggestions.filter((s) => done.includes(s.message)).length;
  const toggle = (msg: string) => setDone((d) => (d.includes(msg) ? d.filter((x) => x !== msg) : [...d, msg]));
  const contactRows: { icon: IconName; label: string; value: string }[] = [
    { icon: "mail", label: "Email", value: a.contact.email },
    { icon: "phone", label: "Phone", value: a.contact.phone },
    { icon: "linkedin", label: "LinkedIn", value: a.contact.linkedin },
    { icon: "github", label: "GitHub", value: a.contact.github },
    { icon: "globe", label: "Website", value: a.contact.website },
  ];
  const categories = Object.keys(categoryLabel).filter((c) => a.skills[c]?.length);

  return (
    <div className="stack stagger">
      <section className="card hero">
        <div className="row" style={{ gap: 28, alignItems: "center" }}>
          <ScoreRing score={a.score} size={148} stroke={12} label="ATS score" />
          <div className="grow" style={{ minWidth: 240 }}>
            <div className="row tight">
              <span className={`badge ${scoreTone(a.score)}`}>{a.rating}</span>
              <span className="badge accent">Looks like: {resumeTypeLabel[a.suggested_type as keyof typeof resumeTypeLabel] ?? a.suggested_type}</span>
            </div>
            <h2 className="mt-s">{a.score >= 85 ? "This resume is in great shape." : a.score >= 70 ? "Strong resume — a few tweaks to perfect it." : a.score >= 55 ? "Solid base. Fix the highlighted items to stand out." : "Let's level this up — start with the high-priority fixes."}</h2>
            <div className="grid grid-4 mt" style={{ gap: 10 }}>
              <Mini label="Skills" value={a.skill_count} />
              <Mini label="Bullets" value={a.stats.bullet_count} />
              <Mini label="Words" value={a.stats.word_count} />
              <Mini label="Experience" value={a.stats.experience_years ? `${a.stats.experience_years}y` : "—"} />
            </div>
          </div>
        </div>
      </section>

      <div className="split">
        <div className="stack">
          <section className="card">
            <div className="card-head"><h2>Score breakdown</h2></div>
            <div className="stack" style={{ gap: 14 }}>
              {a.breakdown.map((p) => (
                <div key={p.key}>
                  <div className="row between small"><b>{p.label}</b><span className="mono">{p.score}/{p.max}</span></div>
                  <div className="mt-s"><Bar value={p.score} max={p.max} tone={scoreTone((p.score / p.max) * 100)} /></div>
                  <div className="tiny faint mt-s">{p.detail}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div><h2>Fix list</h2><div className="card-sub">Tick items off as you fix them — progress is saved on this device.</div></div>
              {suggestions.length > 0 && <span className={`badge ${fixedCount === suggestions.length ? "good" : "accent"}`}>{fixedCount}/{suggestions.length} done</span>}
            </div>
            {suggestions.length === 0 ? <p className="muted">Nothing to fix — nice work. 🎉</p> : (
              <div className="list">
                {suggestions.map((s) => {
                  const isDone = done.includes(s.message);
                  return (
                    <label key={s.message} className={`sugg ${isDone ? "done" : ""}`} style={{ cursor: "pointer" }}>
                      <span className={`sev ${s.severity}`} />
                      <input type="checkbox" checked={isDone} onChange={() => toggle(s.message)} style={{ marginTop: 3 }} />
                      <div className="grow">
                        <div className="row tight"><span className={`badge ${s.severity === "high" ? "bad" : s.severity === "medium" ? "warn" : "info"}`}>{s.severity}</span><span className="tiny faint">{s.area}</span></div>
                        <div className="sugg-msg mt-s">{s.message}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head"><h2>Detected skills</h2><span className="badge">{a.skill_count} total</span></div>
            {categories.length === 0 ? <p className="muted">No recognised technologies yet — add a Skills section.</p> : (
              <div className="stack" style={{ gap: 14 }}>
                {categories.map((c) => (
                  <div key={c}>
                    <div className="small faint mb" style={{ marginBottom: 6, fontWeight: 650 }}>{categoryLabel[c]}</div>
                    <div className="chips">{a.skills[c].map((s) => <span key={s} className="chip">{s}</span>)}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="stack">
          {(a.strengths?.length ?? 0) > 0 && (
            <section className="card">
              <div className="card-head"><h2>Strengths</h2></div>
              <div className="checklist">
                {a.strengths!.map((s) => (
                  <div key={s} className="check" style={{ padding: "6px 4px" }}>
                    <span className="check-box" style={{ background: "var(--good-bg)", borderColor: "transparent", color: "var(--good)" }}><Icon name="check" size={13} /></span>
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="card">
            <div className="card-head"><h2>Contact details</h2></div>
            <div className="checklist">
              {contactRows.map((r) => (
                <div key={r.label} className="row" style={{ padding: "6px 2px", flexWrap: "nowrap" }}>
                  <Icon name={r.icon} size={16} style={{ color: r.value ? "var(--good)" : "var(--text-3)", flex: "none" }} />
                  <span className="small" style={{ width: 70, flex: "none" }}>{r.label}</span>
                  <span className={`small truncate ${r.value ? "" : "faint"}`}>{r.value || "missing"}</span>
                </div>
              ))}
            </div>
          </section>
          <section className="card">
            <div className="card-head"><h2>Sections</h2></div>
            <div className="chips">
              {(a.sections_found ?? []).map((s) => <span key={s} className="chip good"><Icon name="check" size={12} />{sectionNames[s] ?? s}</span>)}
              {(a.sections_missing ?? []).map((s) => <span key={s} className="chip bad"><Icon name="x" size={12} />{sectionNames[s] ?? s}</span>)}
            </div>
          </section>
          <section className="card">
            <div className="card-head"><h2>Impact</h2></div>
            <div className="stack" style={{ gap: 12 }}>
              <Ratio label="Bullets with numbers" n={a.stats.quantified_bullets} of={a.stats.bullet_count} target={0.5} />
              <Ratio label="Bullets starting with action verbs" n={a.stats.action_bullets} of={a.stats.bullet_count} target={0.7} />
              <div className="small faint">≈ {a.stats.estimated_pages} pages · {a.stats.reading_minutes} min read for a recruiter</div>
              {(a.stats.weak_phrases?.length ?? 0) > 0 && (
                <div><div className="small mb" style={{ marginBottom: 6 }}>Weak phrases found</div>
                  <div className="chips">{a.stats.weak_phrases!.map((w) => <span key={w} className="chip warn">“{w}”</span>)}</div></div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number | string }) {
  return (
    <div style={{ padding: "10px 12px", borderRadius: 12, background: "var(--surface-2)", border: "1px solid var(--border)" }}>
      <div className="tiny faint">{label}</div>
      <div style={{ fontWeight: 750, fontSize: 18 }}>{value}</div>
    </div>
  );
}

function Ratio({ label, n, of, target }: { label: string; n: number; of: number; target: number }) {
  const pct = of ? n / of : 0;
  return (
    <div>
      <div className="row between small"><span>{label}</span><span className="mono">{n}/{of}</span></div>
      <div className="mt-s"><Bar value={pct * 100} tone={pct >= target ? "good" : pct >= target / 2 ? "warn" : "bad"} /></div>
    </div>
  );
}
