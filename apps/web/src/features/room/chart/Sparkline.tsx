// A room's price at a glance (home rows): the market as an ochre line, each house-agent call as an
// Ink dot at its time. No axes: the row's text carries the numbers.
type Point = { ts: number; bps: number };

export function Sparkline(props: {
  ticks: Point[];
  calls: Point[];
  width?: number;
  height?: number;
  label: string;
}) {
  const w = props.width ?? 88;
  const h = props.height ?? 30;
  const pad = 3;
  const all = [...props.ticks, ...props.calls];
  if (props.ticks.length < 2) return <span style={{ width: w, height: h }} aria-hidden />;
  const t0 = Math.min(...all.map((p) => p.ts));
  const t1 = Math.max(...all.map((p) => p.ts));
  // At least a 10-point band, so a flat price stays flat instead of filling the box with noise.
  let lo = Math.min(...all.map((p) => p.bps));
  let hi = Math.max(...all.map((p) => p.bps));
  if (hi - lo < 1000) {
    const mid = (hi + lo) / 2;
    lo = mid - 500;
    hi = mid + 500;
  }
  const x = (ts: number) => pad + ((ts - t0) / Math.max(1, t1 - t0)) * (w - 2 * pad);
  const y = (bps: number) => pad + (1 - (bps - lo) / (hi - lo)) * (h - 2 * pad);
  const line = props.ticks
    .map((p, i) => `${i ? "L" : "M"}${x(p.ts).toFixed(1)},${y(p.bps).toFixed(1)}`)
    .join("");
  const last = props.ticks[props.ticks.length - 1] as Point;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={props.label}>
      <path d={line} fill="none" className="stroke-market" strokeWidth={1.5} strokeLinejoin="round" />
      <circle cx={x(last.ts)} cy={y(last.bps)} r={2} className="fill-market" />
      {props.calls.map((c) => (
        <circle
          key={`${c.ts}-${c.bps}`}
          cx={x(c.ts)}
          cy={y(c.bps)}
          r={2.25}
          className="fill-ink stroke-white"
          strokeWidth={1}
        />
      ))}
    </svg>
  );
}
