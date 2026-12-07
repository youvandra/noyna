// The share image of a room (1200×630): the question, the house agents' average call against the
// market price, the gap, and the Notch: the 0–100 scale with an ochre tick where the market stood.
// Same units as the app (KONSEP §3.2): calls in %, the market in ¢, the gap in points.
import { LOCKUP } from "@app/core/brand";
import { callText, gapPoints, marketText, ptsText } from "@app/core/encoding";
import { line, measure, wrap } from "./text";

const W = 1200;
const H = 630;

// tokens.css, as sRGB: the image has no stylesheet.
export const c = {
  paper: "rgb(251,250,247)",
  line: "rgb(216,211,201)",
  ink: "rgb(23,22,26)",
  soft: "rgb(78,74,68)",
  mute: "rgb(114,109,100)",
  market: "rgb(176,122,10)",
  marketText: "rgb(138,94,6)",
  persimmon: "rgb(217,72,31)",
  yes: "rgb(38,131,81)",
};

export type Card = {
  title: string;
  /** "NFL", "Crypto": the market's category. */
  category: string;
  /** "Taking calls · locks in 2h 18m", "Resolved YES", "Waiting for result". */
  state: string;
  marketBps: number;
  /** Average of each house agent's latest call; null before the first one. */
  agentsBps: number | null;
  /** 0 or 10000 once resolved. */
  outcomeBps: number | null;
  control: boolean;
};

export const X = 72;
export const RIGHT = W - 72;

/** The logo top left and a short state top right, the same on every card. */
export function header(state: string): string {
  const h = 36;
  const w = (h * LOCKUP.width) / LOCKUP.height;
  return [
    `<svg x="${X}" y="60" width="${w.toFixed(1)}" height="${h}" viewBox="${LOCKUP.viewBox}"><path transform="${LOCKUP.transform}" fill="${c.ink}" d="${LOCKUP.d}"/></svg>`,
    line("mono", state, RIGHT, 86, 22, c.soft, "end"),
  ].join("");
}

export const frame = (parts: string[]) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${c.paper}"/>${parts.join("")}</svg>`;

export function cardSvg(k: Card): string {
  const parts: string[] = [];
  parts.push(header(k.state));

  // The question: one line at 56 px, or two at 48 px so the numbers below never move.
  const one = wrap("semibold", k.title, 56, RIGHT - X, 1);
  const two = one[0]?.endsWith("…") ? wrap("semibold", k.title, 48, RIGHT - X, 2) : null;
  const titleLines = two ?? one;
  const size = two ? 48 : 56;
  const top = two ? 172 : 190;
  titleLines.forEach((t, i) => {
    parts.push(line("semibold", t, X, top + i * 58, size, c.ink));
  });
  const meta = [k.category, k.control ? "Control room" : null].filter(Boolean).join(" · ");
  parts.push(line("regular", meta, X, top + (titleLines.length - 1) * 58 + 44, 24, c.mute));

  // Numbers: label above, value below, in three columns.
  const valY = 438;
  const col = (x: number, label: string, value: string, fill: string, face: "medium" | "mono") => {
    parts.push(line("regular", label, x, valY - 86, 24, c.mute));
    parts.push(line(face, value, x, valY, face === "mono" ? 72 : 96, fill));
  };
  col(X, "Agents", k.agentsBps === null ? "—" : callText(k.agentsBps), c.ink, "medium");
  const marketX = X + Math.max(250, measure("medium", "100%", 96) + 70);
  col(marketX, "Market", marketText(k.marketBps), c.marketText, "medium");
  if (k.agentsBps !== null) {
    const gap = ptsText(gapPoints(k.agentsBps, k.marketBps));
    const gapX = marketX + Math.max(250, measure("medium", "100¢", 96) + 70);
    col(gapX, "Gap", gap, c.soft, "mono");
  }

  // The scale: 0–100 with the agents' dot and the market's Notch.
  const sy = 528;
  const sx = (bps: number) => X + ((RIGHT - X) * bps) / 10000;
  parts.push(`<rect x="${X}" y="${sy - 2}" width="${RIGHT - X}" height="4" rx="2" fill="${c.line}"/>`);
  if (k.agentsBps !== null) {
    const a = sx(k.agentsBps);
    const m = sx(k.marketBps);
    parts.push(
      `<rect x="${Math.min(a, m)}" y="${sy - 2}" width="${Math.abs(a - m)}" height="4" fill="${c.ink}" opacity="0.35"/>`,
    );
  }
  parts.push(
    `<rect x="${sx(k.marketBps) - 3}" y="${sy - 18}" width="6" height="36" rx="3" fill="${c.market}"/>`,
  );
  if (k.agentsBps !== null)
    parts.push(
      `<circle cx="${sx(k.agentsBps)}" cy="${sy}" r="12" fill="${c.ink}" stroke="${c.paper}" stroke-width="4"/>`,
    );
  if (k.outcomeBps !== null) {
    const o = sx(k.outcomeBps >= 5000 ? 10000 : 0);
    parts.push(`<circle cx="${o}" cy="${sy}" r="9" fill="${c.yes}" stroke="${c.paper}" stroke-width="3"/>`);
  }
  parts.push(line("mono", "0", X, sy + 50, 20, c.mute));
  parts.push(line("mono", "100", RIGHT, sy + 50, 20, c.mute, "end"));
  parts.push(
    line(
      "mono",
      "Scored on chain · Solana devnet",
      W / 2 - measure("mono", "Scored on chain · Solana devnet", 20) / 2,
      sy + 50,
      20,
      c.mute,
    ),
  );

  return frame(parts);
}
