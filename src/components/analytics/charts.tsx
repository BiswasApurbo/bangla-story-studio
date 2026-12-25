"use client";

import { useCallback, useId, useState } from "react";
import { formatDay } from "@/lib/time";
import { Bn } from "../ui";

const nf = new Intl.NumberFormat("en-IN");
export const num = (n: number) => nf.format(n);
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const tickLabel = (n: number, top: number) => (top >= 10_000 ? compact.format(n) : num(n));

/** Round axis steps: 1, 2 or 5 times a power of ten. */
export function ticks(min: number, max: number): number[] {
  const lo = Math.min(0, min);
  const hi = Math.max(1, max);
  const raw = (hi - lo) / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, ([1, 2, 5, 10].find((m) => m * pow >= raw) ?? 10) * pow);
  const out: number[] = [];
  for (let t = Math.floor(lo / step) * step; t < hi + step; t += step) out.push(t);
  return out;
}

/** The drawn width in pixels, so chart text keeps its real size at any width. */
function useWidth(): [(el: HTMLElement | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(600);
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** One line, one axis. Days without an entry break the line instead of dropping to zero. */
export function DailyChart({
  title, points, unit,
}: {
  title: string;
  points: { date: string; value: number | null }[];
  unit: string;
}) {
  const [at, setAt] = useState<number | null>(null);
  const titleId = useId();
  const [box, W] = useWidth();
  const H = 230;
  const m = { l: 52, r: 16, t: 14, b: 30 };
  const known = points.flatMap((p) => (p.value === null ? [] : [p.value]));
  const t = ticks(Math.min(0, ...known), Math.max(0, ...known));
  const lo = t[0];
  const hi = t[t.length - 1];
  const x = (i: number) => (points.length === 1 ? (m.l + W - m.r) / 2 : m.l + (i / (points.length - 1)) * (W - m.l - m.r));
  const y = (v: number) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);

  let path = "";
  points.forEach((p, i) => {
    if (p.value === null) return;
    const joined = i > 0 && points[i - 1].value !== null;
    path += `${joined ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`;
  });
  const every = Math.max(1, Math.ceil(points.length / Math.floor(W / 80)));
  const active = at === null ? null : points[at];
  const showDots = points.length <= 45;

  const move = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    const i = Math.round(((px - m.l) / (W - m.l - m.r)) * (points.length - 1));
    setAt(Math.min(points.length - 1, Math.max(0, i)));
  };

  return (
    <figure className="min-w-0">
      <figcaption id={titleId} className="mb-2 font-semibold">{title}</figcaption>
      <div ref={box} className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-labelledby={titleId}
          tabIndex={0}
          className="block w-full touch-pan-y"
          onPointerMove={(e) => move(e.clientX, e.currentTarget)}
          onPointerDown={(e) => move(e.clientX, e.currentTarget)}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            setAt((i) => Math.min(points.length - 1, Math.max(0, (i ?? (step > 0 ? -1 : points.length)) + step)));
          }}
        >
          {t.map((v) => (
            <g key={v}>
              <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} className={v === 0 ? "stroke-control" : "stroke-line"} />
              <text x={m.l - 8} y={y(v) + 4} textAnchor="end" className="fill-muted text-[12px] tabular-nums">
                {tickLabel(v, hi)}
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            i % every === 0 ? (
              <text key={p.date} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : "middle"} className="fill-muted text-[12px]">
                {formatDay(p.date).replace(/^\w+,? /, "")}
              </text>
            ) : null,
          )}
          {at !== null && <line x1={x(at)} x2={x(at)} y1={m.t} y2={H - m.b} className="stroke-control" />}
          <path d={path} fill="none" stroke="var(--series-0)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => {
            if (p.value === null) return null;
            const alone = points[i - 1]?.value == null && points[i + 1]?.value == null;
            return showDots || alone || i === at ? (
              <circle key={p.date} cx={x(i)} cy={y(p.value)} r={i === at ? 5 : 4} fill="var(--series-0)" className="stroke-ink" strokeWidth="2" />
            ) : null;
          })}
        </svg>
        {active && at !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 rounded-lg border border-control/60 bg-raised px-3 py-1.5 text-sm shadow-lg"
            style={{ left: `${(x(at) / W) * 100}%`, transform: `translateX(${x(at) > W / 2 ? "calc(-100% - 10px)" : "10px"})` }}
          >
            <span className="block text-muted">{formatDay(active.date)}</span>
            <span className="font-semibold tabular-nums">{active.value === null ? "No entry" : `${num(active.value)} ${unit}`}</span>
          </div>
        )}
      </div>
    </figure>
  );
}

/** Ranked bars in plain HTML: names stay selectable and wrap on phones. */
export function RankBars({ rows }: { rows: { id: string; name: string; note: React.ReactNode; value: number }[] }) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ol className="space-y-4">
      {rows.map((r) => (
        <li key={r.id}>
          <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-4">
            <Bn className="min-w-0 break-words">{r.name}</Bn>
            <span className="font-semibold tabular-nums">{num(r.value)}</span>
          </div>
          <div className="h-3">
            <div className="h-full min-w-0.5 rounded-r" style={{ width: `${(Math.max(0, r.value) / top) * 100}%`, background: "var(--series-0)" }} />
          </div>
          <div className="mt-1 text-sm text-muted">{r.note}</div>
        </li>
      ))}
    </ol>
  );
}
