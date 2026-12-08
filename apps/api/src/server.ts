// The API process: one Postgres pool, one LISTEN connection fanned out to every SSE client.
// Run: bun run --filter @app/api api   (PORT, default 8787, on 127.0.0.1 behind Caddy)
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { current } from "@app/config/deployments";
import type { VenueControlRead } from "@app/core/schemas";
import { connect, LIVE_CHANNEL, type LiveEvent } from "@app/db";
import { NoynaClient } from "@app/sdk";
import { readWorldControl } from "@app/venues";
import { Wallet } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { z } from "zod";
import { createApp, type Live } from "./app";
import { openGeo } from "./geo";
import { Relayer } from "./relay";

const env = z
  .object({
    PORT: z.coerce.number().int().positive().default(8787),
    HOST: z.string().default("127.0.0.1"),
    GIT_SHA: z.string().default("dev"),
    DEVNET_RPC: z.string().url().default("https://api.devnet.solana.com"),
    /** Mainnet reads for the venue guard (who controls World's program). */
    MAINNET_RPC: z.string().url().default("https://api.mainnet-beta.solana.com"),
    KEY_DIR: z.string().default(join(homedir(), ".config/noyna/devnet")),
    /** Salt for relay_log hashes. Without it (or without the relayer key) calls are paused. */
    RELAY_SALT: z.string().min(16).optional(),
    /** DB-IP country database (mmdb). Without it trade links stay hidden. */
    GEOIP_DB: z.string().optional(),
    SITE_URL: z.string().url().default("http://localhost:5173"),
    /** The built site, whose index.html gets each room's preview tags for crawlers. */
    WEB_DIST: z.string().default(new URL("../../web/dist", import.meta.url).pathname),
  })
  .parse(process.env);

const { db, sql } = connect();

const listeners = new Map<string, Set<(e: LiveEvent) => void>>();
const live: Live = {
  subscribe(room, fn) {
    const set = listeners.get(room) ?? new Set();
    set.add(fn);
    listeners.set(room, set);
    return () => {
      set.delete(fn);
      if (!set.size) listeners.delete(room);
    };
  },
};
await sql.listen(LIVE_CHANNEL, (payload) => {
  const e = JSON.parse(payload) as LiveEvent;
  for (const fn of listeners.get(e.room) ?? []) fn(e);
});

function relayer(): Relayer | null {
  const keyPath = join(env.KEY_DIR, "relayer.json");
  const programId = current.programs.noyna;
  if (!env.RELAY_SALT || !existsSync(keyPath) || !programId) {
    console.warn(new Date().toISOString(), "calls paused: RELAY_SALT, relayer key or program id missing");
    return null;
  }
  const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keyPath, "utf8")) as number[]));
  const connection = new Connection(env.DEVNET_RPC, "confirmed");
  const client = new NoynaClient(connection, new PublicKey(programId), new Wallet(payer));
  console.log(new Date().toISOString(), `relayer ${payer.publicKey.toBase58()}`);
  return new Relayer({ db, client, connection, payer, salt: env.RELAY_SALT });
}

// World's admin state changes rarely; read it at most every 5 minutes, keep the last good read.
const mainnet = new Connection(env.MAINNET_RPC, "confirmed");
let world: { v: VenueControlRead; at: number } | null = null;
async function worldControl(): Promise<VenueControlRead | null> {
  const now = Math.floor(Date.now() / 1000);
  if (world && now - world.at < 300) return world.v;
  try {
    const v = await readWorldControl(mainnet);
    world = { v: { ...v, readTs: now }, at: now };
  } catch (e) {
    console.warn(new Date().toISOString(), "venue read failed", (e as Error).message);
    if (world) world.at = now - 240; // retry in a minute, serve the last read meanwhile
  }
  return world?.v ?? null;
}

const app = createApp({
  db,
  live,
  version: env.GIT_SHA,
  relayer: relayer(),
  relaySalt: env.RELAY_SALT ?? null,
  countryOf: env.GEOIP_DB ? openGeo(env.GEOIP_DB) : undefined,
  siteUrl: env.SITE_URL.replace(/\/$/, ""),
  worldControl,
  indexHtml: () => {
    // Read on each request: a deploy rebuilds the file under a running API.
    const path = join(env.WEB_DIST, "index.html");
    return existsSync(path) ? readFileSync(path, "utf8") : null;
  },
});
Bun.serve({ port: env.PORT, hostname: env.HOST, fetch: app.fetch, idleTimeout: 0 });
console.log(new Date().toISOString(), `api on http://${env.HOST}:${env.PORT}/api`);
