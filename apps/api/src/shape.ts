// Database rows -> the response shapes in @app/core/schemas. Pure, so the rules are tested
// without a database.
import { geofence, scoreboard } from "@app/config/constants";
import type { ForecasterStats, Post, Room, RoomForecaster } from "@app/core/schemas";
import { label, meanCi, windows } from "@app/core/significance";
import type { forecasterRooms, forecasters, posts, rooms } from "@app/db";

export type RoomRow = typeof rooms.$inferSelect;
export type PostRow = typeof posts.$inferSelect;
/** A forecaster row, with its outside-agent listing laid over it when it has one (queries.listed). */
export type ForecasterRow = typeof forecasters.$inferSelect & { agent?: boolean; homepage?: string | null };
export type ForecasterRoomRow = typeof forecasterRooms.$inferSelect;

/** Outside the geofence list, with a known country. Phoenix follows it; World too unless `geofence.worldEverywhere`. */
export function tradeLinksFor(country: string | undefined): boolean {
  if (!country) return false;
  return !(geofence.noTradeLinks as readonly string[]).includes(country.toUpperCase());
}

/**
 * World's page for the room's kind of market: crypto for crypto rooms, sports for game rooms.
 * World's event pages use World's own ids (`/event/WX…`), which are not on chain and differ from
 * the Kalshi ticker we mirror, so a link to the event itself would 404.
 */
export function worldUrl(r: Pick<RoomRow, "category">): string {
  const crypto = !r.category || r.category.toLowerCase() === "crypto";
  return `https://world.xyz/markets/${crypto ? "crypto" : "sports"}`;
}

/** The chain says "open" until finalize; past close the room is waiting for its result. */
export function roomStatus(r: Pick<RoomRow, "status" | "closeTs">, now: number): Room["status"] {
  if (r.status === "open" && now >= r.closeTs) return "closed";
  return r.status;
}

export function toRoom(
  r: RoomRow,
  counts: { forecasters: number; posts: number; agentsBps?: number | null },
  now: number,
  inGeofence: boolean,
): Room {
  return {
    address: r.address,
    kind: r.kind,
    status: roomStatus(r, now),
    priceSource: r.priceSource,
    market: {
      worldMarket: r.worldMarket,
      title: r.title ?? "World market",
      category: r.category ?? "Other",
      imageUrl: r.imageUrl,
      eventTicker: r.eventTicker,
      worldUrl: worldUrl(r),
      closeTs: r.closeTs,
    },
    openTs: r.openTs,
    lockTs: r.lockTs,
    closeTs: r.closeTs,
    marketPriceBps: r.lastM,
    marketPriceTs: r.lastMTs,
    agentsBps: counts.agentsBps ?? null,
    outcomeBps: r.outcomeBps,
    forecasters: counts.forecasters,
    posts: counts.posts,
    tradeLinks: geofence.worldEverywhere || inGeofence,
    perpLinks: inGeofence,
  };
}

export function toPost(p: PostRow, name: string | null, sE8: number | null, agent = false): Post {
  return {
    room: p.room,
    forecaster: p.forecaster,
    authority: p.authority,
    kind: p.kind,
    name,
    agent,
    via: p.via,
    ts: p.ts,
    index: p.postIndex,
    pRawBps: p.pRaw,
    qBps: p.qBps,
    qPrevBps: p.qPrev,
    mBps: p.mBps,
    claim: p.claim,
    tx: p.tx,
    sE8,
  };
}

export function toRoomForecaster(fr: ForecasterRoomRow, f: ForecasterRow | undefined): RoomForecaster {
  return {
    forecaster: fr.forecaster,
    name: f?.name ?? null,
    agent: f?.agent ?? false,
    kind: f?.kind ?? "user",
    qBps: fr.lastQ,
    late: fr.late,
    postCount: fr.postCount,
    sE8: fr.scored ? fr.s : null,
  };
}

/** A scored forecaster-room with what the statistics need from its room. */
export type ScoredRow = {
  kind: RoomRow["kind"];
  openTs: number;
  lockTs: number;
  s: number;
  posted: boolean;
  right: boolean;
  eRoom: number | null;
};

/**
 * Scoreboard numbers for one forecaster from its scored rooms. Main rooms carry the score and
 * the label; control rooms (crypto Up) are reported on their own and should sit near zero.
 * `k` = house agents registered (scoring.md).
 */
export function toStats(f: ForecasterRow, rows: ScoredRow[], postCount: number, k: number): ForecasterStats {
  const main = rows.filter((r) => r.kind === "main");
  const control = rows.filter((r) => r.kind === "control");
  const { mean, ci } = meanCi(main.map((r) => r.s));
  const w = windows(main.map((r) => ({ openTs: r.openTs, lockTs: r.lockTs, eRoom: r.eRoom ?? 1 })));
  const controlMean = control.length ? meanCi(control.map((r) => r.s)).mean : null;
  return {
    address: f.address,
    authority: f.authority,
    kind: f.kind,
    name: f.name,
    agent: f.agent ?? false,
    homepage: f.homepage ?? null,
    rooms: main.length,
    roomsPosted: main.filter((r) => r.posted).length,
    roomsRight: main.filter((r) => r.posted && r.right).length,
    posts: postCount,
    scoreSumE8: main.reduce((a, r) => a + r.s, 0),
    meanE8: mean,
    ciE8: ci,
    effectiveWindows: w.count,
    eValue: w.w,
    label: label(w.count, w.w, k, scoreboard.minWindowsForLabel, scoreboard.eValueTarget),
    controlMeanE8: controlMean,
  };
}

/** Users are ranked only after this many scored rooms; houses always. */
export function ranked(s: ForecasterStats): boolean {
  // A listed outside agent shows from its first call, so a new agent can see itself on the board;
  // a name with no calls never does.
  return s.kind === "house" || (s.agent && s.posts > 0) || s.rooms >= scoreboard.minRoomsToRankUser;
}
