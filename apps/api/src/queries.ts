// Reads behind each route. Rooms from the setup smoke test are left out of every answer.
import { relayer } from "@app/config/constants";
import { current } from "@app/config/deployments";
import {
  maxDrawdown,
  type PaperRoom,
  paperCurve,
  paperSummary,
  paperTrades,
  stakeResultCents,
} from "@app/core/paper";
import type { ForecasterStats, PaperBook, Stats } from "@app/core/schemas";
import { agents, type Db, forecasterRooms, forecasters, posts, rooms, ticks } from "@app/db";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  lt,
  ne,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { type ForecasterRow, type ScoredRow, toPost, toRoom, toRoomForecaster, toStats } from "./shape";

const SMOKE = current.smoke?.room ?? "";
const notSmoke = ne(rooms.address, SMOKE);

/** Rooms and posts on one profile page. */
const PROFILE_LIMIT = 100;

export type Ctx = { db: Db; now: number; tradeLinks: boolean };

type Counts = { forecasters: number; posts: number; agentsBps: number | null };
const NO_COUNTS: Counts = { forecasters: 0, posts: 0, agentsBps: null };

/** Per room: forecasters, posts and the house agents' average call (latest call of each agent). */
async function roomCounts(db: Db, addresses: string[]) {
  if (!addresses.length) return new Map<string, Counts>();
  const f = await db
    .select({ room: forecasterRooms.room, n: count() })
    .from(forecasterRooms)
    .where(inArray(forecasterRooms.room, addresses))
    .groupBy(forecasterRooms.room);
  const p = await db
    .select({ room: posts.room, n: count() })
    .from(posts)
    .where(inArray(posts.room, addresses))
    .groupBy(posts.room);
  const latest = await db
    .selectDistinctOn([posts.room, posts.forecaster], { room: posts.room, q: posts.qBps })
    .from(posts)
    .where(and(inArray(posts.room, addresses), eq(posts.kind, "house")))
    .orderBy(posts.room, posts.forecaster, desc(posts.ts), desc(posts.postIndex));
  const out = new Map<string, Counts>(addresses.map((a) => [a, { ...NO_COUNTS }]));
  for (const r of f) {
    const c = out.get(r.room);
    if (c) c.forecasters = r.n;
  }
  for (const r of p) {
    const c = out.get(r.room);
    if (c) c.posts = r.n;
  }
  const qs = new Map<string, number[]>();
  for (const r of latest) qs.set(r.room, [...(qs.get(r.room) ?? []), r.q]);
  for (const [room, q] of qs) {
    const c = out.get(room);
    if (c) c.agentsBps = Math.round(q.reduce((a, b) => a + b, 0) / q.length);
  }
  return out;
}

export type RoomFilter = {
  status?: "open" | "closed" | "resolved";
  kind?: "main" | "control";
  limit: number;
  offset: number;
};

export async function listRooms({ db, now, tradeLinks }: Ctx, f: RoomFilter) {
  const where: SQL[] = [notSmoke];
  if (f.kind) where.push(eq(rooms.kind, f.kind));
  if (f.status === "open") where.push(eq(rooms.status, "open"), sql`${rooms.closeTs} > ${now}`);
  if (f.status === "closed") where.push(eq(rooms.status, "open"), sql`${rooms.closeTs} <= ${now}`);
  if (f.status === "resolved") where.push(inArray(rooms.status, ["resolved", "void"]));
  const order = f.status === "open" ? [asc(rooms.lockTs)] : [desc(rooms.closeTs)];
  const rows = await db
    .select()
    .from(rooms)
    .where(and(...where))
    .orderBy(...order, asc(rooms.address))
    .limit(f.limit + 1)
    .offset(f.offset);
  const page = rows.slice(0, f.limit);
  const counts = await roomCounts(
    db,
    page.map((r) => r.address),
  );
  return {
    rooms: page.map((r) => toRoom(r, counts.get(r.address) ?? NO_COUNTS, now, tradeLinks)),
    cursor: rows.length > f.limit ? String(f.offset + f.limit) : null,
  };
}

