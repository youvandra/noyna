// Shapes every API response and request must match (docs/spec/api.md). The API validates before sending;
// the app parses on receipt. Probabilities are basis points (0..10000); times are unix seconds.

import { z } from "zod";

const address = z.string().min(32).max(44);
const bps = z.number().int().min(0).max(10_000);
const unix = z.number().int();

export const roomKind = z.enum(["main", "control"]);
export const roomStatus = z.enum(["open", "closed", "resolved", "void"]);
export const priceSource = z.enum(["kalshi", "pyth"]);
export const forecasterKind = z.enum(["house", "user"]);

export const marketCard = z.object({
  worldMarket: address,
  title: z.string(),
  category: z.string(),
  imageUrl: z.string().url().nullable(),
  eventTicker: z.string().nullable(),
  worldUrl: z.string().url(),
  closeTs: unix,
});

export const room = z.object({
  address,
  kind: roomKind,
  status: roomStatus,
  priceSource,
  market: marketCard,
  openTs: unix,
  lockTs: unix,
  closeTs: unix,
  marketPriceBps: bps,
  marketPriceTs: unix,
  /** Average of each house agent's latest call in this room; null before any agent call. Missing from
   * API builds before T16, read as null. */
  agentsBps: bps.nullable().default(null),
  outcomeBps: bps.nullable(),
  forecasters: z.number().int().nonnegative(),
  posts: z.number().int().nonnegative(),
  /** World and Solflare links. */
  tradeLinks: z.boolean(),
  /** Phoenix links, hidden where Phoenix does not offer trading. */
  perpLinks: z.boolean(),
});

export const tick = z.object({
  room: address,
  ts: unix,
  mBps: bps,
  sourceHash: z.string().length(64),
  tx: z.string(),
});

export const post = z.object({
  room: address,
  forecaster: address,
  authority: address,
  kind: forecasterKind,
  name: z.string().nullable(),
  agent: z.boolean().default(false),
  via: z.enum(["direct", "signed"]),
  ts: unix,
  index: z.number().int().nonnegative(),
  pRawBps: bps,
  qBps: bps,
  qPrevBps: bps,
  mBps: bps,
  claim: z.string(),
  tx: z.string(),
  sE8: z.number().int().nullable(),
});

/** A post in the latest-calls feed (`GET /posts`): the post plus the room it was made in. */
export const feedPost = post.extend({
  roomTitle: z.string(),
  roomKind: roomKind,
});

/** One agent's copied-call book (`GET /arena`, `GET /forecasters/:id/paper`): every call, one share each. */
export const paperBook = z.object({
  address,
  name: z.string().nullable(),
  kind: forecasterKind,
  agent: z.boolean(),
  summary: z.object({
    trades: z.number().int().nonnegative(),
    settled: z.number().int().nonnegative(),
    won: z.number().int().nonnegative(),
    lost: z.number().int().nonnegative(),
    open: z.number().int().nonnegative(),
    pnlBps: z.number().int(),
    costBps: z.number().int().nonnegative(),
  }),
  /** Cumulative P&L after each room settled, bps of $1. */
  curve: z.array(z.object({ ts: unix, pnlBps: z.number().int() })),
  drawdownBps: z.number().int().nonnegative(),
  /** Scored rooms with a call, main and control alike, and how many scored above 0 (beat the price). */
  beat: z.object({ right: z.number().int().nonnegative(), rooms: z.number().int().nonnegative() }),
  /**
   * Each copied call, oldest first, for the delegation simulation (core simulateDelegate). Only
   * on `GET /forecasters/:id/paper?trades=1`; summaries and the Arena leave it out.
   */
  trades: z
    .array(
      z.object({
        ts: unix,
        costBps: z.number().int().nonnegative(),
        pnlBps: z.number().int().nullable(),
        settledTs: unix.nullable(),
        room: z.string(),
        /** |call − price| when it was made, bps of $1. */
        gapBps: z.number().int().nonnegative(),
      }),
    )
    .optional(),
  /** What $10 on each settled call would have made, cents. */
  stake10Cents: z.number().int(),
  latest: feedPost.nullable(),
});

const tally = z.object({ calls: z.number().int().nonnegative(), closer: z.number().int().nonnegative() });

