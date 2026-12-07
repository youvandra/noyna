// Replays one room's integer accumulators exactly as the program does (docs/spec/program.md),
// so anyone can recompute every ScoreEvent from the room's public events. Same steps as the
// reference in scripts/vectors.py; checked against docs/spec/vectors.json.
import { protocol } from "@app/config/constants";
import { CALL_MAX_BPS, CALL_MIN_BPS } from "./score";

export type ReplayRoom = {
  openTs: number;
  closeTs: number;
  /** When the room was created: the market held at firstM from max(createdTs, openTs). */
  createdTs: number;
  firstM: number;
  /** [ts, m] from every PriceEvent. */
  ticks: [number, number][];
};

export type Replayed = {
  lockTs: number;
  t: bigint;
  c1: bigint;
  c2: bigint;
  d1: bigint;
  d2: bigint;
  s: bigint;
};

export const lockOf = (openTs: number, closeTs: number) =>
  closeTs - Math.max(protocol.lockMinS, Math.floor(((closeTs - openTs) * protocol.lockFracBps) / 10_000));

/** Rust i128 division: rounds toward zero. BigInt division already does. */
const div = (n: bigint, d: bigint) => n / d;

/** One forecaster's score in a room, from the room's ticks and that forecaster's posts [ts, p_raw]. */
export function replay(room: ReplayRoom, posts: [number, number][], outcomeBps: number): Replayed {
  const lock = lockOf(room.openTs, room.closeTs);
  const tWindow = BigInt(lock - room.openTs);
  const clip = (t: number) => Math.min(Math.max(t, room.openTs), lock);
  const r = { lastM: BigInt(room.firstM), accTs: room.createdTs, c1: 0n, c2: 0n };

  const view = (now: number): [bigint, bigint] => {
    const delta = BigInt(clip(now) - Math.max(r.accTs, room.openTs));
    if (delta <= 0n) return [r.c1, r.c2];
    return [r.c1 + r.lastM * delta, r.c2 + r.lastM * r.lastM * delta];
  };
  const integrate = (now: number) => {
    [r.c1, r.c2] = view(now);
    r.accTs = Math.max(r.accTs, clip(now));
  };

  const fr = { posted: false, q: 0n, segTs: 0, segC1: 0n, segC2: 0n, d1: 0n, d2: 0n };
  const closeSegment = (c1: bigint, c2: bigint, t: number) => {
    const dt = BigInt(t - fr.segTs);
    fr.d1 += c1 - fr.segC1 - fr.q * dt;
    fr.d2 += c2 - fr.segC2 - fr.q * fr.q * dt;
    fr.segTs = t;
    fr.segC1 = c1;
    fr.segC2 = c2;
  };

  // Same order as the vectors: by time, a price update before a post at the same second.
  const events = [
    ...room.ticks.map(([t, m]) => ({ t, kind: 0, v: m })),
    ...posts.map(([t, p]) => ({ t, kind: 1, v: p })),
  ].sort((a, b) => a.t - b.t || a.kind - b.kind || a.v - b.v);
  for (const e of events) {
    if (e.kind === 0) {
      integrate(e.t);
      r.lastM = BigInt(e.v);
    } else {
      const [c1, c2] = view(e.t);
      if (fr.posted) closeSegment(c1, c2, e.t);
      else Object.assign(fr, { posted: true, segTs: e.t, segC1: c1, segC2: c2 });
      fr.q = BigInt(Math.min(Math.max(e.v, CALL_MIN_BPS), CALL_MAX_BPS));
    }
  }

  integrate(lock);
  let s = 0n;
  if (fr.posted) {
    closeSegment(r.c1, r.c2, lock);
    s = div(fr.d2 - 2n * BigInt(outcomeBps) * fr.d1, tWindow);
  }
  return { lockTs: lock, t: tWindow, c1: r.c1, c2: r.c2, d1: fr.d1, d2: fr.d2, s };
}

/** S from a ScoreEvent's own d1, d2, t: the formula in scoring.md. */
export const scoreFrom = (d1: bigint, d2: bigint, t: bigint, outcomeBps: number) =>
  t > 0n ? div(d2 - 2n * BigInt(outcomeBps) * d1, t) : 0n;
