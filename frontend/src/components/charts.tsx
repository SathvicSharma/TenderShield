/**
 * Small, dependency-free SVG charts. Each one draws in once when mounted (transform/opacity only)
 * and rests under prefers-reduced-motion.
 */
import { useId, type ReactNode } from "react";

import { fmtCr } from "../lib/format";

export type Segment = { key: string; label: string; value: number; color: string };

/** Ring chart with the total (or a chosen figure) in the middle and a legend beside it. */
export function Donut({
  segments,
  size = 148,
  thickness = 16,
  center,
  caption,
}: {
  segments: Segment[];
  size?: number;
  thickness?: number;
  center?: ReactNode;
  caption?: ReactNode;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const gap = segments.filter((s) => s.value > 0).length > 1 ? 2.5 : 0;
  let offset = 0;
  return (
    <div className="donut">
      <div className="donut__ring" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img"
          aria-label={segments.map((s) => `${s.label} ${s.value}`).join(", ")}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={thickness} />
          {segments.map((s, i) => {
            if (!s.value) return null;
            const len = Math.max(0, (s.value / total) * c - gap);
            const el = (
              <circle
                key={s.key}
                className="donut__seg"
                style={{ animationDelay: `${80 + i * 70}ms` }}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={thickness}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
            offset += (s.value / total) * c;
            return el;
          })}
        </svg>
        <div className="donut__center">
          {center ?? <span className="donut__total">{total}</span>}
          {caption && <span className="donut__caption">{caption}</span>}
        </div>
      </div>
      <ul className="legend-list">
        {segments.map((s) => (
          <li key={s.key}>
            <span className="legend-list__sw" style={{ background: s.color }} />
            <span className="legend-list__label">{s.label}</span>
            <span className="legend-list__value">{s.value}</span>
            <span className="legend-list__pct">{Math.round((s.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One horizontal bar split into parts, with a legend row under it. */
export function StackBar({ segments, height = 12 }: { segments: Segment[]; height?: number }) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  return (
    <div className="stackbar">
      <div className="stackbar__track" style={{ height }}>
        {total === 0 ? null : segments.filter((s) => s.value > 0).map((s, i) => (
          <span
            key={s.key}
            className="stackbar__part"
            title={`${s.label}: ${s.value}`}
            style={{ flexGrow: s.value, background: s.color, animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>
      <div className="stackbar__legend">
        {segments.map((s) => (
          <span key={s.key}>
            <i style={{ background: s.color }} />
            {s.label} <b>{s.value}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

export type BidPoint = { id: string; label: string; amount: number; color: string; note?: string };

/**
 * Bids on one axis around the department's estimate. The band marks +/-5% of the estimate, where
 * bids that track each other closely tend to sit.
 */
export function BidSpread({ bids, estimate, band = 0.05 }: { bids: BidPoint[]; estimate: number | null; band?: number }) {
  const gid = useId();
  const values = bids.map((b) => b.amount).concat(estimate ? [estimate * (1 - band), estimate * (1 + band)] : []);
  if (!values.length) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = (hi - lo) * 0.12 || hi * 0.05 || 1;
  const min = lo - pad;
  const max = hi + pad;
  const x = (v: number) => ((v - min) / (max - min)) * 100;
  const sorted = [...bids].sort((a, b) => a.amount - b.amount);
  const W = 100;
  const rowH = 30;
  const top = 26;
  const H = top + sorted.length * rowH + 30;
  const ticks = niceTicks(min, max, 5);
  return (
    <div className="bidspread">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="bidspread__svg" aria-hidden>
        <defs>
          <linearGradient id={`band-${gid}`} x1="0" x2="1">
            <stop offset="0" stopColor="var(--brand)" stopOpacity="0.04" />
            <stop offset="0.5" stopColor="var(--brand)" stopOpacity="0.12" />
            <stop offset="1" stopColor="var(--brand)" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <line key={t} x1={x(t)} x2={x(t)} y1={top - 6} y2={H - 24} stroke="var(--line)" strokeWidth="0.2" vectorEffect="non-scaling-stroke" />
        ))}
        {estimate ? (
          <rect x={x(estimate * (1 - band))} width={x(estimate * (1 + band)) - x(estimate * (1 - band))} y={top - 6} height={H - top - 18} fill={`url(#band-${gid})`} />
        ) : null}
      </svg>
      <div className="bidspread__overlay" style={{ height: `${H}px` }}>
        {estimate ? (
          <div className="bidspread__estimate" style={{ left: `${x(estimate)}%`, top: top - 22, bottom: 24 }}>
            <span>Estimate {fmtCr(estimate)}</span>
          </div>
        ) : null}
        {sorted.map((b, i) => (
          <div key={b.id} className="bidspread__row" style={{ top: top + i * rowH }}>
            <div className="bidspread__stem" style={{ width: `${x(b.amount)}%` }} />
            <div className="bidspread__dot" style={{ left: `${x(b.amount)}%`, background: b.color, animationDelay: `${120 + i * 60}ms` }}
              title={`${b.label}: ${fmtCr(b.amount)}`} />
            <div className={`bidspread__label${x(b.amount) > 50 ? " flip" : ""}`} style={{ left: `${x(b.amount)}%` }}>
              <b>{b.label}</b> {fmtCr(b.amount)}
              {estimate ? (
                <em className={b.amount > estimate ? "up" : "down"}>
                  {b.amount > estimate ? "+" : "−"}
                  {Math.abs(((b.amount - estimate) / estimate) * 100).toFixed(1)}%
                </em>
              ) : null}
            </div>
          </div>
        ))}
        <div className="bidspread__axis" style={{ top: H - 20 }}>
          {ticks.map((t) => (
            <span key={t} style={{ left: `${x(t)}%` }}>₹{t.toFixed(t % 1 ? 1 : 0)} Cr</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function niceTicks(min: number, max: number, count: number) {
  const span = max - min;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? step0;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) out.push(+v.toFixed(6));
  return out;
}

/** A tiny ring that fills to a share, for stat tiles. */
export function RingStat({ value, max, color = "var(--brand)", size = 40 }: { value: number; max: number; color?: string; size?: number }) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const share = max ? Math.min(1, value / max) : 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="ringstat">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth="4" />
      <circle className="donut__seg" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"
        strokeDasharray={`${share * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  );
}

export type DepNode = { id: string; label: string; value?: number | null };
export type DepEdge = { source: string; target: string; weight: number; strength: string };

/**
 * Capability components on a ring, joined by their technical dependencies: line weight follows
 * strength, strong links in red, and components that must stay together share a shaded hull.
 */
export function DependencyMap({ nodes, edges, groups = [] }: { nodes: DepNode[]; edges: DepEdge[]; groups?: string[][] }) {
  const W = 640;
  const H = 270;
  const cx = W / 2;
  const cy = H / 2;
  const rx = 130;
  const ry = 112;
  const pos = Object.fromEntries(
    nodes.map((n, i) => {
      const a = -Math.PI / 2 + (i / nodes.length) * Math.PI * 2 + (nodes.length === 4 ? Math.PI / 4 : 0);
      return [n.id, { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }];
    }),
  );
  const maxV = Math.max(1, ...nodes.map((n) => n.value ?? 0));
  const style = (s: string) =>
    s === "strong"
      ? { stroke: "var(--high)", width: 4, dash: undefined }
      : s === "moderate"
        ? { stroke: "var(--brand-2)", width: 2.5, dash: undefined }
        : { stroke: "var(--line-strong)", width: 1.5, dash: "4 4" };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="depmap" role="img" aria-label="Dependency map between capability components">
      {groups.filter((g) => g.length > 1).map((g) => {
        const pts = g.map((id) => pos[id]).filter(Boolean);
        if (pts.length < 2) return null;
        const [a, b] = pts;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
        return (
          <rect key={g.join()} className="depmap__hull" x={a.x - 40} y={a.y - 38} width={len + 80} height={76} rx={38}
            transform={`rotate(${ang} ${a.x} ${a.y})`} />
        );
      })}
      {edges.map((e, i) => {
        const a = pos[e.source];
        const b = pos[e.target];
        if (!a || !b) return null;
        const st = style(e.strength);
        return (
          <line key={i} className="depmap__edge" style={{ animationDelay: `${i * 60}ms` }}
            x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={st.stroke} strokeWidth={st.width} strokeDasharray={st.dash} strokeLinecap="round" />
        );
      })}
      {nodes.map((n, i) => {
        const p = pos[n.id];
        const r = 16 + 14 * Math.sqrt((n.value ?? 0) / maxV);
        return (
          <g key={n.id} className="depmap__node" style={{ animationDelay: `${120 + i * 70}ms` }} transform={`translate(${p.x} ${p.y})`}>
            <circle r={r} />
            <text className="depmap__id" y="4" textAnchor="middle">{n.id}</text>
            <text className="depmap__label" x={p.x < cx ? -r - 12 : r + 12} y="-2" textAnchor={p.x < cx ? "end" : "start"}>{n.label}</text>
            {n.value != null && (
              <text className="depmap__value" x={p.x < cx ? -r - 12 : r + 12} y="14" textAnchor={p.x < cx ? "end" : "start"}>₹{n.value.toFixed(1)} Cr</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
