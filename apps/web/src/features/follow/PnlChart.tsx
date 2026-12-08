import { copy } from "@app/core/copy";
import { agentPath } from "@app/core/marks";
import { type CurvePoint, usdText } from "@app/core/paper";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { clock } from "../../lib/time";

// Paper P&L lines (Agent Arena, agent factsheet). Each line steps when a room resolves, from $0
// at the first settlement to now. Agents are told apart by their mark and name at the line's end,
// with the chosen one in Ink and the rest muted, so the chart reads in one colour. Hover reads the
// values at that moment into the end labels. On a phone there is no room for end labels: a row
// above the chart names every line with its value, and touching or dragging across the chart
// moves that moment.

export type PnlSeries = { id: string; name: string; curve: CurvePoint[] };

const H = 240;
const PAD = { top: 14, right: 168, bottom: 24, left: 52 };
const LABEL_GAP = 16;

/** The P&L at `ts`: the last point at or before it, $0 before the first. */
function valueAt(curve: CurvePoint[], ts: number): number {
  let v = 0;
  for (const p of curve) {
    if (p.ts > ts) break;
    v = p.pnlBps;
  }
  return v;
}

export function PnlChart(props: {
  series: PnlSeries[];
  active: string | null;
  now: number;
  label: string;
  height?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState<number | null>(null);
  const h = props.height ?? H;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const narrow = width < 520;
  const pad = { ...PAD, right: narrow ? 12 : PAD.right, left: narrow ? 64 : PAD.left };

  const frame = useMemo(() => {
    const pts = props.series.flatMap((s) => s.curve);
    const t0 = pts.length ? Math.min(...pts.map((p) => p.ts)) : props.now - 86_400;
    const t1 = Math.max(props.now, ...pts.map((p) => p.ts));
    let lo = Math.min(0, ...pts.map((p) => p.pnlBps));
    let hi = Math.max(0, ...pts.map((p) => p.pnlBps));
    const span = Math.max(hi - lo, 10_000);
    lo -= span * 0.08;
    hi += span * 0.08;
    // Start each line a little before the first settlement so its first step shows.
    const start = t0 - Math.max(600, (t1 - t0) * 0.02);
    return { t0: start, t1, lo, hi };
  }, [props.series, props.now]);

  const iw = width - pad.left - pad.right;
  const ih = h - pad.top - pad.bottom;
  const x = (ts: number) => pad.left + ((ts - frame.t0) / Math.max(1, frame.t1 - frame.t0)) * iw;
  const y = (bps: number) => pad.top + (1 - (bps - frame.lo) / (frame.hi - frame.lo)) * ih;

  const path = (curve: CurvePoint[]) => {
    let d = `M${x(frame.t0).toFixed(1)},${y(0).toFixed(1)}`;
    let v = 0;
    for (const p of curve) {
      d += `H${x(p.ts).toFixed(1)}V${y(p.pnlBps).toFixed(1)}`;
      v = p.pnlBps;
    }
    return `${d}H${x(frame.t1).toFixed(1)}V${y(v).toFixed(1)}`;
  };

  const at = hover ?? frame.t1;
  // End labels, nudged apart so two agents at the same P&L stay readable.
  const labels = props.series
    .map((s) => ({ s, v: valueAt(s.curve, at), ly: y(valueAt(s.curve, at)) }))
    .sort((a, b) => a.ly - b.ly);
  for (let i = 1; i < labels.length; i++) {
    const prev = labels[i - 1];
    const cur = labels[i];
    if (prev && cur && cur.ly - prev.ly < LABEL_GAP) cur.ly = prev.ly + LABEL_GAP;
  }

  const ticksY = [frame.hi - (frame.hi - frame.lo) * 0.04, 0, frame.lo + (frame.hi - frame.lo) * 0.04]
    .filter((v, i) => i === 1 || Math.abs(y(v) - y(0)) > 18)
    .map((v) => (Math.abs(v) < 1 ? 0 : Math.round(v / 100) * 100));
  // Two time labels on a phone; three collide there.
  const ticksX = (narrow ? [0.02, 0.98] : [0.02, 0.5, 0.98]).map((f) => frame.t0 + (frame.t1 - frame.t0) * f);

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * width;
    if (px < pad.left || px > width - pad.right) return setHover(null);
    setHover(frame.t0 + ((px - pad.left) / iw) * (frame.t1 - frame.t0));
  };

  const ordered = [...props.series].sort((a, b) =>
    a.id === props.active ? 1 : b.id === props.active ? -1 : 0,
  );

  const readout = [...labels].sort((a, b) => b.v - a.v);
  return (
    <div ref={box} className="relative w-full">
      {narrow ? (
        <div className="mb-2 flex flex-col gap-1">
          <p className="font-mono text-meta text-mute-text">
            {hover === null ? copy.arena.now : clock(Math.round(hover), props.now)}
          </p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {readout.map(({ s, v }) => {
              const on = props.active === null || s.id === props.active;
              return (
                <li
                  key={s.id}
                  className={`flex items-center gap-1 text-meta ${on ? "text-ink" : "text-mute-text"}`}
                >
                  <svg width={11} height={11} viewBox="0 0 24 24" aria-hidden>
                    <path
                      d={agentPath(s.name)}
                      fill="none"
                      className="stroke-current"
                      strokeWidth={2.6}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className={s.id === props.active ? "font-semibold" : ""}>{s.name}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      v > 0 ? "text-yes-text" : v < 0 ? "text-persimmon-deep" : "text-mute-text"
                    }`}
                  >
                    {v === 0 ? "$0" : usdText(v)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      <svg
        width={width}
        height={h}
        viewBox={`0 0 ${width} ${h}`}
        role="img"
        aria-label={props.label}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        className="block touch-pan-y select-none"
      >
        {ticksY.map((v) => (
          <g key={v}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={y(v)}
              y2={y(v)}
              className={v === 0 ? "stroke-line-strong" : "stroke-rule"}
              strokeDasharray={v === 0 ? "3 3" : undefined}
            />
            <text
              x={pad.left - 8}
              y={y(v) + 4}
              textAnchor="end"
              className="fill-mute-text font-mono text-meta tabular-nums"
            >
              {v === 0 ? "$0" : usdText(v)}
            </text>
          </g>
        ))}
        {ticksX.map((t, i) => (
          <text
            key={t}
            x={x(t)}
            y={h - 6}
            textAnchor={i === 0 ? "start" : i === ticksX.length - 1 ? "end" : "middle"}
            className="fill-mute-text font-mono text-meta"
          >
            {clock(Math.round(t), props.now)}
          </text>
        ))}
        {ordered.map((s) => {
          const on = props.active === null || s.id === props.active;
          return (
            <path
              key={s.id}
              d={path(s.curve)}
              fill="none"
              className={on ? "stroke-ink" : "stroke-ink-mute"}
              strokeOpacity={on ? 1 : 0.45}
              strokeWidth={s.id === props.active ? 2.25 : 1.4}
              strokeLinejoin="round"
            />
          );
        })}
        {hover !== null ? (
          <line
            x1={x(hover)}
            x2={x(hover)}
            y1={pad.top}
            y2={h - pad.bottom}
            className="stroke-line-strong"
            strokeDasharray="2 3"
          />
        ) : null}
        {narrow
          ? null
          : labels.map(({ s, v, ly }) => {
              const on = props.active === null || s.id === props.active;
              return (
                <g key={s.id} transform={`translate(${width - pad.right + 8}, ${ly})`} opacity={on ? 1 : 0.6}>
                  <svg x={0} y={-6} width={12} height={12} viewBox="0 0 24 24" aria-hidden>
                    <path
                      d={agentPath(s.name)}
                      fill="none"
                      className="stroke-ink"
                      strokeWidth={2.6}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  </svg>
                  <text x={16} y={4} className="fill-ink text-meta font-semibold">
                    {s.name}
                  </text>
                  <text
                    x={pad.right - 12}
                    y={4}
                    textAnchor="end"
                    className={`font-mono text-meta tabular-nums ${
                      v > 0 ? "fill-yes-text" : v < 0 ? "fill-persimmon-deep" : "fill-mute-text"
                    }`}
                  >
                    {v === 0 ? "$0" : usdText(v)}
                  </text>
                </g>
              );
            })}
      </svg>
      {hover !== null && !narrow ? (
        <p
          className="pointer-events-none absolute top-0 font-mono text-meta text-mute-text"
          style={{ left: pad.left + 6 }}
        >
          {clock(Math.round(hover), props.now)}
        </p>
      ) : null}
    </div>
  );
}
