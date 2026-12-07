// Voids a room World never resolved, with the admin wallet (docs/spec/program.md, void_room).
// The admin key stays on the owner's machine: this script runs there, never on the box.
//   bun run void-room <room>                 # checks only, sends nothing
//   bun run void-room <room> --send          # checks, then sends void_room
// Options: --reason 1 (no outcome after the void window, default) | 2 (market cancelled)
//          --key <path> (admin keypair, default ~/.config/solana/id.json)
// DEVNET_RPC and MAINNET_RPC default to the public endpoints.

import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { NoynaClient, RoomStatus } from "@app/sdk";
import { readWorldResolution } from "@app/venues";
import { Connection, Keypair, PublicKey, sendAndConfirmTransaction, Transaction } from "@solana/web3.js";
import deployments from "../packages/config/src/deployments.json";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const send = args.includes("--send");
const keyPath = flag("--key") ?? join(homedir(), ".config/solana/id.json");
const reason = Number(flag("--reason") ?? "1");
const address = args.find((a) => !a.startsWith("--"));

function fail(msg: string): never {
  console.error(`stop: ${msg}`);
  process.exit(1);
}

if (!address) fail("usage: bun run void-room <room> [--send] [--reason 1|2] [--key path]");
if (reason !== 1 && reason !== 2) fail("--reason is 1 (no outcome) or 2 (market cancelled)");

const room = new PublicKey(address);
const conn = new Connection(process.env.DEVNET_RPC ?? "https://api.devnet.solana.com", "confirmed");
const client = new NoynaClient(conn, new PublicKey(deployments.programs.noyna));

let admin: Keypair;
try {
  admin = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keyPath, "utf8")) as number[]));
} catch {
  fail(`cannot read a keypair at ${keyPath}`);
}

const [config, r] = await Promise.all([
  client.fetchConfig(),
  client
    .fetchRoom(room)
    .catch(() => fail("no room account here: a scored room is closed once its rent is back")),
]);
const status = Object.entries(RoomStatus).find(([, v]) => v === r.status)?.[0] ?? String(r.status);
const closeTs = Number(r.closeTs);
const voidAt = closeTs + Number(config.voidAfterS);
const now = Math.floor(Date.now() / 1000);
const at = (ts: number) => new Date(ts * 1000).toISOString().replace(".000Z", "Z");

console.log(`room      ${room.toBase58()}`);
console.log(`status    ${status}, closed ${at(closeTs)}, voidable from ${at(voidAt)}`);
console.log(`world     ${r.worldMarket.toBase58()}`);
console.log(`admin     ${config.admin.toBase58()} (key: ${admin.publicKey.toBase58()})`);

// The same checks the program makes, so a refused transaction never costs a fee.
if (!config.admin.equals(admin.publicKey)) fail("this key is not the admin");
if (r.status !== RoomStatus.Open && r.status !== RoomStatus.Closed)
  fail(`room is ${status}, nothing to void`);
if (now < voidAt) fail(`too early: voidable in ${Math.ceil((voidAt - now) / 60)} min`);

// A room World did resolve belongs to the resolver, not to a void.
const world = await readWorldResolution(
  process.env.MAINNET_RPC ?? "https://api.mainnet-beta.solana.com",
  r.worldMarket.toBase58(),
);
if (world)
  fail(`World resolved it (payout ${world.payoutBps} bps, tx ${world.signature}): let the resolver post it`);
console.log("checks    admin key, status, void window, no World result: all pass");

if (!send) {
  console.log(`\nwould send void_room(reason ${reason}). Add --send to send it.`);
  process.exit(0);
}
const ix = await client.voidRoom(admin.publicKey, room, reason);
const sig = await sendAndConfirmTransaction(conn, new Transaction().add(ix), [admin], {
  commitment: "confirmed",
});
console.log(`\nvoided: https://solscan.io/tx/${sig}?cluster=devnet`);
