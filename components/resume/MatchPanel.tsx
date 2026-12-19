import type { Match } from "@/lib/api";
import { scoreTone } from "@/lib/format";
import { Bar, ScoreRing } from "@/components/ui/Visuals";

export function MatchPanel({ match }: { match: Match }) {
  return (
    <div className="stack fade-in">
      <div className="row" style={{ gap: 22 }}>
        <ScoreRing score={match.score} size={112} label="match" />
        <div className="grow" style={{ minWidth: 200 }}>
          <span className={`badge ${scoreTone(match.score)}`}>{match.verdict}</span>
          <div className="stack mt" style={{ gap: 10 }}>
            <div><div className="row between small"><span>Required skills covered</span><span className="mono">{match.skill_score}%</span></div><div className="mt-s"><Bar value={match.skill_score} /></div></div>
            <div><div className="row between small"><span>Keyword overlap</span><span className="mono">{match.keyword_score}%</span></div><div className="mt-s"><Bar value={match.keyword_score} /></div></div>
          </div>
        </div>
      </div>
      <Group title="You have" tone="good" items={match.matched_skills} empty="No overlapping skills detected." />
      <Group title="Skill gaps to close or mention" tone="bad" items={match.missing_skills} empty="No skill gaps — great fit." />
      <Group title="Job keywords missing from your resume" tone="warn" items={match.missing_keywords} empty="Your resume covers the job's key terms." />
      {match.extra_skills.length > 0 && <Group title="Your other skills (not asked for)" items={match.extra_skills.slice(0, 16)} />}
    </div>
  );
}

function Group({ title, items, tone, empty }: { title: string; items: string[]; tone?: string; empty?: string }) {
  return (
    <div>
      <div className="small faint" style={{ fontWeight: 650, marginBottom: 6 }}>{title} {items.length > 0 && `· ${items.length}`}</div>
      {items.length ? <div className="chips">{items.map((s) => <span key={s} className={`chip ${tone ?? ""}`}>{s}</span>)}</div> : <p className="small muted">{empty}</p>}
    </div>
  );
}
