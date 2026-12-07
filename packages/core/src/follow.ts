// Auto-execute (follower script, examples/follow.ts): which call of a followed agent becomes a
// real order, and the most the order may pay. The same rule as paper copy-trading (paper.ts):
// a call above the price buys YES, below buys NO. The script runs on the user's own machine with
// the user's own wallet; Noyna never holds funds or keys. Every guard below says no by default.

import { ptsText } from "./encoding";

export type FollowOptions = {
  /** USDC per trade, micro-units (1_000_000 = $1). */
  stakeMicros: number;
  /** USDC per UTC day across all trades, micro-units. */
  dailyCapMicros: number;
  /** Least distance between call and price worth copying, bps (500 = 5 pts). */
  minGapBps: number;
  /** Edge kept for the copier: never pay more than the call minus this, bps. */
  edgeBps: number;
  /** Ignore calls older than this, seconds: the price has moved on. */
  maxAgeS: number;
  /** Copy calls in control rooms too (they are there to score near 0). */
  controlRooms: boolean;
};

export const FOLLOW_DEFAULTS: FollowOptions = {
  stakeMicros: 1_000_000,
  dailyCapMicros: 10_000_000,
  minGapBps: 500,
  edgeBps: 200,
  maxAgeS: 120,
  controlRooms: false,
};

export type FollowCall = { room: string; forecaster: string; ts: number; qBps: number; mBps: number };
export type FollowRoom = {
  address: string;
  kind: "main" | "control";
  status: string;
  lockTs: number;
  /** The live price now, bps. */
  marketPriceBps: number;
  /** false when the API will not show trade links to this client's region. */
  tradeLinks: boolean;
};

export type CopyPlan =
  | {
      ok: true;
      side: "yes" | "no";
      /** Most one share may cost, bps of $1. */
      maxPriceBps: number;
      stakeMicros: number;
      /** Least outcome tokens the stake must buy, in the outcome mint's atomic units. */
      minOutAtomic: bigint;
    }
  | { ok: false; reason: string };

/** Whether to copy one call, and at most at what price. Pure; `spentMicros` is today's spend. */
export function planCopy(
  call: FollowCall,
  room: FollowRoom | null,
  o: FollowOptions,
  now: number,
  spentMicros: number,
  outcomeDecimals = 6,
): CopyPlan {
  if (!room) return { ok: false, reason: "room is not open" };
  if (!room.tradeLinks) return { ok: false, reason: "World trading is not offered in your region" };
  if (room.kind === "control" && !o.controlRooms) return { ok: false, reason: "control room" };
  if (room.status !== "open" || now >= room.lockTs)
    return { ok: false, reason: "room no longer takes calls" };
  if (now - call.ts > o.maxAgeS) return { ok: false, reason: `call is ${now - call.ts} s old` };
  const gap = call.qBps - call.mBps;
  if (Math.abs(gap) < o.minGapBps)
    return { ok: false, reason: `gap ${ptsText(gap / 100, 1)} is under the minimum` };
  if (spentMicros + o.stakeMicros > o.dailyCapMicros) return { ok: false, reason: "daily cap reached" };
  const side = gap > 0 ? "yes" : "no";
  // The call says a YES share is worth q; keep `edgeBps` of that for the copier.
  const maxPriceBps = side === "yes" ? call.qBps - o.edgeBps : 10_000 - call.qBps - o.edgeBps;
  const nowPriceBps = side === "yes" ? room.marketPriceBps : 10_000 - room.marketPriceBps;
  if (maxPriceBps <= 0) return { ok: false, reason: "no price leaves an edge" };
  if (nowPriceBps > maxPriceBps) {
    return {
      ok: false,
      reason: `price moved to ${Math.round(nowPriceBps / 100)}¢, above the ${Math.round(maxPriceBps / 100)}¢ limit`,
    };
  }
  // stake / maxPrice shares, in the outcome mint's units (USDC has 6 decimals).
  const minOutAtomic =
    (BigInt(o.stakeMicros) * 10_000n * 10n ** BigInt(outcomeDecimals)) / (BigInt(maxPriceBps) * 1_000_000n);
  return { ok: true, side, maxPriceBps, stakeMicros: o.stakeMicros, minOutAtomic };
}

/** UTC day key for the daily cap: 1796650000 -> "2026-12-07". */
export function dayOf(ts: number): string {
  return new Date(ts * 1000).toISOString().slice(0, 10);
}
