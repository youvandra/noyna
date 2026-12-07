import { describe, expect, it } from "vitest";
import type { MainGroup } from "./discover";
import { readableMain } from "./rooms";

const now = 1_000_000_000;
const game = (title: string, hours = 5): MainGroup => ({
  ticker: title,
  title,
  midBps: 4000,
  endMs: now + hours * 3_600_000,
  worldMarkets: ["W"],
});

describe("readableMain", () => {
  const groups = [
    game("COL@NYI Over 7.5 · COL vs NYI (Dec 7)", 1),
    game("TB Buccaneers -1.5 · CBJ vs TB (Dec 7)", 2),
    game("DET Red Wings -2.5 · DET vs BOS (Dec 7)", 3),
    game("CAR Hurricanes -2.5 · TOR vs CAR (Dec 7)", 0.25),
  ];

  it("skips totals and games ending within 30 min, twins first", async () => {
    const twins = new Set(["DET Red Wings -2.5 · DET vs BOS (Dec 7)"]);
    const out = await readableMain(groups, now, async (g) => twins.has(g.title));
    expect(out.map((g) => g.title)).toEqual([
      "DET Red Wings -2.5 · DET vs BOS (Dec 7)",
      "TB Buccaneers -1.5 · CBJ vs TB (Dec 7)",
    ]);
  });

  it("treats a failed search as no twin, and asks about the first few only", async () => {
    const asked: string[] = [];
    const out = await readableMain(
      groups,
      now,
      async (g) => {
        asked.push(g.title);
        throw new Error("429");
      },
      1,
    );
    expect(asked).toEqual(["TB Buccaneers -1.5 · CBJ vs TB (Dec 7)"]);
    expect(out).toHaveLength(2);
  });
});
