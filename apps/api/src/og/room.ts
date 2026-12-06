// From a room's detail to its share card and its link-preview text.
import { callText, marketText } from "@app/core/encoding";
import type { Card } from "./card";

type RoomIn = {
  address: string;
  kind: "main" | "control";
  status: "open" | "closed" | "resolved" | "void";
  lockTs: number;
  closeTs: number;
  outcomeBps: number | null;
  marketPriceBps: number;
  market: { title: string; category: string };
};
type PostIn = { kind: "house" | "user"; forecaster: string; qBps: number };

/** "2h 18m", "14m", "under a minute". */
export function untilWords(s: number): string {
  if (s < 60) return "under a minute";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

export function stateOf(r: RoomIn, now: number): string {
  if (r.status === "resolved") return (r.outcomeBps ?? 0) >= 5000 ? "Resolved YES" : "Resolved NO";
  if (r.status === "void") return "Void: no result";
  if (r.status === "open" && now < r.lockTs) return `Taking calls · locks in ${untilWords(r.lockTs - now)}`;
  return "Waiting for result";
}

/** Average of each house agent's latest call (posts in time order), or null before any. */
export function agentsAverage(posts: PostIn[]): number | null {
  const latest = new Map<string, number>();
  for (const p of posts) if (p.kind === "house") latest.set(p.forecaster, p.qBps);
  if (!latest.size) return null;
  return Math.round([...latest.values()].reduce((a, b) => a + b, 0) / latest.size);
}

export function cardFor(room: RoomIn, posts: PostIn[], now: number): Card {
  return {
    title: room.market.title,
    category: room.market.category,
    state: stateOf(room, now),
    marketBps: room.marketPriceBps,
    agentsBps: agentsAverage(posts),
    outcomeBps: room.status === "resolved" ? room.outcomeBps : null,
    control: room.kind === "control",
  };
}

/** The preview's one line: "Agents 62% · Market 54¢ · Taking calls · locks in 2h 18m". */
export function describe(card: Card): string {
  const agents = card.agentsBps === null ? "No agent call yet" : `Agents ${callText(card.agentsBps)}`;
  return `${agents} · Market ${marketText(card.marketBps)} · ${card.state}`;
}
