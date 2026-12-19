"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

const ACCEPT = ".pdf,.docx,.txt,.md";

export function Dropzone({ onFile, disabled, progress, compact }: {
  onFile: (file: File) => void; disabled?: boolean; progress?: number | null; compact?: boolean;
}) {
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const pick = (file?: File) => {
    if (!file) return;
    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!ACCEPT.split(",").includes(ext)) { setError("Use a PDF, DOCX, TXT or MD file."); return; }
    setError("");
    onFile(file);
  };

  const uploading = progress !== null && progress !== undefined;
  return (
    <div>
      <div
        className={`dropzone ${drag ? "drag" : ""}`}
        style={compact ? { padding: "22px 16px" } : undefined}
        role="button" tabIndex={0} aria-disabled={disabled}
        aria-label="Upload resume: drop a file or press Enter to browse"
        onClick={() => !disabled && input.current?.click()}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !disabled) { e.preventDefault(); input.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (!disabled) pick(e.dataTransfer.files[0]); }}
      >
        <div className="dropzone-icon">{uploading ? <span className="spinner" /> : <Icon name="upload" size={24} />}</div>
        {uploading ? (
          <>
            <b>{progress! < 100 ? `Uploading… ${progress}%` : "Reading & analysing your resume…"}</b>
            <div className="bar" style={{ width: 240 }}><span style={{ width: `${progress}%` }} /></div>
          </>
        ) : (
          <>
            <b>{drag ? "Drop it like it's hot 🔥" : "Drop your resume here, or click to browse"}</b>
            <span className="faint small">PDF, DOCX, TXT or Markdown · analysed instantly, offline</span>
          </>
        )}
      </div>
      {error && <p className="small mt-s" style={{ color: "var(--bad)" }}>{error}</p>}
      <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
