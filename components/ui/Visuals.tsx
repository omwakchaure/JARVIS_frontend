"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useCountUp } from "@/lib/hooks";
import { scoreTone } from "@/lib/format";
import { Icon, type IconName } from "./Icon";

const toneColor = { good: "var(--good)", warn: "var(--warn)", bad: "var(--bad)" };

export function ScoreRing({ score, size = 120, stroke = 10, label = "score", max = 100 }: {
  score: number; size?: number; stroke?: number; label?: string; max?: number;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown(score), 60); return () => clearTimeout(t); }, [score]);
  const num = useCountUp(score);
  const pct = Math.max(0, Math.min(1, shown / max));
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${label} ${score} of ${max}`}>
      <svg width={size} height={size}>
        <defs>
          <linearGradient id={`rg-${size}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={toneColor[scoreTone((score / max) * 100)]} />
            <stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>
        </defs>
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
        <circle className="ring-value" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke}
          stroke={`url(#rg-${size})`} strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <div className="ring-label">
        <div className="ring-num" style={{ fontSize: size * 0.28 }}>{num}</div>
        {size >= 80 && <div className="ring-sub">{label}</div>}
      </div>
    </div>
  );
}

export function Bar({ value, max = 100, tone }: { value: number; max?: number; tone?: "good" | "warn" | "bad" }) {
  const [w, setW] = useState(0);
  useEffect(() => { const t = setTimeout(() => setW(max ? (value / max) * 100 : 0), 50); return () => clearTimeout(t); }, [value, max]);
  return <div className={`bar ${tone ?? ""}`}><span style={{ width: `${Math.min(100, w)}%` }} /></div>;
}

export function Sparkline({ values, height = 64 }: { values: number[]; height?: number }) {
  const w = 300;
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const step = w / (values.length - 1);
  const pts = values.map((v, i) => [i * step, height - 6 - (v / max) * (height - 14)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height }} aria-hidden="true">
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity=".35" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${height} L0,${height} Z`} fill="url(#spark-fill)" />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3.5" fill="var(--accent-2)" />
    </svg>
  );
}

export function Skeleton({ h = 16, w = "100%", style }: { h?: number; w?: number | string; style?: React.CSSProperties }) {
  return <div className="skeleton" style={{ height: h, width: w, ...style }} />;
}

export function SkeletonList({ rows = 4, h = 64 }: { rows?: number; h?: number }) {
  return <div className="list">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} h={h} />)}</div>;
}

export function EmptyState({ icon = "sparkles", title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty fade-in">
      <div className="empty-icon"><Icon name={icon} size={26} /></div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

const avatarColors = ["#6366f1", "#8b5cf6", "#ec4899", "#14b8a6", "#f59e0b", "#3b82f6", "#10b981", "#ef4444"];
export function Avatar({ name, size = 38 }: { name: string; size?: number }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const bg = avatarColors[h % avatarColors.length];
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("");
  return <div className="avatar" style={{ width: size, height: size, background: `linear-gradient(135deg, ${bg}, ${bg}aa)` }}>{initials || "?"}</div>;
}

export function Spinner() { return <span className="spinner" aria-label="Loading" />; }

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button className="btn sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* ignore */ }
    }}>
      <Icon name={done ? "check" : "copy"} size={14} />{done ? "Copied" : label}
    </button>
  );
}

/** Tiny dependency-free confetti burst. */
export function fireConfetti() {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d")!;
  const colors = ["#7c9cff", "#a78bfa", "#5eead4", "#fbbf24", "#f472b6", "#34d399"];
  const parts = Array.from({ length: 160 }, () => ({
    x: canvas.width / 2 + (Math.random() - 0.5) * 200, y: canvas.height * 0.35,
    vx: (Math.random() - 0.5) * 16, vy: Math.random() * -14 - 4, r: Math.random() * 6 + 4,
    c: colors[Math.floor(Math.random() * colors.length)], rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
  }));
  let frame = 0;
  const tick = () => {
    frame++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of parts) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
      ctx.globalAlpha = Math.max(0, 1 - frame / 160); ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
    }
    if (frame < 160) requestAnimationFrame(tick); else canvas.remove();
  };
  requestAnimationFrame(tick);
}

/** Runs fn when a key is pressed outside of inputs. */
export function useHotkey(key: string, fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input,textarea,select,[contenteditable=true]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === key) { e.preventDefault(); ref.current(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [key]);
}
