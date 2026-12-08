// Routes (docs/spec/api.md), mounted under /api where Caddy sends them. Every body is checked
// against its zod schema before it leaves. POST /calls relays Your Call (relay.ts). /og and /page
// give each room its own link preview (og/).

import { createHash } from "node:crypto";
import { ops } from "@app/config/constants";
import { cells } from "@app/core/board";
import { copy } from "@app/core/copy";
import { sentenceFor } from "@app/core/errors";
import { shortId, shortTitle } from "@app/core/format";
import * as schemas from "@app/core/schemas";
import type { Db, LiveEvent } from "@app/db";
import { type Context, Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { listAgent } from "./agents";
import type { CountryOf } from "./geo";
import { callCardFor, callSvg, describeCall } from "./og/call";
import { type Meta, withMeta } from "./og/page";
import { boardSvg, profileSvg } from "./og/people";
import { cardPng, svgPng } from "./og/render";
import { cardFor, describe } from "./og/room";
import * as q from "./queries";
import type { Relayer } from "./relay";
import { ranked, tradeLinksFor } from "./shape";

export type Live = { subscribe(room: string, fn: (e: LiveEvent) => void): () => void };

export type AppDeps = {
  db: Db;
  live: Live;
  now?: () => number;
  version?: string;
  /** null: calls are paused (no relayer key or salt on this host). */
  relayer?: Relayer | null;
  /** Salt of relay_log hashes, for the sybil filter in /stats. */
  relaySalt?: string | null;
  /** Country of a client address (GeoIP). Without it only a CDN country header counts. */
  countryOf?: CountryOf;
  /** Public origin of the site, for absolute preview URLs. */
  siteUrl?: string;
  /** The built app's index.html, or null when there is no build on this host. */
  indexHtml?: () => string | null;
  /** Who controls World's program on mainnet, cached by the caller; null when it cannot be read. */
  worldControl?: () => Promise<schemas.VenueControlRead | null>;
};

const roomsQuery = z.object({
  status: z.enum(["open", "closed", "resolved"]).optional(),
  kind: z.enum(["main", "control"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.coerce.number().int().min(0).default(0),
});
const postsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const scoreboardQuery = z.object({
  kind: z.enum(["house", "user"]).default("house"),
  window: z.enum(["7d", "all"]).default("all"),
});
const address = z.string().min(32).max(44);

export function createApp({
  db,
  live,
  now = () => Math.floor(Date.now() / 1000),
  version = "dev",
  relayer = null,
  relaySalt = null,
  countryOf = () => undefined,
  siteUrl = "http://localhost:5173",
  indexHtml = () => null,
  worldControl = async () => null,
}: AppDeps) {
  const app = new Hono().basePath("/api");
  const ctx = (country: string | undefined): q.Ctx => ({
    db,
    now: now(),
    tradeLinks: tradeLinksFor(country),
  });
  // A CDN in front may name the country; Caddy strips those headers from clients, so on the box
  // the GeoIP lookup of the client address decides.
  const country = (h: (n: string) => string | undefined) =>
    h("cf-ipcountry") ?? h("x-country") ?? countryOf(clientIp(h));

  app.onError((err, c) => {
    console.error(new Date().toISOString(), c.req.method, c.req.path, err.message);
    return c.json({ error: "Something went wrong on our side." }, 500);
  });
  app.notFound((c) => c.json({ error: "Not found." }, 404));

  app.get("/health", async (c) => {
    const h = await q.health(db, now());
    const ok = h.lastTickAgeS !== null && h.lastTickAgeS <= ops.healthMaxTickAgeS;
    c.header("Cache-Control", "no-store");
    return c.json({ ok, ...h, version }, ok ? 200 : 503);
  });

  app.get("/rooms", async (c) => {
    const f = roomsQuery.safeParse(c.req.query());
    if (!f.success) return c.json({ error: "Check the filters." }, 400);
    const out = await q.listRooms(ctx(country(c.req.header.bind(c.req))), {
      ...f.data,
      offset: f.data.cursor,
    });
    return c.json({ rooms: z.array(schemas.room).parse(out.rooms), cursor: out.cursor });
  });

  app.get("/rooms/:id", async (c) => {
    const id = address.safeParse(c.req.param("id"));
    if (!id.success) return c.json({ error: "Not found." }, 404);
    const d = await q.roomDetail(ctx(country(c.req.header.bind(c.req))), id.data);
    if (!d) return c.json({ error: "Not found." }, 404);
    return c.json({
      room: schemas.room.parse(d.room),
      posts: z.array(schemas.post).parse(d.posts),
      ticks: z.array(schemas.tick).parse(d.ticks),
      forecasters: z.array(schemas.roomForecaster).parse(d.forecasters),
    });
  });

  // A room's share image: the question, agents vs market, the gap and the Notch (og/card.ts).
  app.get("/og/rooms/:file", async (c) => {
    const id = address.safeParse(c.req.param("file").replace(/\.png$/, ""));
    if (!id.success) return c.json({ error: "Not found." }, 404);
    const d = await q.roomDetail(ctx(undefined), id.data);
    if (!d) return c.json({ error: "Not found." }, 404);
    const png = cardPng(cardFor(d.room, d.posts, now()));
    c.header("Content-Type", "image/png");
    c.header("Cache-Control", "public, max-age=300");
    return c.body(png as Uint8Array<ArrayBuffer>);
  });

  // A forecaster's share image and the scoreboard's (og/people.ts).
  const png = (c: Context, b: Uint8Array) => {
    c.header("Content-Type", "image/png");
    c.header("Cache-Control", "public, max-age=300");
    return c.body(b as Uint8Array<ArrayBuffer>);
  };
  app.get("/og/forecasters/:file", async (c) => {
    const id = address.safeParse(c.req.param("file").replace(/\.png$/, ""));
    if (!id.success) return c.json({ error: "Not found." }, 404);
    const d = await q.forecasterDetail(ctx(undefined), id.data);
    if (!d) return c.json({ error: "Not found." }, 404);
    return png(
      c,
      svgPng(`f:${JSON.stringify(d.forecaster)}`, () => profileSvg(d.forecaster)),
    );
  });
  // One person's call in a room and its score once resolved (og/call.ts).
  app.get("/og/calls/:room/:file", async (c) => {
    const room = address.safeParse(c.req.param("room"));
    const who = address.safeParse(c.req.param("file").replace(/\.png$/, ""));
    if (!room.success || !who.success) return c.json({ error: "Not found." }, 404);
    const d = await q.roomDetail(ctx(undefined), room.data);
    const card = d ? callCardFor(d.room, d.posts, who.data, now()) : null;
    if (!card) return c.json({ error: "Not found." }, 404);
    return png(
      c,
      svgPng(`c:${JSON.stringify(card)}`, () => callSvg(card)),
    );
  });
  app.get("/og/scores.png", async (c) => {
    const rows = await q.scoreboardRows(db, "house", null, ranked);
    return png(
      c,
      svgPng(`s:${JSON.stringify(rows)}`, () => boardSvg(rows)),
    );
  });

  // index.html with a page's own preview tags, for crawlers (deploy/box/Caddyfile sends only them).
  // The image URL carries a hash of what it shows, so a crawler that caches images sees updates.
  const stamp = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 10);
  const page = (c: Context, meta: Meta | null) => {
    const html = indexHtml();
    if (!html) return c.json({ error: "Not found." }, 404);
    c.header("Cache-Control", "public, max-age=60");
    return c.html(meta ? withMeta(html, meta) : html);
  };
  app.get("/page/rooms/:id", async (c) => {
    const id = address.safeParse(c.req.param("id"));
    const d = id.success ? await q.roomDetail(ctx(undefined), id.data) : null;
    if (!d) return page(c, null);
    // A shared call: /app/rooms/<room>?by=<wallet> previews that person's call, not the room.
    const by = address.safeParse(c.req.query("by"));
    const call = by.success ? callCardFor(d.room, d.posts, by.data, now()) : null;
    if (by.success && call) {
      const who = call.name ?? shortId(call.authority);
      return page(c, {
        title: `${who} on ${shortTitle(call.title)} · Noyna`,
        description: describeCall(call),
        url: `${siteUrl}/app/rooms/${d.room.address}?by=${by.data}`,
        image: `${siteUrl}/api/og/calls/${d.room.address}/${by.data}.png?v=${stamp(call)}`,
        imageAlt: `${who} on ${call.title}: ${describeCall(call)}`,
      });
    }
    const card = cardFor(d.room, d.posts, now());
    return page(c, {
      title: `${card.title} · Noyna`,
      description: describe(card),
      url: `${siteUrl}/app/rooms/${d.room.address}`,
      image: `${siteUrl}/api/og/rooms/${d.room.address}.png?v=${stamp(card)}`,
      imageAlt: `${card.title}: ${describe(card)}`,
    });
  });
  app.get("/page/agents/:id", async (c) => {
    const id = address.safeParse(c.req.param("id"));
    const d = id.success ? await q.forecasterDetail(ctx(undefined), id.data) : null;
    if (!d) return page(c, null);
    const f = d.forecaster;
    const name = f.name ?? shortId(f.authority);
    const line = `${copy.score.main} ${cells.total(f)} · ${cells.record(f)} · ${copy.board.control} ${cells.control(f)}`;
    return page(c, {
      title: `${name} · Noyna`,
      description: line,
      url: `${siteUrl}/app/agents/${c.req.param("id")}`,
      image: `${siteUrl}/api/og/forecasters/${f.address}.png?v=${stamp(f)}`,
      imageAlt: `${name}: ${line}`,
    });
  });
  app.get("/page/scores", async (c) => {
    const rows = await q.scoreboardRows(db, "house", null, ranked);
    const line = rows
      .slice(0, 4)
      .map((f) => `${f.name ?? shortId(f.authority)} ${cells.total(f)}`)
      .join(" · ");
    return page(c, {
      title: `${copy.shell.scores} · Noyna`,
      description: `${copy.board.topic}. ${line}`,
      url: `${siteUrl}/app/scores`,
      image: `${siteUrl}/api/og/scores.png?v=${stamp(rows)}`,
      imageAlt: `${copy.shell.scores}: ${line}`,
    });
  });

  app.get("/rooms/:id/stream", async (c) => {
    const id = address.safeParse(c.req.param("id"));
    if (!id.success) return c.json({ error: "Not found." }, 404);
    const room = id.data;
    const tradeLinks = tradeLinksFor(country(c.req.header.bind(c.req)));
    c.header("X-Accel-Buffering", "no");
    return streamSSE(c, async (stream) => {
      const queue: LiveEvent[] = [];
      let wake: (() => void) | null = null;
      const off = live.subscribe(room, (e) => {
        queue.push(e);
        wake?.();
      });
      // One heartbeat at once: proxies hold the response headers until the first bytes, so
      // without it a client only learns the stream is open after 15 s.
      await stream.writeSSE({ event: "heartbeat", data: String(now()) });
      const beat = setInterval(() => {
        stream.writeSSE({ event: "heartbeat", data: String(now()) }).catch(() => {});
      }, ops.sseHeartbeatS * 1000);
      stream.onAbort(() => {
        off();
        clearInterval(beat);
        wake?.();
      });
      while (!stream.aborted) {
        const e = queue.shift();
        if (!e) {
          await new Promise<void>((r) => {
            wake = r;
          });
          wake = null;
          continue;
        }
        const body = await liveBody(e, tradeLinks);
        if (body !== null) await stream.writeSSE({ event: e.type, data: JSON.stringify(body) });
      }
    });
  });

  /** The body of each live event: tick -> Tick, post -> Post, resolve -> Room, score -> RoomForecaster[]. */
  async function liveBody(e: LiveEvent, tradeLinks: boolean): Promise<unknown> {
    if (e.type === "tick") {
      const v = await q.tickAt(db, e.room, e.ts);
      return v && schemas.tick.parse(v);
    }
    if (e.type === "post") {
      const v = await q.postAt(db, e.tx, e.ix);
      return v && schemas.post.parse(v);
    }
    const d = await q.roomDetail({ db, now: now(), tradeLinks }, e.room);
    if (!d) return null;
    return e.type === "resolve"
      ? schemas.room.parse(d.room)
      : z.array(schemas.roomForecaster).parse(d.forecasters);
  }

  app.get("/posts", async (c) => {
    const f = postsQuery.safeParse(c.req.query());
    if (!f.success) return c.json({ error: "Check the filters." }, 400);
    c.header("Cache-Control", "public, max-age=5");
    return c.json({ posts: z.array(schemas.feedPost).parse(await q.latestPosts(db, f.data.limit)) });
  });

  app.get("/disagreements", async (c) => {
    const f = postsQuery.safeParse(c.req.query());
    if (!f.success) return c.json({ error: "Check the filters." }, 400);
    c.header("Cache-Control", "public, max-age=30");
    return c.json(schemas.disagreements.parse(await q.disagreements(db, f.data.limit)));
  });

  app.get("/forecasters/:id", async (c) => {
    const id = address.safeParse(c.req.param("id"));
    if (!id.success) return c.json({ error: "Not found." }, 404);
    const d = await q.forecasterDetail(ctx(country(c.req.header.bind(c.req))), id.data);
    if (!d) return c.json({ error: "Not found." }, 404);
    return c.json({
      forecaster: schemas.forecasterStats.parse(d.forecaster),
      rooms: z.array(schemas.roomResult).parse(d.rooms),
      posts: z.array(schemas.post).parse(d.posts),
    });
  });

  app.get("/forecasters/:id/paper", async (c) => {
    const id = address.safeParse(c.req.param("id"));
    if (!id.success) return c.json({ error: "Not found." }, 404);
    const [book] = await q.paperBooks(db, [id.data], c.req.query("trades") === "1");
    if (!book) return c.json({ error: "Not found." }, 404);
    return c.json({ book: schemas.paperBook.parse(book) });
  });

  app.get("/arena", async (c) => {
    c.header("Cache-Control", "public, max-age=30");
    const books = await q.paperBooks(db, null);
    return c.json({ agents: z.array(schemas.paperBook).parse(books) });
  });

  app.get("/venue/world", async (c) => {
    const v = await worldControl().catch(() => null);
    if (!v) return c.json({ error: "World could not be read from mainnet just now." }, 503);
    c.header("Cache-Control", "public, max-age=60");
    return c.json({ venue: schemas.venueControl.parse(v) });
  });

  app.get("/scoreboard", async (c) => {
    const f = scoreboardQuery.safeParse(c.req.query());
    if (!f.success) return c.json({ error: "Check the filters." }, 400);
    const since = f.data.window === "7d" ? now() - 7 * 86_400 : null;
    const rows = await q.scoreboardRows(db, f.data.kind, since, ranked);
    return c.json({ rows: z.array(schemas.forecasterStats).parse(rows) });
  });

  app.get("/stats", async (c) => {
    c.header("Cache-Control", "public, max-age=30");
    return c.json(schemas.stats.parse(await q.stats(db, now(), relaySalt)));
  });

  app.get("/agents", async (c) => {
    return c.json({ agents: z.array(schemas.agentListing).parse(await q.agentList(db)) });
  });

  app.post("/agents", async (c) => {
    const r = await listAgent(db, await c.req.json().catch(() => null), now());
    return c.json(r.body, r.status);
  });

  app.post("/calls", async (c) => {
    if (!relayer) return c.json({ error: sentenceFor("Paused"), code: "Paused" }, 503);
    const body = await c.req.json().catch(() => null);
    const ip = clientIp(c.req.header.bind(c.req));
    const r = await relayer.handle(body, ip);
    if ("signature" in r.body) return c.json(r.body, 200);
    return c.json({ error: sentenceFor(r.body.error), code: r.body.error }, r.status);
  });

  return app;
}

/** Caddy sets X-Forwarded-For to the client address; direct hits fall back to a fixed key. */
function clientIp(h: (n: string) => string | undefined): string {
  return h("x-forwarded-for")?.split(",")[0]?.trim() || "direct";
}
