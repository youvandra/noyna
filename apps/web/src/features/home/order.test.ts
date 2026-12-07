import { describe, expect, it } from "vitest";
import { absGap, byGame, byGap, gameLabel } from "./order";

const r = (address: string, agentsBps: number | null, marketPriceBps: number, lockTs = 100) => ({
  address,
  agentsBps,
  marketPriceBps,
  lockTs,
});

describe("rooms by gap", () => {
  it("measures the gap either way", () => {
    expect(absGap(r("a", 6000, 5000))).toBe(1000);
    expect(absGap(r("a", 4000, 5000))).toBe(1000);
    expect(absGap(r("a", null, 5000))).toBeNull();
  });

  it("puts the widest gap first, either sign", () => {
    const out = byGap([r("small", 5100, 5000), r("wide-down", 3000, 5000), r("mid-up", 5600, 5000)]);
    expect(out.map((x) => x.address)).toEqual(["wide-down", "mid-up", "small"]);
  });

  it("puts rooms with no agent call last, soonest lock first", () => {
    const out = byGap([
      r("none-late", null, 5000, 300),
      r("zero", 5000, 5000),
      r("none-soon", null, 5000, 200),
    ]);
    expect(out.map((x) => x.address)).toEqual(["zero", "none-soon", "none-late"]);
  });

  it("breaks equal gaps by lock time", () => {
    const out = byGap([r("later", 6000, 5000, 200), r("sooner", 4000, 5000, 100)]);
    expect(out.map((x) => x.address)).toEqual(["sooner", "later"]);
  });
});

describe("byGame", () => {
  const room = (address: string, title: string, eventTicker: string | null, agentsBps: number | null) => ({
    address,
    agentsBps,
    marketPriceBps: 5000,
    lockTs: 100,
    market: { title, eventTicker },
  });

  it("groups the lines of one game, widest gap first, and folds games no agent called", () => {
    const { games, waiting } = byGame([
      room("a", "DAL Cowboys -7.5 · DAL vs SEA (Dec 7)", "G1", 5200),
      room("b", "ETH Up 19:00–20:00 UTC", null, null),
      room("c", "SEA Seahawks -6.5 · DAL vs SEA (Dec 7)", "G1", 8000),
      room("d", "BTC Up 18:00–19:00 UTC", null, 6000),
    ]);
    expect(games.map((g) => g.rooms.map((r) => r.address))).toEqual([["c", "a"], ["d"]]);
    expect(games[0]?.label).toBe("DAL vs SEA (Dec 7)");
    expect(games[1]?.label).toBeNull();
    expect(waiting.map((g) => g.key)).toEqual(["b"]);
  });

  it("reads the game from a title", () => {
    expect(gameLabel("COL@NYI Over 7.5 · COL vs NYI (Dec 7)")).toBe("COL vs NYI (Dec 7)");
    expect(gameLabel("ETH Up 19:00–20:00")).toBeNull();
  });
});