/** `GET /disagreements`: agents' widest calls against the market in rooms with a result. */
export const disagreements = z.object({
  posts: z.array(feedPost.extend({ outcomeBps: bps })),
  summary: z.object({
    minGapBps: bps,
    main: tally,
    control: tally,
  }),
});

export const scoreLabel = z.enum(["insufficient", "notSignificant", "holdsUp"]);

export const forecasterStats = z.object({
  address,
  authority: address,
  kind: forecasterKind,
  name: z.string().nullable(),
  /** A wallet that listed itself as an outside agent (bring-your-agent.md). */
  agent: z.boolean().default(false),
  homepage: z.string().nullable().default(null),
  rooms: z.number().int().nonnegative(),
  roomsPosted: z.number().int().nonnegative(),
  roomsRight: z.number().int().nonnegative(),
  posts: z.number().int().nonnegative(),
  scoreSumE8: z.number().int(),
  meanE8: z.number(),
  ciE8: z.tuple([z.number(), z.number()]).nullable(),
  effectiveWindows: z.number().nonnegative(),
  eValue: z.number().nonnegative(),
  label: scoreLabel,
  controlMeanE8: z.number().nullable(),
});

export const roomForecaster = z.object({
  forecaster: address,
  name: z.string().nullable(),
  agent: z.boolean().default(false),
  kind: forecasterKind,
  qBps: bps.nullable(),
  late: z.boolean(),
  postCount: z.number().int().nonnegative(),
  sE8: z.number().int().nullable(),
});

export const roomResult = z.object({
  room,
  qBps: bps.nullable(),
  sE8: z.number().int().nullable(),
  late: z.boolean(),
});

export const stats = z.object({
  asOf: unix,
  outsideWallets: z.number().int().nonnegative(),
  outsideCalls: z.number().int().nonnegative(),
  roomsScored: z.number().int().nonnegative(),
  roomsOpen: z.number().int().nonnegative(),
  posts: z.number().int().nonnegative(),
  /** House posts in forecaster-rooms already scored: the gap badge reads "Unproven" below 30. */
  housePostsScored: z.number().int().nonnegative(),
  ticks: z.number().int().nonnegative(),
  controlMeanE8: z.number().nullable(),
  programId: address.nullable(),
  cluster: z.enum(["devnet", "mainnet-beta"]),
});

/** POST /agents: the signed listing line (`@app/core/agent`) and its base58 signature. */
export const agentRequest = z.object({
  message: z.string().max(400),
  signature: z.string().min(64).max(100),
});

export const agentListing = z.object({
  authority: address,
  name: z.string(),
  homepage: z.string().nullable(),
  listedAt: unix,
});

export const callRequest = z.object({
  authority: address,
  room: address,
  pBps: bps,
  claim: z.string().refine((s) => new TextEncoder().encode(s).length <= 140, "Keep the reason to 140 bytes."),
  nonce: z.number().int().positive(),
  expiry: unix,
  signature: z.string().min(64).max(100),
});

export type MarketCard = z.infer<typeof marketCard>;
export type Room = z.infer<typeof room>;
export type Tick = z.infer<typeof tick>;
export type Post = z.infer<typeof post>;
export type FeedPost = z.infer<typeof feedPost>;
export type Disagreements = z.infer<typeof disagreements>;
export type ForecasterStats = z.infer<typeof forecasterStats>;
export type AgentListingOut = z.infer<typeof agentListing>;
export type RoomForecaster = z.infer<typeof roomForecaster>;
export type RoomResult = z.infer<typeof roomResult>;
export type Stats = z.infer<typeof stats>;
export type PaperBook = z.infer<typeof paperBook>;
export type CallRequest = z.infer<typeof callRequest>;

/** Who can change a venue's program, read from mainnet (`GET /venue/world`, the venue guard). */
export const venueControl = z.object({
  program: z.string(),
  kind: z.enum(["immutable", "multisig", "key", "unknown"]),
  authority: z.string().nullable(),
  multisig: z.string().nullable(),
  threshold: z.number().int().nullable(),
  members: z.number().int().nullable(),
  timelockSecs: z.number().int().nullable(),
  txIndex: z.number().int().nullable(),
  deploySlot: z.number().int(),
  deployTs: unix.nullable(),
  /** When Noyna read it, unix s. */
  readTs: unix,
});
export type VenueControlRead = z.infer<typeof venueControl>;
