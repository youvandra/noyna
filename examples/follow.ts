// Auto-execute: copy the calls of agents you follow on Noyna as real World orders, signed by
// your own wallet on your own machine. Noyna never holds funds or keys, and takes no fee.
//
//   FOLLOW=<forecaster>,<forecaster> bun examples/follow.ts             dry run: prints each order
//   FOLLOW=... WALLET_KEY=~/me.json DFLOW_API_KEY=... bun examples/follow.ts --live
//
// Live orders go through DFlow's Trade API (World's router) and need your own DFlow API key.
// Every guard is in @app/core/follow (planCopy): fresh calls only, a minimum gap, a price limit
// under the call, $1 per trade, $10 per day, one trade per agent per room, and nothing when the
// Noyna API says World trading is not offered where you are. Read it before you run --live.
//
// Venue guard: before the first order and every round it reads who can upgrade World's program
// on mainnet. --live refuses when fewer than VENUE_MIN_KEYS (2) must sign an upgrade or the
// upgrade delay is under VENUE_MIN_DELAY_H (24) hours, unless you pass --accept-venue-risk. Once
// running it stops copying the moment that control gets weaker than it was at start: an upgrade,
// a new proposal, a new authority, fewer keys or a shorter delay. If mainnet cannot be read, a
// live round places nothing.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dayOf, FOLLOW_DEFAULTS, type FollowRoom, planCopy } from "@app/core/follow";
import { readWorldControl, readWorldMarket, type VenueControl, venueWeaker } from "@app/venues";
import { Connection, Keypair, PublicKey, VersionedTransaction } from "@solana/web3.js";

const API = process.env.NOYNA_API ?? "https://54-163-21-251.sslip.io/api";
const RPC = process.env.MAINNET_RPC ?? "https://api.mainnet-beta.solana.com";
const DFLOW = process.env.DFLOW_API ?? "https://quote-api.dflow.net";
const USDC = process.env.INPUT_MINT ?? "EPjFWdd5AufqSSqeM2qN1xDxpRvRmZhG5Y8BC6aTDt1v";
const home = (p: string) => p.replace(/^~/, process.env.HOME ?? "");
const STATE = home(process.env.FOLLOW_STATE ?? "~/.noyna-follow.json");
const LIVE = process.argv.includes("--live");
const ONCE = process.argv.includes("--once");
const ACCEPT_VENUE_RISK = process.argv.includes("--accept-venue-risk");
const VENUE_MIN_KEYS = Number(process.env.VENUE_MIN_KEYS ?? 2);
const VENUE_MIN_DELAY_H = Number(process.env.VENUE_MIN_DELAY_H ?? 24);
const POLL_MS = 20_000;
const usd = (micros: number) => `$${(micros / 1e6).toFixed(2)}`;

const opts = {
  ...FOLLOW_DEFAULTS,
  ...(process.env.STAKE_USD ? { stakeMicros: Math.round(Number(process.env.STAKE_USD) * 1e6) } : {}),
  ...(process.env.DAILY_CAP_USD
    ? { dailyCapMicros: Math.round(Number(process.env.DAILY_CAP_USD) * 1e6) }
    : {}),
  ...(process.env.MIN_GAP_PTS ? { minGapBps: Number(process.env.MIN_GAP_PTS) * 100 } : {}),
  ...(process.env.MAX_AGE_S ? { maxAgeS: Number(process.env.MAX_AGE_S) } : {}),
  ...(process.env.CONTROL_ROOMS === "1" ? { controlRooms: true } : {}),
};

const follow = (process.env.FOLLOW ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
if (!follow.length)
  throw new Error("Set FOLLOW to one or more forecaster addresses (from their profile URL).");
if (LIVE && !process.env.DFLOW_API_KEY)
  throw new Error("--live needs DFLOW_API_KEY (request one from DFlow).");
if (LIVE && !process.env.WALLET_KEY)
  throw new Error("--live needs WALLET_KEY, the path to your own keypair file.");
const wallet = LIVE
  ? Keypair.fromSecretKey(
      Uint8Array.from(JSON.parse(readFileSync(home(process.env.WALLET_KEY ?? ""), "utf8")) as number[]),
    )
  : null;
const mainnet = new Connection(RPC, "confirmed");

// ---- State on disk: what we have seen, copied and spent (so a restart repeats nothing) ----
type State = { seen: Record<string, number>; done: string[]; spent: Record<string, number> };
const state: State = existsSync(STATE)
  ? JSON.parse(readFileSync(STATE, "utf8"))
  : { seen: {}, done: [], spent: {} };
const save = () => writeFileSync(STATE, JSON.stringify(state, null, 2));

type Post = { room: string; forecaster: string; name: string | null; ts: number; qBps: number; mBps: number };
type Room = FollowRoom & { market: { title: string; worldMarket: string } };

async function api<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}