/**
 * Lays outside-agent listings over forecaster rows: a listed wallet takes its listed name and
 * `agent: true`. House agents keep their on-chain names; a house wallet cannot be listed.
 */
async function listed(db: Db, rows: ForecasterRow[]): Promise<ForecasterRow[]> {
  const users = rows.filter((r) => r.kind === "user").map((r) => r.authority);
  if (!users.length) return rows;
  const found = await db.select().from(agents).where(inArray(agents.authority, users));
  const by = new Map(found.map((a) => [a.authority, a]));
  return rows.map((r) => {
    const a = r.kind === "user" ? by.get(r.authority) : undefined;
    return a ? { ...r, name: a.name, agent: true, homepage: a.homepage } : r;
  });
}

async function names(db: Db, addresses: string[]) {
  if (!addresses.length) return new Map<string, ForecasterRow>();
  const rows = await listed(
    db,
    await db.select().from(forecasters).where(inArray(forecasters.address, addresses)),
  );
  return new Map(rows.map((r) => [r.address, r]));
}

/** The latest calls across every room, newest first, each with its room's title and kind. */
export async function latestPosts(db: Db, limit: number) {
  const rows = await db
    .select({ post: posts, title: rooms.title, kind: rooms.kind })
    .from(posts)
    .innerJoin(rooms, eq(rooms.address, posts.room))
    .where(notSmoke)
    .orderBy(desc(posts.ts), desc(posts.postIndex))
    .limit(limit);
  const who = await names(db, [...new Set(rows.map((r) => r.post.forecaster))]);
  return rows.map((r) => {
    const f = who.get(r.post.forecaster);
    return {
      ...toPost(r.post, f?.name ?? null, null, f?.agent ?? false),
      roomTitle: r.title ?? "World market",
      roomKind: r.kind,
    };
  });
}

/** A call this many bps from the market counts as a disagreement in the summary. */
const DISAGREE_BPS = 500;
/**
 * A price within this of 0 or 100 had all but settled (docs/spec/agents.md "settledBps"): a call
 * against it is not a disagreement worth showing, so the list skips it. The summary still counts
 * it, so a late call against a settled price stays on the record.
 */
const SETTLED_BPS = 300;

/**
 * Agents against the market in rooms that have a result: the widest calls (one per agent per
 * room, its widest), and over every agent call at least 5 pts from the market, how many ended
 * closer to the result than the market price was when it was made, main and control apart.
 */
