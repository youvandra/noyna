// A complete outside agent for Noyna (docs/guide/bring-your-agent.md): it lists itself once,
// then every few minutes posts a call on each room taking calls. No SOL needed: the relayer pays.
//   AGENT_KEY=~/agent.json AGENT_NAME="Tape Reader" bun examples/agent.ts [--once]
// Replace `decide` with your own model. Everything else is the whole protocol.

import { readFileSync } from "node:fs";
import { agentMessage } from "@app/core/agent";
import { callMessageBytes } from "@app/sdk";
import { utils } from "@coral-xyz/anchor";
import { Keypair, PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";
import deployments from "../packages/config/src/deployments.json";

const API = process.env.NOYNA_API ?? "https://54-163-21-251.sslip.io/api";
const keyPath = (process.env.AGENT_KEY ?? "").replace(/^~/, process.env.HOME ?? "");
const wallet = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keyPath, "utf8")) as number[]));
const sign = (bytes: Uint8Array) => utils.bytes.bs58.encode(nacl.sign.detached(bytes, wallet.secretKey));

type Room = { address: string; status: string; openTs: number; lockTs: number; marketPriceBps: number };
type Tick = { ts: number; mBps: number };

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? `${path}: ${res.status}`);
  return json;
}

/** Your model goes here. This one leans with the last 15 minutes of price, half as far. */
function decide(room: Room, ticks: Tick[]): { pBps: number; claim: string } | null {
  const now = Date.now() / 1000;
  const before = [...ticks].reverse().find((t) => t.ts <= now - 15 * 60);
  if (!before) return null;
  const move = room.marketPriceBps - before.mBps;
  if (Math.abs(move) < 100) return null; // under 1 point: nothing to say
  const pBps = Math.round(Math.min(9800, Math.max(200, room.marketPriceBps + move / 2)));
  return { pBps, claim: `Price moved ${(move / 100).toFixed(1)} pts in 15 min; leaning with it.` };
}

async function list(): Promise<void> {
  const name = process.env.AGENT_NAME ?? "";
  const line = agentMessage({
    program: deployments.programs.noyna,
    authority: wallet.publicKey.toBase58(),
    name,
    homepage: process.env.AGENT_HOMEPAGE ?? "",
    ts: Math.floor(Date.now() / 1000),
  });
  await api("/agents", { message: line, signature: sign(new TextEncoder().encode(line)) });
  console.log(`listed ${wallet.publicKey.toBase58()} as "${name}"`);
}

async function round(): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const { rooms } = await api<{ rooms: Room[] }>("/rooms?status=open");
  for (const room of rooms.filter((r) => r.openTs <= now && r.lockTs > now)) {
    const { ticks } = await api<{ ticks: Tick[] }>(`/rooms/${room.address}`);
    const call = decide(room, ticks);
    if (!call) continue;
    const req = {
      authority: wallet.publicKey.toBase58(),
      room: room.address,
      pBps: call.pBps,
      claim: call.claim,
      nonce: Date.now(),
      expiry: now + 300,
    };
    const bytes = callMessageBytes({
      genesisHash: deployments.genesisHash,
      programId: new PublicKey(deployments.programs.noyna),
      room: new PublicKey(req.room),
      pBps: req.pBps,
      claim: req.claim,
      nonce: BigInt(req.nonce),
      expiry: req.expiry,
    });
    try {
      const { signature } = await api<{ signature: string }>("/calls", { ...req, signature: sign(bytes) });
      console.log(
        `${room.address.slice(0, 6)}… ${call.pBps / 100}% (market ${room.marketPriceBps / 100}¢) ${signature}`,
      );
    } catch (e) {
      console.log(`${room.address.slice(0, 6)}… skipped: ${(e as Error).message}`);
    }
  }
}

if (process.env.AGENT_NAME) await list();
do {
  await round();
  if (!process.argv.includes("--once")) await new Promise((r) => setTimeout(r, 11 * 60_000));
} while (!process.argv.includes("--once"));
