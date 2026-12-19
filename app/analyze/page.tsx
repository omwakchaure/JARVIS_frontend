"use client";

import { useState } from "react";
import { api, type Analysis, type Match } from "@/lib/api";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/PageHeader";
import { errMsg, useToast } from "@/components/ui/Toast";
import { AnalysisView } from "@/components/resume/AnalysisView";
import { Dropzone } from "@/components/resume/Dropzone";
import { MatchPanel } from "@/components/resume/MatchPanel";

export default function QuickAnalyze() {
  const toast = useToast();
  const [mode, setMode] = useState<"file" | "text">("file");
  const [text, setText] = useState("");
  const [jd, setJd] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ analysis: Analysis; match?: Match } | null>(null);

  async function run(f: File | null = file) {
    const form = new FormData();
    if (mode === "file") {
      if (!f) { toast.error("Choose a resume file first"); return; }
      form.append("file", f);
    } else {
      if (text.trim().length < 30) { toast.error("Paste a bit more of your resume"); return; }
      form.append("text", text);
    }
    if (jd.trim()) form.append("job_description", jd);
    setProgress(0);
    try {
      const { data } = await api.quickAnalyze(form, setProgress);
      setResult(data);
      setTimeout(() => document.getElementById("result")?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (e) { toast.error("Analysis failed", errMsg(e)); }
    setProgress(null);
  }

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader eyebrow="Resume lab" title={<>Quick analyzer <span className="badge good" style={{ verticalAlign: "middle" }}>no account · no database</span></>}
        subtitle="Check any resume in seconds. Nothing is saved. Optionally paste a job description to see your match and skill gaps." />

      <section className="card glass fade-in">
        <div className="segmented mb" role="group" aria-label="Input type">
          <button aria-pressed={mode === "file"} onClick={() => setMode("file")}>Upload file</button>
          <button aria-pressed={mode === "text"} onClick={() => setMode("text")}>Paste text</button>
        </div>
        <div className="grid grid-2">
          <div>
            {mode === "file" ? (
              <>
                <Dropzone compact onFile={(f) => { setFile(f); void run(f); }} progress={progress} disabled={progress !== null} />
                {file && <p className="small faint mt-s"><Icon name="file" size={13} /> {file.name}</p>}
              </>
            ) : (
              <textarea className="textarea" style={{ minHeight: 220 }} placeholder="Paste your resume text here…" value={text} onChange={(e) => setText(e.target.value)} />
            )}
          </div>
          <div className="field">
            <label className="label" htmlFor="jd">Target job description <span className="faint">(optional)</span></label>
            <textarea id="jd" className="textarea" style={{ minHeight: mode === "file" ? 150 : 220 }} placeholder="Paste a job posting to get a match score, matched skills and gaps…" value={jd} onChange={(e) => setJd(e.target.value)} />
          </div>
        </div>
        <div className="row mt" style={{ justifyContent: "flex-end" }}>
          <button className="btn primary" onClick={() => run()} disabled={progress !== null}>
            {progress !== null ? <span className="spinner" /> : <Icon name="sparkles" size={16} />} Analyze
          </button>
        </div>
      </section>

      {result && (
        <div id="result" className="stack" style={{ gap: 20 }}>
          {result.match && (
            <section className="card fade-in">
              <div className="card-head"><h2>Job match</h2></div>
              <MatchPanel match={result.match} />
            </section>
          )}
          <AnalysisView analysis={result.analysis} />
        </div>
      )}
    </div>
  );
}
