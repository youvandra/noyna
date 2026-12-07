// Re-checks rooms from public data only (docs/spec/api.md, `scripts/verify`):
//   1. every event of the room is read back from devnet;
//   2. each ScoreEvent's d1, d2, t and s are recomputed from the room's PriceEvents and that
//      forecaster's PostEvents, with the program's own integer steps (@app/core/replay);
//   3. the outcome is checked against World's resolve transaction on mainnet.
// Prints PASS or the first mismatch per room, and exits 1 if any room fails.
//   bun run verify:rooms <room> [<room> ...]
//   bun run verify:rooms --last 10 [--api https://<host>/api]
// DEVNET_RPC and MAINNET_RPC default to the public endpoints (slower, rate limited).

import { replay, scoreFrom } from "@app/core/replay";
import { type EventTx, eventsIn, type LocatedEvent } from "@app/sdk";
import { readWorldResolution } from "@app/venues";
import { Connection, PublicKey } from "@solana/web3.js";
import deployments from "../packages/config/src/deployments.json";

const DEVNET = process.env.DEVNET_RPC ?? "https://api.devnet.solana.com";
const MAINNET = process.env.MAINNET_RPC ?? "https://api.mainnet-beta.solana.com";
const programId = deployments.programs.noyna;
const conn = new Connection(DEVNET, { commitment: "confirmed", disableRetryOnRateLimit: true });

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const api = flag("--api") ?? "https://54-163-21-251.sslip.io/api";
const last = flag("--last");

const progress = (s: string) => process.stderr.write(`  … ${s}\n`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function retried<T>(f: () => Promise<T>, tries = 6): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await f();
    } catch (e) {
      if (i >= tries - 1) throw e;
      await sleep(1000 * 2 ** i);
    }
  }
}

/** Every signature that touched the account, oldest first. */
async function signatures(address: PublicKey): Promise<string[]> {
  const out: string[] = [];
  let before: string | undefined;
  for (;;) {
    const page = await retried(() => conn.getSignaturesForAddress(address, { before, limit: 1000 }));
    out.push(...page.filter((s) => !s.err).map((s) => s.signature));
    if (page.length < 1000) break;
    before = page.at(-1)?.signature;
  }
  return out.reverse();
}

async function roomEvents(room: PublicKey): Promise<LocatedEvent[]> {
  const sigs = await signatures(room);
  progress(`devnet: ${sigs.length} transactions`);
  const events: LocatedEvent[] = [];
  // One at a time with a short gap: the public devnet RPC refuses bursts with 429.
  for (const [i, s] of sigs.entries()) {
    const tx = await retried(() =>
      conn.getTransaction(s, { maxSupportedTransactionVersion: 0, commitment: "confirmed" }),
    );
    events.push(...eventsIn(tx as unknown as EventTx, programId));
    if (i % 50 === 49) progress(`devnet: ${i + 1}/${sigs.length}`);
    if (!process.env.DEVNET_RPC) await sleep(120);
  }
  const id = room.toBase58();
  return events.filter((e) => String((e.data as { room?: PublicKey }).room?.toBase58?.() ?? "") === id);
}

const n = (v: unknown) => Number(String(v));
const big = (v: unknown) => BigInt(String(v));
const short = (s: string) => `${s.slice(0, 6)}…`;

type Result = { ok: boolean; line: string };

async function verifyRoom(address: string): Promise<Result> {
  const room = new PublicKey(address);
  const events = await roomEvents(room);
  const created = events.find((e) => e.name === "roomCreated");
  if (created?.name !== "roomCreated") return { ok: false, line: "no RoomCreated event" };
  const c = created.data;
  const resolve = events.find((e) => e.name === "resolveEvent");
  if (resolve?.name !== "resolveEvent") return { ok: true, line: "SKIP: not resolved yet" };
  if (resolve.data.voided)
    return { ok: true, line: `VOID (reason ${resolve.data.reason}): nothing to score` };
  const y = n(resolve.data.outcomeBps);

  // Scores: every ScoreEvent against a replay of the program's accumulators.
  const ticks: [number, number][] = [];
  const posts = new Map<string, [number, number][]>();
  for (const e of events) {
    if (e.name === "priceEvent") ticks.push([n(e.data.ts), n(e.data.m)]);
    if (e.name === "postEvent") {
      const f = e.data.forecaster.toBase58();
      posts.set(f, [...(posts.get(f) ?? []), [n(e.data.ts), n(e.data.pRaw)]]);
    }
  }
  const input = {
    openTs: n(c.openTs),
    closeTs: n(c.closeTs),
    createdTs: created.blockTime ?? n(c.openTs),
    firstM: n(c.firstM),
    ticks,
  };
  let scored = 0;
  for (const e of events) {
    if (e.name !== "scoreEvent") continue;
    const f = e.data.forecaster.toBase58();
    const want = replay(input, posts.get(f) ?? [], y);
    const got = { d1: big(e.data.d1), d2: big(e.data.d2), t: big(e.data.t), s: big(e.data.s) };
    if (n(e.data.outcomeBps) !== y)
      return { ok: false, line: `${short(f)}: ScoreEvent outcome ${e.data.outcomeBps} != ResolveEvent ${y}` };
    if (scoreFrom(got.d1, got.d2, got.t, y) !== got.s)
      return { ok: false, line: `${short(f)}: s ${got.s} does not follow from its own d1, d2, t` };
    for (const k of ["d1", "d2", "t", "s"] as const)
      if (want[k] !== got[k])
        return { ok: false, line: `${short(f)}: ${k} on chain ${got[k]}, replay ${want[k]}` };
    scored++;
  }

  // Outcome: World's resolve transaction on mainnet.
  const world = c.worldMarket.toBase58();
  progress("mainnet: World resolve transaction");
  const w = await retried(() => readWorldResolution(MAINNET, world));
  let outcome: string;
  if (!w) outcome = `outcome ${y}: World resolve tx not found (older than the last 100 txs), not checked`;
  else if (w.payoutBps !== y) return { ok: false, line: `outcome on chain ${y}, World paid ${w.payoutBps}` };
  else if (n(resolve.data.mainnetSlot) < w.slot)
    return {
      ok: false,
      line: `resolved at mainnet slot ${resolve.data.mainnetSlot}, before World's ${w.slot}`,
    };
  else outcome = `outcome ${y} = World ${short(w.signature)}`;

  return {
    ok: true,
    line: `PASS: ${scored} scores replayed from ${ticks.length} prices; ${outcome}`,
  };
}

async function lastResolved(count: number): Promise<string[]> {
  const res = await fetch(`${api}/rooms?status=resolved&limit=${count}`);
  if (!res.ok) throw new Error(`${api}/rooms: ${res.status}`);
  const body = (await res.json()) as { rooms: { address: string }[] };
  return body.rooms.map((r) => r.address);
}

const rooms = last ? await lastResolved(Number(last)) : args;
if (!rooms.length) {
  console.error("usage: bun run verify:rooms <room> [...] | --last N [--api URL]");
  process.exit(2);
}
let failed = 0;
for (const r of rooms) {
  let out: Result;
  try {
    out = await verifyRoom(r);
  } catch (e) {
    out = { ok: false, line: `error: ${(e as Error).message}` };
  }
  if (!out.ok) failed++;
  console.log(`${out.ok ? "ok  " : "FAIL"} ${r}  ${out.line}`);
}
console.log(failed ? `\n${failed} of ${rooms.length} rooms failed` : `\nOK: ${rooms.length} rooms`);
process.exit(failed ? 1 : 0);