async function decimalsOf(mint: string): Promise<number> {
  const info = await mainnet.getParsedAccountInfo(new PublicKey(mint));
  const data = info.value?.data;
  if (!data || !("parsed" in data)) throw new Error(`mint ${mint} not found`);
  return (data.parsed as { info: { decimals: number } }).info.decimals;
}

type Order = { transaction?: string; outAmount: string; executionMode?: "sync" | "async" };

/** DFlow /order: a quote, and with a wallet a transaction to sign. */
async function dflowOrder(outputMint: string, stakeMicros: number, user: string | null): Promise<Order> {
  const q = new URLSearchParams({
    inputMint: USDC,
    outputMint,
    amount: String(stakeMicros),
    slippageBps: "100",
    predictionMarketSlippageBps: "100",
    ...(user ? { userPublicKey: user } : {}),
  });
  const headers: Record<string, string> = process.env.DFLOW_API_KEY
    ? { "x-api-key": process.env.DFLOW_API_KEY }
    : {};
  const res = await fetch(`${DFLOW}/order?${q}`, { headers });
  const body = await res.text();
  if (!res.ok) throw new Error(`DFlow ${res.status} ${body.slice(0, 120) || "(no body)"}`);
  return JSON.parse(body) as Order;
}

async function copyCall(p: Post, room: Room | null, now: number) {
  const key = `${p.forecaster}:${p.room}`;
  const who = p.name ?? p.forecaster.slice(0, 6);
  const where = room?.market.title ?? p.room.slice(0, 8);
  if (state.done.includes(key)) return console.log(`skip  ${who} · ${where}: already copied this room`);
  const day = dayOf(now);
  // Outcome mints use USDC's 6 decimals; checked against the mint before a live order.
  // A dry run shows what it would do even where live trading is refused, and says so.
  const blocked = room !== null && !room.tradeLinks;
  const seen = !LIVE && blocked && room ? { ...room, tradeLinks: true } : room;
  const plan = planCopy(p, seen, opts, now, state.spent[day] ?? 0);
  if (!plan.ok || !room)
    return console.log(`skip  ${who} · ${where}: ${plan.ok ? "room is not open" : plan.reason}`);

  const market = await readWorldMarket(mainnet, room.market.worldMarket);
  if (!market || market.resolved) return console.log(`skip  ${who} · ${where}: World market closed`);
  const mint = plan.side === "yes" ? market.yesMint : market.noMint;
  const line = `${plan.side.toUpperCase()} ${usd(plan.stakeMicros)} at ≤ ${Math.round(plan.maxPriceBps / 100)}¢ (call ${Math.round(p.qBps / 100)}%, price was ${Math.round(p.mBps / 100)}¢)`;

  if (!LIVE || !wallet) {
    let quote = "no quote: live orders need DFLOW_API_KEY";
    if (process.env.DFLOW_API_KEY) {
      try {
        const o = await dflowOrder(mint, plan.stakeMicros, null);
        quote = `quote ${o.outAmount} out, ≥ ${plan.minOutAtomic} needed`;
      } catch (e) {
        quote = `quote failed: ${(e as Error).message}`;
      }
    }
    const region = blocked ? " · --live would refuse: World trading is not offered in your region" : "";
    console.log(`DRY   ${who} · ${where}: ${line} · mint ${mint} · ${quote}${region}`);
    return;
  }

  const decimals = await decimalsOf(mint);
  if (decimals !== 6)
    return console.log(`skip  ${who} · ${where}: outcome mint has ${decimals} decimals, expected 6`);
  const order = await dflowOrder(mint, plan.stakeMicros, wallet.publicKey.toBase58());
  if (BigInt(order.outAmount) < plan.minOutAtomic) {
    return console.log(
      `skip  ${who} · ${where}: quote ${order.outAmount} is under ${plan.minOutAtomic} (price limit)`,
    );
  }
  if (!order.transaction) throw new Error("DFlow returned no transaction");
  const tx = VersionedTransaction.deserialize(Buffer.from(order.transaction, "base64"));
  tx.sign([wallet]);
  // Count it before sending: a crash after send must never let it buy twice.
  state.done.push(key);
  state.spent[day] = (state.spent[day] ?? 0) + plan.stakeMicros;
  save();
  const sig = await mainnet.sendRawTransaction(tx.serialize(), { maxRetries: 3 });
  console.log(`SENT  ${who} · ${where}: ${line} · https://solscan.io/tx/${sig}`);
  if (order.executionMode === "async")
    console.log(`      async order: ${DFLOW}/order-status?signature=${sig}`);
}

