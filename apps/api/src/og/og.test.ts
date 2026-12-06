import { describe, expect, it } from "vitest";
import { cardSvg } from "./card";
import { withMeta } from "./page";
import { cardPng } from "./render";
import { agentsAverage, cardFor, describe as line, stateOf, untilWords } from "./room";

const room = {
  address: "R",
  kind: "main" as const,
  status: "open" as const,
  lockTs: 10_000,
  closeTs: 11_000,
  outcomeBps: null,
  marketPriceBps: 5400,
  market: { title: "JAC@CHI Over 47.5", category: "NFL" },
};

describe("room card", () => {
  it("says where the room is", () => {
    expect(untilWords(8280)).toBe("2h 18m");
    expect(untilWords(30)).toBe("under a minute");
    expect(stateOf(room, 10_000 - 8280)).toBe("Taking calls · locks in 2h 18m");
    expect(stateOf(room, 10_500)).toBe("Waiting for result");
    expect(stateOf({ ...room, status: "resolved", outcomeBps: 10000 }, 12_000)).toBe("Resolved YES");
    expect(stateOf({ ...room, status: "void" }, 12_000)).toBe("Void: no result");
  });

  it("averages each house agent's latest call and skips people", () => {
    const posts = [
      { kind: "house" as const, forecaster: "a", qBps: 5000 },
      { kind: "house" as const, forecaster: "b", qBps: 6000 },
      { kind: "house" as const, forecaster: "a", qBps: 7000 },
      { kind: "user" as const, forecaster: "u", qBps: 100 },
    ];
    expect(agentsAverage(posts)).toBe(6500);
    expect(agentsAverage([])).toBeNull();
  });

  it("describes the card in the app's units", () => {
    const card = cardFor(room, [{ kind: "house", forecaster: "a", qBps: 6200 }], 0);
    expect(line(card)).toBe("Agents 62% · Market 54¢ · Taking calls · locks in 2h 46m");
    expect(line({ ...card, agentsBps: null })).toMatch(/^No agent call yet · Market 54¢/);
  });

  it("draws text as paths and renders a 1200×630 PNG", () => {
    const card = cardFor(room, [{ kind: "house", forecaster: "a", qBps: 6200 }], 0);
    const svg = cardSvg(card);
    expect(svg).not.toContain("<text");
    const png = cardPng(card);
    expect([...png.slice(1, 4)].map((b) => String.fromCharCode(b)).join("")).toBe("PNG");
    const view = new DataView(png.buffer, png.byteOffset);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630]);
  });
});

describe("withMeta", () => {
  const html = `<title>Noyna</title><meta name="description" content="x" />
<meta property="og:title" content="a" /><meta property="og:description" content="b" />
<meta property="og:url" content="c" /><meta property="og:image" content="d" />
<meta property="og:image:alt" content="e" /><meta name="twitter:image" content="f" />`;

  it("fills every preview tag and escapes", () => {
    const out = withMeta(html, {
      title: 'A "quoted" <title>',
      description: "Agents 62%",
      url: "https://s/app/rooms/R",
      image: "https://s/api/og/rooms/R.png?v=1",
      imageAlt: "alt",
    });
    expect(out).toContain("<title>A &quot;quoted&quot; &lt;title&gt;</title>");
    expect(out).toContain('og:image" content="https://s/api/og/rooms/R.png?v=1"');
    expect(out).toContain('twitter:image" content="https://s/api/og/rooms/R.png?v=1"');
    expect(out).toContain('name="description" content="Agents 62%"');
    expect(out).toContain('og:image:alt" content="alt"');
  });
});
