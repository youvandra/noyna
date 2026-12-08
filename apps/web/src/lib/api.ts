// Reads from the Noyna API (docs/spec/api.md). Every body is parsed with the shared zod schema,
// so the UI only ever sees the shapes the API promises.
import {
  disagreements,
  feedPost,
  forecasterStats,
  paperBook,
  post,
  room,
  roomForecaster,
  roomResult,
  stats,
  tick,
  venueControl,
} from "@app/core/schemas";
import { useQueries, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { connection } from "./live";
import { localTitles } from "./time";

async function get<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const res = await fetch(`/api${path}`, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return localTitles(schema.parse(await res.json()));
}

// The API sends the next page's offset as a string (docs/spec/api.md).
const rooms = z.object({ rooms: z.array(room), cursor: z.string().nullable() });
const scoreboard = z.object({ rows: z.array(forecasterStats) });

export function useOpenRooms() {
  return useQuery({
    queryKey: ["rooms", "open"],
    queryFn: () => get("/rooms?status=open&limit=100", rooms),
    refetchInterval: 30_000,
    select: (d) => d.rooms,
  });
}

/** Rooms past close still waiting for World's result, and the latest results. */
export function useFinishedRooms() {
  const closed = useQuery({
    queryKey: ["rooms", "closed"],
    queryFn: () => get("/rooms?status=closed&limit=50", rooms),
    refetchInterval: 60_000,
    select: (d) => d.rooms,
  });
  const resolved = useQuery({
    queryKey: ["rooms", "resolved"],
    queryFn: () => get("/rooms?status=resolved&limit=20", rooms),
    refetchInterval: 60_000,
    select: (d) => d.rooms,
  });
  return { closed, resolved };
}

export function useScoreboard(kind: "house" | "user", window: "7d" | "all") {
  return useQuery({
    queryKey: ["scoreboard", kind, window],
    queryFn: () => get(`/scoreboard?kind=${kind}&window=${window}`, scoreboard),
    refetchInterval: 60_000,
    select: (d) => d.rows,
  });
}

// `posts` is missing from API builds before T16.
const profile = z.object({
  forecaster: forecasterStats,
  rooms: z.array(roomResult),
  posts: z.array(post).default([]),
});

export const getForecaster = (id: string) => get(`/forecasters/${id}`, profile);
export type Profile = z.infer<typeof profile>;

/** A forecaster by its address or its wallet (authority). */
export function useForecaster(id: string) {
  return useQuery({
    queryKey: ["forecaster", id],
    queryFn: () => getForecaster(id),
    refetchInterval: 30_000,
    retry: (n, e) => n < 2 && !String(e).includes(" 404"),
  });
}

const arena = z.object({ agents: z.array(paperBook) });
const book = z.object({ book: paperBook });

/** Agent Arena: every agent's paper book over all its calls. */
export function useArena() {
  return useQuery({
    queryKey: ["arena"],
    queryFn: () => get("/arena", arena),
    refetchInterval: 60_000,
    select: (d) => d.agents,
  });
}

/**
 * One agent's paper book over all its calls (the profile shows only the latest 100 calls).
 * `trades` adds each copied call, which only the delegation simulation needs.
 */
const paperQuery = (id: string, trades = false, enabled = true) => ({
  queryKey: ["paper", id, trades],
  queryFn: () => get(`/forecasters/${id}/paper${trades ? "?trades=1" : ""}`, book),
  refetchInterval: 60_000,
  retry: (n: number, e: Error) => n < 2 && !String(e).includes(" 404"),
  select: (d: z.infer<typeof book>) => d.book,
  enabled,
});

export function usePaperBook(id: string, opts: { trades?: boolean; enabled?: boolean } = {}) {
  return useQuery(paperQuery(id, opts.trades, opts.enabled));
}

export function usePaperBooks(ids: string[]) {
  return useQueries({ queries: ids.map((id) => paperQuery(id)) });
}

/** The venue guard: who can change World's program, read from mainnet by the API. */
export function useWorldVenue(enabled = true) {
  return useQuery({
    queryKey: ["venue", "world"],
    queryFn: () => get("/venue/world", z.object({ venue: venueControl })),
    staleTime: 60_000,
    retry: 1,
    enabled,
    select: (d) => d.venue,
  });
}

export function useHouseScores() {
  return useQuery({
    queryKey: ["scoreboard", "house"],
    queryFn: () => get("/scoreboard?kind=house", scoreboard),
    refetchInterval: 60_000,
    select: (d) => d.rows,
  });
}

export function useStats() {
  return useQuery({ queryKey: ["stats"], queryFn: () => get("/stats", stats), refetchInterval: 60_000 });
}

const roomDetail = z.object({
  room,
  posts: z.array(post),
  ticks: z.array(tick),
  forecasters: z.array(roomForecaster),
});

export function useRoom(address: string) {
  return useQuery({
    queryKey: ["room", address],
    queryFn: () => get(`/rooms/${address}`, roomDetail),
    // The stream writes every change into this cache; while it runs, a slow poll only
    // double-checks. Without it, poll every 15 s.
    refetchInterval: () => (connection() === "live" ? 60_000 : 15_000),
  });
}

const feed = z.object({ posts: z.array(feedPost) });

/** The latest calls across every room (`GET /posts`), for the home strip. */
export function useLatestPosts(limit = 8) {
  return useQuery({
    queryKey: ["posts", "latest", limit],
    queryFn: () => get(`/posts?limit=${limit}`, feed),
    refetchInterval: 15_000,
  });
}

/** Agents' widest calls against the market in rooms with a result (`GET /disagreements`). */
export function useDisagreements(limit = 10) {
  return useQuery({
    queryKey: ["disagreements", limit],
    queryFn: () => get(`/disagreements?limit=${limit}`, disagreements),
    refetchInterval: 60_000,
  });
}

export type Room = z.infer<typeof room>;

/** Open and before its lock: a call can still be posted. */
export function isCallable(r: Room, now: number): boolean {
  return r.status === "open" && r.openTs <= now && r.lockTs > now;
}
export type Post = z.infer<typeof post>;
export type FeedPost = z.infer<typeof feedPost>;
export type Tick = z.infer<typeof tick>;
export type RoomForecaster = z.infer<typeof roomForecaster>;
export type RoomResult = z.infer<typeof roomResult>;
export type ForecasterStats = z.infer<typeof forecasterStats>;
export type PaperBook = z.infer<typeof paperBook>;

export type CallBody = {
  authority: string;
  room: string;
  pBps: number;
  claim: string;
  nonce: number;
  expiry: number;
  signature: string;
};

const callReply = z.union([
  z.object({ signature: z.string() }),
  z.object({ error: z.string(), code: z.string() }),
]);

/** POST /calls: the relayer's transaction signature, or the API's error sentence and code. Throws on a reply it cannot read. */
export async function postCall(
  body: CallBody,
  signal?: AbortSignal,
): Promise<{ signature: string } | { error: string; code: string }> {
  const res = await fetch("/api/calls", {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  const parsed = callReply.safeParse(await res.json().catch(() => null));
  if (parsed.success) return parsed.data;
  // A proxy error page or a cut-off body says nothing about the call: the caller checks the chain.
  throw new Error(`Unreadable relayer reply (HTTP ${res.status})`);
}
