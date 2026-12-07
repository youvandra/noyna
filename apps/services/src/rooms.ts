// Opening rooms on devnet for World markets found by discovery, and recording each room's
// source. The open-rooms CLI and the hourly rollover both run `openRooms`.
import { keeper } from "@app/config/constants";
import type { NoynaClient } from "@app/sdk";
import { searchPolymarket } from "@app/venues";
import type { Keypair } from "@solana/web3.js";
import { type Connection, PublicKey } from "@solana/web3.js";
import { lineParts, matchPolymarket } from "./agents/rules";
import { send } from "./chain";
import { type Candidate, type Discovery, type MainGroup, mainCandidate, pickWorldMarket } from "./discover";
import { type RoomEntry, readRegistry, upsert, writeRegistry } from "./registry";

const DAY_S = 86_400;

/** The control asset for a window: rotates through `controlAssets` by the window's UTC hour. */
export function rotationAsset(openTs: number): string {
  const hour = Math.floor(openTs / 3600);
  return keeper.controlAssets[hour % keeper.controlAssets.length] as string;
}

/**
 * Rollover's control pick: windows opening within `controlLeadMaxS`, one per hour (the rotated
 * asset). A window already open counts too, while create_room still takes it.
 */
export function rolloverControl(candidates: Candidate[], nowS: number): Candidate[] {
  return candidates.filter(
    (c) =>
      c.source.type === "spot" &&
      c.source.asset === rotationAsset(c.openTs) &&
      c.openTs - nowS <= keeper.controlLeadMaxS,
  );
}

/** Main rooms still allowed today: `roomsMainPerDay` over a rolling 24 h, at most `mainPerRollover` at once. */
export function mainBudget(registry: RoomEntry[], nowS: number): number {
  const today = registry.filter((e) => e.kind === 1 && e.createdAt > nowS - DAY_S).length;
  return Math.max(0, Math.min(keeper.mainPerRollover, keeper.roomsMainPerDay - today));
}

/**
 * Main games the house agents can read, best first. A spread names the team ("TB Lightning
 * -1.5"), so CrossMarket can find its Polymarket twin and NewsHound its headlines; a total
 * ("COL@NYI Over 7.5") names no team, so no agent reads it and its room stays empty: skipped.
 * Spreads with a Polymarket twin come first, the rest keep their order (soonest close first).
 * `hasTwin` is asked about the first `checks` spreads only, to keep the search calls few.
 */
export async function readableMain(
  groups: MainGroup[],
  nowMs: number,
  hasTwin: (g: MainGroup) => Promise<boolean>,
  checks = 12,
): Promise<MainGroup[]> {
  // Lock is ≥ 15 min before close and T must be ≥ 10 min: skip games ending within 30 min.
  const spreads = groups.filter((g) => g.endMs - nowMs >= 30 * 60_000 && lineParts(g.title) !== null);
  const twins: MainGroup[] = [];
  const rest: MainGroup[] = [];
  for (const [i, g] of spreads.entries()) {
    const twin = i < checks && (await hasTwin(g).catch(() => false));
    (twin ? twins : rest).push(g);
  }
  return [...twins, ...rest];
}

/** CrossMarket's own search and match: true when a room for this game is one it can read. */
export async function polymarketTwin(g: MainGroup): Promise<boolean> {
  const parts = lineParts(g.title);
  if (!parts) return false;
  const found = await searchPolymarket(parts.nickname, 10);
  return matchPolymarket(g.title, Math.floor(g.endMs / 1000), found) !== null;
}

export type OpenOptions = {
  client: NoynaClient;
  keeperKey: Keypair;
  mainnet: Connection;
  found: Discovery;
  control: Candidate[];
  wantControl: number;
  wantMain: number;
  nowMs: number;
  dryRun: boolean;
  log: (msg: string) => void;
  /** Whether a main game has its Polymarket twin (CrossMarket's input); tests pass their own. */
  hasTwin?: (g: MainGroup) => Promise<boolean>;
};

/** Creates the rooms that do not exist yet and returns how many it picked. */
export async function openRooms(o: OpenOptions): Promise<number> {
  const { client, keeperKey, mainnet: conn, nowMs } = o;
  const exists = async (worldMarket: string) =>
    (await client.program.provider.connection.getAccountInfo(client.room(new PublicKey(worldMarket)))) !==
    null;

  const picked: Candidate[] = [];
  for (const c of o.control) {
    if (picked.length >= o.wantControl) break;
    if (!(await exists(c.worldMarket))) picked.push(c);
  }
  let mains = 0;
  const main = o.wantMain > 0 ? await readableMain(o.found.main, nowMs, o.hasTwin ?? polymarketTwin) : [];
  for (const g of main) {
    if (mains >= o.wantMain) break;
    const world = await pickWorldMarket(conn, g);
    if (!world || (await exists(world))) continue;
    picked.push(mainCandidate(g, world, nowMs));
    mains++;
  }

  for (const c of picked) {
    const worldMarket = new PublicKey(c.worldMarket);
    const room = client.room(worldMarket);
    o.log(`${c.title} world ${c.worldMarket} room ${room.toBase58()} m=${c.firstM} ${c.sourceRef}`);
    if (o.dryRun) continue;
    const ix = await client.createRoom(keeperKey.publicKey, {
      worldMarket,
      kind: c.kind,
      priceSource: c.source.type === "kalshi" ? 0 : 1,
      openTs: c.openTs,
      closeTs: c.closeTs,
      mainnetSlot: BigInt(await conn.getSlot()),
      firstM: c.firstM,
      sourceRef: c.sourceRef,
    });
    const sig = await send(client, [ix], keeperKey);
    const onChain = await client.fetchRoom(room);
    // Re-read before writing: the keeper may have recorded an open price meanwhile.
    writeRegistry(
      upsert(readRegistry(), {
        room: room.toBase58(),
        worldMarket: c.worldMarket,
        title: c.title,
        kind: c.kind,
        openTs: c.openTs,
        lockTs: onChain.lockTs.toNumber(),
        closeTs: c.closeTs,
        source: c.source,
        createdAt: Math.floor(Date.now() / 1000),
      }),
    );
    o.log(`  created ${sig}`);
  }
  return picked.length;
}
