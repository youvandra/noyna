// The share image of one person's call in one room (1200×630): who called, the question, their
// call against the market price when they made it, the gap, and once the room resolves, the points
// it scored. Same units as the room card: calls in %, the market in ¢, the gap and score in points.
import { points } from "@app/core/copy";
import { callText, gapPoints, marketText, ptsText } from "@app/core/encoding";
import { shortId } from "@app/core/format";
import { c, frame, header, RIGHT, X } from "./card";
import { mark } from "./people";
import { stateOf } from "./room";
import { line, measure, wrap } from "./text";

export type CallCard = {
  name: string | null;
  authority: string;
  kind: "house" | "user";
  title: string;
  category: string;
  state: string;
  /** The person's latest call in the room. */
  qBps: number;
  /** The market price when that call was made. */
  mBps: number;
  /** Points once the room is scored; null before. */
  sE8: number | null;
  outcomeBps: number | null;
};

type RoomIn = Parameters<typeof stateOf>[0];
type PostIn = {
  forecaster: string;
  authority: string;
  kind: "house" | "user";
  name: string | null;
  qBps: number;
  mBps: number;
  sE8: number | null;
};

/** The card for `who`'s latest call (posts in time order), or null when they made none here. */
export function callCardFor(room: RoomIn, posts: PostIn[], who: string, now: number): CallCard | null {
  const mine = posts.filter((p) => p.forecaster === who || p.authority === who);
  const last = mine.at(-1);
  if (!last) return null;
  return {
    name: last.name,
    authority: last.authority,
    kind: last.kind,
    title: room.market.title,
    category: room.market.category,
    state: stateOf(room, now),
    qBps: last.qBps,
    mBps: last.mBps,
    sE8: last.sE8,
    outcomeBps: room.status === "resolved" ? room.outcomeBps : null,
  };
}

const whoOf = (k: CallCard) => k.name ?? shortId(k.authority);

/** "Called 62% · Market 54¢ · +16 pts" for the preview line. */
export function describeCall(k: CallCard): string {
  const parts = [`Called ${callText(k.qBps)}`, `Market ${marketText(k.mBps)}`];
  parts.push(k.sE8 !== null ? points(k.sE8) : k.state);
  return parts.join(" · ");
}

export function callSvg(k: CallCard): string {
  const parts: string[] = [header(k.state)];

  // Who: their mark and name.
  parts.push(mark(k, X, 132, 48));
  parts.push(line("semibold", whoOf(k), X + 64, 168, 32, c.ink));
  parts.push(line("regular", "called", X + 64 + measure("semibold", whoOf(k), 32) + 12, 168, 32, c.mute));

  // The question, one line at 44 px or two at 38 px.
  const one = wrap("semibold", k.title, 44, RIGHT - X, 1);
  const two = one[0]?.endsWith("…") ? wrap("semibold", k.title, 38, RIGHT - X, 2) : null;
  const lines = two ?? one;
  const size = two ? 38 : 44;
  const top = two ? 228 : 238;
  lines.forEach((t, i) => {
    parts.push(line("semibold", t, X, top + i * 44, size, c.ink));
  });
  parts.push(line("regular", k.category, X, top + (lines.length - 1) * 44 + 34, 22, c.mute));

  // Numbers: the call, the market then, the gap, and the score once there is one.
  const valY = 438;
  const col = (
    x: number,
    label: string,
    value: string,
    fill: string,
    face: "medium" | "mono",
    size: number,
  ) => {
    parts.push(line("regular", label, x, valY - 76, 22, c.mute));
    parts.push(line(face, value, x, valY, size, fill));
  };
  col(X, "Call", callText(k.qBps), c.persimmon, "medium", 88);
  const marketX = X + Math.max(230, measure("medium", "100%", 88) + 60);
  col(marketX, "Market then", marketText(k.mBps), c.marketText, "medium", 88);
  const gapX = marketX + Math.max(230, measure("medium", "100¢", 88) + 60);
  const gap = ptsText(gapPoints(k.qBps, k.mBps));
  col(gapX, "Gap", gap, c.soft, "mono", 44);
  if (k.sE8 !== null) {
    const tone = k.sE8 > 0 ? c.yes : k.sE8 < 0 ? c.persimmon : c.soft;
    const score = points(k.sE8);
    // As large as fits with a clear space after the gap, never under the gap's own size.
    const room = RIGHT - (gapX + measure("mono", gap, 44) + 56);
    let size = 60;
    while (size > 44 && measure("mono", score, size) > room) size -= 2;
    parts.push(line("regular", "Scored", RIGHT, valY - 76, 22, c.mute, "end"));
    parts.push(line("mono", score, RIGHT, valY, size, tone, "end"));
  }

  // The scale: 0–100 with the call's dot, the market's Notch and the result.
  const sy = 528;
  const sx = (bps: number) => X + ((RIGHT - X) * bps) / 10000;
  const a = sx(k.qBps);
  const m = sx(k.mBps);
  parts.push(`<rect x="${X}" y="${sy - 2}" width="${RIGHT - X}" height="4" rx="2" fill="${c.line}"/>`);
  parts.push(
    `<rect x="${Math.min(a, m)}" y="${sy - 2}" width="${Math.abs(a - m)}" height="4" fill="${c.persimmon}" opacity="0.45"/>`,
  );
  parts.push(`<rect x="${m - 3}" y="${sy - 18}" width="6" height="36" rx="3" fill="${c.market}"/>`);
  parts.push(
    `<circle cx="${a}" cy="${sy}" r="12" fill="${c.persimmon}" stroke="${c.paper}" stroke-width="4"/>`,
  );
  if (k.outcomeBps !== null) {
    const o = sx(k.outcomeBps >= 5000 ? 10000 : 0);
    parts.push(`<circle cx="${o}" cy="${sy}" r="9" fill="${c.yes}" stroke="${c.paper}" stroke-width="3"/>`);
  }
  parts.push(line("mono", "0", X, sy + 50, 20, c.mute));
  parts.push(line("mono", "100", RIGHT, sy + 50, 20, c.mute, "end"));
  const foot = "Make your call · noyna";
  parts.push(line("mono", foot, (X + RIGHT) / 2 - measure("mono", foot, 20) / 2, sy + 50, 20, c.mute));

  return frame(parts);
}
