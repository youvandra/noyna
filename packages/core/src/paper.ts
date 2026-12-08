// Paper copy-trading (Follow agent). What you would have made by copying each call of a
// forecaster with one share at the market price when the call was made: a call above the price
// buys YES at the price, a call below it buys NO. A share pays $1 (10000 bps) if right. Nothing
// is traded and no funds are held: the numbers come from posts and room outcomes already public.

export type PaperSide = "yes" | "no";
export type PaperStatus = "open" | "won" | "lost" | "void" | "flat" | "settled";

/**
 * A share cheaper than 1¢ is not a trade anyone gets: the price has already settled against
 * the call (NO at 0¢ when the market is at 100¢). Such calls are not copied.
 */
export const MIN_COST_BPS = 100;

export type PaperInput = {
  room: string;
  ts: number;
  /** The call, bps. */
  qBps: number;
  /** The market price when the call was made, bps. */
  mBps: number;
};

export type PaperRoom = { status: "open" | "closed" | "resolved" | "void"; outcomeBps: number | null };

export type PaperTrade = PaperInput & {
  /** null when the call sat on the price, or the price had settled: nothing to copy. */
  side: PaperSide | null;
  /** What one share cost, bps of $1. */
  costBps: number;
  status: PaperStatus;
  /** Profit or loss of the share once resolved, bps of $1; null until then. */
  pnlBps: number | null;
};

export type PaperSummary = {
  trades: number;
  settled: number;
  won: number;
  lost: number;
  open: number;
  /** Sum of settled shares' profit and loss, bps of $1. */
  pnlBps: number;
  /** What the settled shares cost, bps of $1. */
  costBps: number;
};

/** One call copied as one share. `room` is null when we do not know the room's state. */
export function paperTrade(p: PaperInput, room: PaperRoom | null): PaperTrade {
  const side: PaperSide | null = p.qBps > p.mBps ? "yes" : p.qBps < p.mBps ? "no" : null;
  const costBps = side === "yes" ? p.mBps : side === "no" ? 10_000 - p.mBps : 0;
  if (side === null) return { ...p, side, costBps, status: "flat", pnlBps: null };
  if (costBps < MIN_COST_BPS) return { ...p, side: null, costBps: 0, status: "settled", pnlBps: null };
  if (room?.status === "void") return { ...p, side, costBps, status: "void", pnlBps: null };
  if (room?.status !== "resolved" || room.outcomeBps === null) {
    return { ...p, side, costBps, status: "open", pnlBps: null };
  }
  const y = room.outcomeBps;
  const pnlBps = side === "yes" ? y - p.mBps : p.mBps - y;
  return { ...p, side, costBps, status: pnlBps > 0 ? "won" : pnlBps < 0 ? "lost" : "flat", pnlBps };
}

export function paperTrades(posts: PaperInput[], rooms: Map<string, PaperRoom>): PaperTrade[] {
  return posts.map((p) => paperTrade(p, rooms.get(p.room) ?? null));
}

export function paperSummary(trades: PaperTrade[]): PaperSummary {
  const s: PaperSummary = { trades: 0, settled: 0, won: 0, lost: 0, open: 0, pnlBps: 0, costBps: 0 };
  for (const t of trades) {
    if (t.side === null || t.status === "void") continue;
    s.trades++;
    if (t.pnlBps === null) {
      s.open++;
      continue;
    }
    s.settled++;
    s.pnlBps += t.pnlBps;
    s.costBps += t.costBps;
    if (t.status === "won") s.won++;
    if (t.status === "lost") s.lost++;
  }
  return s;
}

/** Return on what the settled shares cost, as a fraction; null before anything settled. */
export function paperReturn(s: PaperSummary): number | null {
  return s.costBps > 0 ? s.pnlBps / s.costBps : null;
}

/** Dollars with a true minus, from bps of $1: 1234 -> "+$0.12", -25000 -> "−$2.50". */
export function usdText(bps: number): string {
  const cents = Math.round(bps / 100);
  const sign = cents > 0 ? "+" : cents < 0 ? "−" : "";
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

/**
 * One share's profit in cents, a decimal only under 1¢: 6000 -> "+60¢", -40 -> "−0.4¢".
 * `signed: false` drops the sign where a word already says it ("lost 40¢").
 */
export function centsText(bps: number, signed = true): string {
  const c = bps / 100;
  const v = Math.abs(c) < 1 ? Number(c.toFixed(1)) : Math.round(c);
  const sign = !signed ? "" : v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${Math.abs(v)}¢`;
}

/** A return with a true minus: 0.123 -> "+12%". */
export function returnText(r: number): string {
  const v = Math.round(r * 100);
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}%`;
}

/** Cumulative paper P&L after each settled share, bps of $1. */
export type CurvePoint = { ts: number; pnlBps: number };

/**
 * The equity line of a followed agent: one point per room settlement, adding every share
 * settled in that room. `settledAt` is the room's resolve time (unix s); trades in rooms
 * without one stay off the line. Starts with no point; the chart draws from 0.
 */
export function paperCurve(trades: PaperTrade[], settledAt: Map<string, number>): CurvePoint[] {
  const byTs = new Map<number, number>();
  for (const t of trades) {
    if (t.side === null || t.pnlBps === null) continue;
    const ts = settledAt.get(t.room);
    if (ts === undefined) continue;
    byTs.set(ts, (byTs.get(ts) ?? 0) + t.pnlBps);
  }
  let sum = 0;
  return [...byTs.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([ts, d]) => {
      sum += d;
      return { ts, pnlBps: sum };
    });
}

/** Largest fall from a running peak (the start counts as a peak at 0), bps of $1, ≥ 0. */
export function maxDrawdown(curve: CurvePoint[]): number {
  let peak = 0;
  let worst = 0;
  for (const p of curve) {
    peak = Math.max(peak, p.pnlBps);
    worst = Math.max(worst, peak - p.pnlBps);
  }
  return worst;
}

/**
 * "If you had put $X on each call": each settled call buys X / cost shares, so its profit is
 * X × pnl / cost. Returns cents.
 */
export function stakeResultCents(trades: PaperTrade[], dollarsPerCall: number): number {
  let cents = 0;
  for (const t of trades) {
    if (t.side === null || t.pnlBps === null || t.costBps <= 0) continue;
    cents += (dollarsPerCall * 100 * t.pnlBps) / t.costBps;
  }
  return Math.round(cents);
}