export async function disagreements(db: Db, limit: number) {
  const gap = sql<number>`abs(${posts.qBps} - ${posts.mBps})`;
  const where = and(
    notSmoke,
    eq(rooms.status, "resolved"),
    isNotNull(rooms.outcomeBps),
    or(eq(posts.kind, "house"), inArray(posts.authority, db.select({ a: agents.authority }).from(agents))),
  );
  const open = and(gt(posts.mBps, SETTLED_BPS), lt(posts.mBps, 10_000 - SETTLED_BPS));
  const [rows, sums] = await Promise.all([
    db
      .select({ post: posts, title: rooms.title, kind: rooms.kind, outcome: rooms.outcomeBps })
      .from(posts)
      .innerJoin(rooms, eq(rooms.address, posts.room))
      .where(and(where, open))
      .orderBy(desc(gap), desc(posts.ts))
      .limit(limit * 20),
    db
      .select({
        kind: rooms.kind,
        calls: sql<number>`count(*)::int`,
        closer: sql<number>`count(*) filter (where abs(${posts.qBps} - ${rooms.outcomeBps}) < abs(${posts.mBps} - ${rooms.outcomeBps}))::int`,
      })
      .from(posts)
      .innerJoin(rooms, eq(rooms.address, posts.room))
      .where(and(where, sql`${gap} >= ${DISAGREE_BPS}`))
      .groupBy(rooms.kind),
  ]);
  const tally = (k: "main" | "control") => {
    const t = sums.find((x) => x.kind === k);
    return { calls: t?.calls ?? 0, closer: t?.closer ?? 0 };
  };
  const seen = new Set<string>();
  const widest = rows.filter((r) => {
    const k = `${r.post.forecaster}:${r.post.room}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const top = widest.slice(0, limit);
  const who = await names(db, [...new Set(top.map((r) => r.post.forecaster))]);
  return {
    posts: top.map((r) => {
      const f = who.get(r.post.forecaster);
      return {
        ...toPost(r.post, f?.name ?? null, null, f?.agent ?? false),
        roomTitle: r.title ?? "World market",
        roomKind: r.kind,
        outcomeBps: r.outcome ?? 0,
      };
    }),
    summary: {
      minGapBps: DISAGREE_BPS,
      main: tally("main"),
      control: tally("control"),
    },
  };
}

export async function roomDetail(ctx: Ctx, address: string) {
  const { db, now, tradeLinks } = ctx;
  if (address === SMOKE) return null;
  const [r] = await db.select().from(rooms).where(eq(rooms.address, address));
  if (!r) return null;
  const [p, t, fr, counts] = await Promise.all([
    db.select().from(posts).where(eq(posts.room, address)).orderBy(asc(posts.ts), asc(posts.postIndex)),
    db.select().from(ticks).where(eq(ticks.room, address)).orderBy(asc(ticks.ts)),
    db.select().from(forecasterRooms).where(eq(forecasterRooms.room, address)),
    roomCounts(db, [address]),
  ]);
  const who = await names(db, [...new Set([...fr.map((x) => x.forecaster), ...p.map((x) => x.forecaster)])]);
  const sByForecaster = new Map(fr.filter((x) => x.scored).map((x) => [x.forecaster, x.s]));
  return {
    room: toRoom(r, counts.get(address) ?? NO_COUNTS, now, tradeLinks),
    posts: p.map((x) =>
      toPost(
        x,
        who.get(x.forecaster)?.name ?? null,
        sByForecaster.get(x.forecaster) ?? null,
        who.get(x.forecaster)?.agent ?? false,
      ),
    ),
    ticks: t.map((x) => ({ room: x.room, ts: x.ts, mBps: x.mBps, sourceHash: x.sourceHash, tx: x.tx })),
    forecasters: fr.map((x) => toRoomForecaster(x, who.get(x.forecaster))),
  };
}

async function houseCount(db: Db): Promise<number> {
  const [r] = await db.select({ n: count() }).from(forecasters).where(eq(forecasters.kind, "house"));
  return r?.n ?? 0;
}

async function scoredRows(db: Db, forecaster: string[], sinceTs: number | null) {
  const where = [inArray(forecasterRooms.forecaster, forecaster), eq(forecasterRooms.scored, true), notSmoke];
  if (sinceTs !== null) where.push(gte(rooms.closeTs, sinceTs));
  return db
    .select({
      forecaster: forecasterRooms.forecaster,
      room: rooms,
      s: forecasterRooms.s,
      posted: forecasterRooms.posted,
      right: forecasterRooms.right,
      eRoom: forecasterRooms.eRoom,
      lastQ: forecasterRooms.lastQ,
      late: forecasterRooms.late,
    })
    .from(forecasterRooms)
    .innerJoin(rooms, eq(rooms.address, forecasterRooms.room))
    .where(and(...where))
    .orderBy(desc(rooms.closeTs));
}

const asScored = (r: Awaited<ReturnType<typeof scoredRows>>[number]): ScoredRow => ({
  kind: r.room.kind,
  openTs: r.room.openTs,
  lockTs: r.room.lockTs,
  s: r.s ?? 0,
  posted: r.posted,
  right: r.right ?? false,
  eRoom: r.eRoom,
});

async function postCounts(db: Db, addresses: string[]) {
  if (!addresses.length) return new Map<string, number>();
  const rows = await db
    .select({ f: posts.forecaster, n: count() })
    .from(posts)
    .where(and(inArray(posts.forecaster, addresses), ne(posts.room, SMOKE)))
    .groupBy(posts.forecaster);
  return new Map(rows.map((r) => [r.f, r.n]));
}

/**
 * One forecaster's record: statistics from its scored rooms, then every room it is in (scored or
 * not, newest first, so a fresh call shows before its room resolves) and its latest posts.
 */
export async function forecasterDetail(ctx: Ctx, id: string) {
  const { db, now, tradeLinks } = ctx;
  const [row] = await db
    .select()
    .from(forecasters)
    .where(or(eq(forecasters.address, id), eq(forecasters.authority, id)));
  if (!row) return null;
  const f: ForecasterRow = (await listed(db, [row]))[0] ?? row;
  const [scored, all, own, k, pc] = await Promise.all([
    scoredRows(db, [f.address], null),
    db
      .select({
        room: rooms,
        s: forecasterRooms.s,
        scored: forecasterRooms.scored,
        lastQ: forecasterRooms.lastQ,
        late: forecasterRooms.late,
      })
      .from(forecasterRooms)
      .innerJoin(rooms, eq(rooms.address, forecasterRooms.room))
      .where(and(eq(forecasterRooms.forecaster, f.address), notSmoke))
      .orderBy(desc(rooms.closeTs))
      .limit(PROFILE_LIMIT),
    db
      .select()
      .from(posts)
      .where(and(eq(posts.forecaster, f.address), ne(posts.room, SMOKE)))
      .orderBy(desc(posts.ts), desc(posts.postIndex))
      .limit(PROFILE_LIMIT),
    houseCount(db),
    postCounts(db, [f.address]),
  ]);
  const counts = await roomCounts(db, [
    ...new Set([...all.map((r) => r.room.address), ...own.map((p) => p.room)]),
  ]);
  const sByRoom = new Map(all.filter((r) => r.scored).map((r) => [r.room.address, r.s]));
  return {
    forecaster: toStats(f, scored.map(asScored), pc.get(f.address) ?? 0, k),
    rooms: all.map((r) => ({
      room: toRoom(r.room, counts.get(r.room.address) ?? NO_COUNTS, now, tradeLinks),
      qBps: r.lastQ,
      sE8: r.scored ? r.s : null,
      late: r.late,
    })),
    posts: own.map((p) => toPost(p, f.name, sByRoom.get(p.room) ?? null, f.agent ?? false)),
  };
}

/**
 * `house` is the Agents tab: house agents and listed outside agents, side by side. `user` is the
 * People tab: every other wallet.
 */
export async function scoreboardRows(
  db: Db,
  kind: "house" | "user",
  sinceTs: number | null,
  isRanked: (s: ForecasterStats) => boolean,
) {
  const all = await listed(db, await db.select().from(forecasters));
  const fs = all.filter((f) =>
    kind === "house" ? f.kind === "house" || f.agent : f.kind === "user" && !f.agent,
  );
  const ids = fs.map((f) => f.address);
  const [rows, k, pc] = await Promise.all([
    ids.length ? scoredRows(db, ids, sinceTs) : Promise.resolve([]),
    houseCount(db),
    postCounts(db, ids),
  ]);
  const byF = new Map<string, ScoredRow[]>();
  for (const r of rows) byF.set(r.forecaster, [...(byF.get(r.forecaster) ?? []), asScored(r)]);
  return fs
    .map((f) => toStats(f, byF.get(f.address) ?? [], pc.get(f.address) ?? 0, k))
    .filter(isRanked)
    .sort((a, b) => b.scoreSumE8 - a.scoreSumE8 || b.rooms - a.rooms);
}

/**
 * Outside wallets that pass the sybil filter (api.md): not house, not owner, and none of their
 * relayed calls came from an IP that sent calls for more than `sybilWalletsPerIp` wallets in the
 * same UTC day, and not a wallet our own checks used (deployments `testWallets`). relay_log keeps salted hashes, so the wallet is hashed the same way here.
 */
function outsideFilter(salt: string | null): SQL {
  const tests = current.testWallets ?? [];
  const own = tests.length
    ? sql`f.outside and f.authority not in (${sql.join(
        tests.map((w) => sql`${w}`),
        sql`, `,
      )})`
    : sql`f.outside`;
  if (!salt) return own;
  return sql`${own} and encode(sha256(convert_to(${salt} || ':' || f.authority, 'UTF8')), 'hex') not in (
    select r.authority_hash from relay_log r join (
      select ip_hash, ts / 86400 as d from relay_log where status = 'sent'
      group by 1, 2 having count(distinct authority_hash) > ${relayer.sybilWalletsPerIp}
    ) crowded on crowded.ip_hash = r.ip_hash and crowded.d = r.ts / 86400
    where r.status = 'sent')`;
}

export async function stats(db: Db, now: number, relaySalt: string | null = null): Promise<Stats> {
  const outside = outsideFilter(relaySalt);
  const [row] = await db.execute<{
    outside_wallets: number;
    outside_calls: number;
    rooms_scored: number;
    rooms_open: number;
    posts: number;
    house_posts_scored: number;
    ticks: number;
    control_mean: number | null;
  }>(sql`
    select
      (select count(distinct p.forecaster)::int from posts p join forecasters f on f.address = p.forecaster
         where ${outside} and p.room <> ${SMOKE}) as outside_wallets,
      (select count(*)::int from posts p join forecasters f on f.address = p.forecaster
         where ${outside} and p.room <> ${SMOKE}) as outside_calls,
      (select count(distinct room)::int from forecaster_rooms where scored and room <> ${SMOKE}) as rooms_scored,
      (select count(*)::int from rooms where status = 'open' and close_ts > ${now} and address <> ${SMOKE}) as rooms_open,
      (select count(*)::int from posts where room <> ${SMOKE}) as posts,
      (select count(*)::int from posts p join forecasters f on f.address = p.forecaster
         join forecaster_rooms fr on fr.room = p.room and fr.forecaster = p.forecaster
         where f.kind = 'house' and fr.scored and p.room <> ${SMOKE}) as house_posts_scored,
      (select count(*)::int from ticks where room <> ${SMOKE}) as ticks,
      (select avg(fr.s)::float8 from forecaster_rooms fr join rooms r on r.address = fr.room
         join forecasters f on f.address = fr.forecaster
         where fr.scored and r.kind = 'control' and f.kind = 'house') as control_mean`);
  return {
    asOf: now,
    outsideWallets: row?.outside_wallets ?? 0,
    outsideCalls: row?.outside_calls ?? 0,
    roomsScored: row?.rooms_scored ?? 0,
    roomsOpen: row?.rooms_open ?? 0,
    posts: row?.posts ?? 0,
    housePostsScored: row?.house_posts_scored ?? 0,
    ticks: row?.ticks ?? 0,
    controlMeanE8: row?.control_mean ?? null,
    programId: current.programs.noyna ?? null,
    cluster: current.cluster,
  };
}

export async function health(db: Db, now: number) {
  const [row] = await db.execute<{
    last_tick: number | null;
    last_resolve: number | null;
    slot: number | null;
  }>(sql`
    select (select max(ts) from ticks)::int8 as last_tick,
           (select max(resolved_ts) from rooms)::int8 as last_resolve,
           (select slot from cursor where name = 'program')::int8 as slot`);
  const age = (t: unknown) => (t === null || t === undefined ? null : now - Number(t));
  return {
    slot: row?.slot === null || row?.slot === undefined ? null : Number(row.slot),
    lastTickAgeS: age(row?.last_tick),
    lastResolveAgeS: age(row?.last_resolve),
  };
}

export async function tickAt(db: Db, room: string, ts: number) {
  const [t] = await db
    .select()
    .from(ticks)
    .where(and(eq(ticks.room, room), eq(ticks.ts, ts)));
  return t ? { room: t.room, ts: t.ts, mBps: t.mBps, sourceHash: t.sourceHash, tx: t.tx } : null;
}

export async function postAt(db: Db, tx: string, ix: number) {
  const [p] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.tx, tx), eq(posts.ix, ix)));
  if (!p) return null;
  const who = await names(db, [p.forecaster]);
  return toPost(p, who.get(p.forecaster)?.name ?? null, null, who.get(p.forecaster)?.agent ?? false);
}

export async function agentList(db: Db) {
  return db
    .select({
      authority: agents.authority,
      name: agents.name,
      homepage: agents.homepage,
      listedAt: agents.listedAt,
    })
    .from(agents)
    .orderBy(asc(agents.listedAt));
}

/**
 * Paper books (Follow agent) over every call, not the profile's latest 100: one share per call at
 * the price when it was made (core/paper.ts). `ids` (address or wallet) null means every house agent and listed
 * outside agent, the Agent Arena.
 */
export async function paperBooks(db: Db, ids: string[] | null, withTrades = false): Promise<PaperBook[]> {
  const all = await listed(
    db,
    ids
      ? await db
          .select()
          .from(forecasters)
          .where(or(inArray(forecasters.address, ids), inArray(forecasters.authority, ids)))
      : await db.select().from(forecasters),
  );
  const fs = ids ? all : all.filter((f) => f.kind === "house" || f.agent);
  if (!fs.length) return [];
  const rows = await db
    .select({ post: posts, room: rooms })
    .from(posts)
    .innerJoin(rooms, eq(rooms.address, posts.room))
    .where(
      and(
        notSmoke,
        inArray(
          posts.forecaster,
          fs.map((f) => f.address),
        ),
      ),
    )
    .orderBy(asc(posts.ts), asc(posts.postIndex));
  const scoredRooms = await db
    .select({ forecaster: forecasterRooms.forecaster, s: forecasterRooms.s })
    .from(forecasterRooms)
    .innerJoin(rooms, eq(rooms.address, forecasterRooms.room))
    .where(
      and(
        notSmoke,
        eq(forecasterRooms.scored, true),
        isNotNull(forecasterRooms.lastQ),
        inArray(
          forecasterRooms.forecaster,
          fs.map((f) => f.address),
        ),
      ),
    );
  return fs.map((f) => {
    const mineScored = scoredRooms.filter((r) => r.forecaster === f.address);
    const mine = rows.filter((r) => r.post.forecaster === f.address);
    const byRoom = new Map<string, PaperRoom>();
    const settledAt = new Map<string, number>();
    for (const { room } of mine) {
      byRoom.set(room.address, { status: room.status, outcomeBps: room.outcomeBps });
      if (room.status === "resolved") settledAt.set(room.address, room.resolvedTs ?? room.closeTs);
    }
    const trades = paperTrades(
      mine.map(({ post }) => ({ room: post.room, ts: post.ts, qBps: post.qBps, mBps: post.mBps })),
      byRoom,
    );
    const curve = paperCurve(trades, settledAt);
    const last = mine.at(-1);
    return {
      address: f.address,
      name: f.name,
      kind: f.kind,
      agent: f.agent ?? false,
      summary: paperSummary(trades),
      curve,
      drawdownBps: maxDrawdown(curve),
      beat: { right: mineScored.filter((r) => (r.s ?? 0) > 0).length, rooms: mineScored.length },
      trades: withTrades
        ? trades.flatMap((t) =>
            t.side === null || t.status === "void"
              ? []
              : [
                  {
                    ts: t.ts,
                    costBps: t.costBps,
                    pnlBps: t.pnlBps,
                    settledTs: settledAt.get(t.room) ?? null,
                    room: t.room,
                    gapBps: Math.abs(t.qBps - t.mBps),
                  },
                ],
          )
        : undefined,
      stake10Cents: stakeResultCents(trades, 10),
      latest: last
        ? {
            ...toPost(last.post, f.name, null, f.agent ?? false),
            roomTitle: last.room.title ?? "World market",
            roomKind: last.room.kind,
          }
        : null,
    };
  });
}