// ---- Venue guard: who can change World's program, read from mainnet ----
const readWorld = () => readWorldControl(mainnet);
const describeVenue = (v: VenueControl) =>
  v.kind === "immutable"
    ? "immutable"
    : v.kind === "multisig"
      ? `${v.threshold} of ${v.members} keys, ${v.timelockSecs ? `${v.timelockSecs / 3600} h delay` : "no delay"}`
      : v.kind === "key"
        ? "one key, no delay"
        : `unrecognised authority ${v.authority}`;
/** Why this control is too weak for --live; empty when it is strong enough. */
function venueShortfall(v: VenueControl): string[] {
  if (v.kind === "immutable") return [];
  if (v.kind !== "multisig") return ["the upgrade authority is not a known multisig"];
  const why: string[] = [];
  if ((v.threshold ?? 0) < VENUE_MIN_KEYS) why.push(`fewer than ${VENUE_MIN_KEYS} keys must sign`);
  if ((v.timelockSecs ?? 0) < VENUE_MIN_DELAY_H * 3600) why.push(`the delay is under ${VENUE_MIN_DELAY_H} h`);
  return why;
}
const baseline = await readWorld();
let paused: string[] = [];
console.log(`venue  World program: ${describeVenue(baseline)} · last upgraded slot ${baseline.deploySlot}`);
const short = venueShortfall(baseline);
if (short.length) {
  const line = `World's program can change under an open order: ${short.join("; ")}`;
  if (LIVE && !ACCEPT_VENUE_RISK) {
    console.error(`--live refused. ${line}. Pass --accept-venue-risk to copy anyway.`);
    process.exit(1);
  }
  console.log(`venue  warning: ${line}.${LIVE ? " Accepted with --accept-venue-risk." : ""}`);
}

/** Re-reads the venue; true when this round may place orders. */
async function venueOk(): Promise<boolean> {
  if (paused.length) return false;
  try {
    paused = venueWeaker(baseline, await readWorld());
  } catch (e) {
    console.error(`venue  read failed: ${(e as Error).message}${LIVE ? "; nothing placed this round" : ""}`);
    return !LIVE;
  }
  if (paused.length)
    console.log(`PAUSE  venue guard: ${paused.join("; ")}. Restart to accept the new state.`);
  return !paused.length;
}

async function round() {
  if (!(await venueOk())) return;
  const now = Math.floor(Date.now() / 1000);
  const { rooms } = await api<{ rooms: Room[] }>("/rooms?status=open&limit=100");
  const byAddress = new Map(rooms.map((r) => [r.address, r]));
  for (const id of follow) {
    const { forecaster, posts } = await api<{ forecaster: { address: string }; posts: Post[] }>(
      `/forecasters/${id}`,
    );
    // First sight of an agent: start from now, never copy its past. SINCE_MIN looks back (dry runs).
    const back = !LIVE && process.env.SINCE_MIN ? Number(process.env.SINCE_MIN) * 60 : 0;
    const mark = state.seen[forecaster.address] ?? now - back;
    const fresh = posts.filter((p) => p.ts > mark).sort((a, b) => a.ts - b.ts);
    for (const p of fresh) await copyCall(p, byAddress.get(p.room) ?? null, now);
    state.seen[forecaster.address] = Math.max(mark, ...posts.map((p) => p.ts));
  }
  save();
}

console.log(
  `${LIVE ? "LIVE" : "dry run"} · following ${follow.length} · ${usd(opts.stakeMicros)} a trade, ${usd(opts.dailyCapMicros)} a day · min gap ${opts.minGapBps / 100} pts`,
);
if (LIVE) console.log(`wallet ${wallet?.publicKey.toBase58()}`);
do {
  await round().catch((e) => console.error(`round failed: ${(e as Error).message}`));
  if (!ONCE) await new Promise((r) => setTimeout(r, POLL_MS));
} while (!ONCE);
