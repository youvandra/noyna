import { describe, expect, it } from "vitest";
import vectors from "../../../docs/spec/vectors.json";
import { callPresets, clampCall, stakePreview, stakePts } from "./score";

type Vector = {
  name: string;
  input: { open_ts: number; ticks: unknown[]; posts: number[][]; first_m: number; outcome_bps: number };
  expected: { t: number; s: number };
};

describe("stakePts", () => {
  // Every vector with one call at the open and a flat market is exactly the preview's case.
  const flat = (vectors.vectors as Vector[]).filter(
    (v) =>
      v.input.ticks.length === 0 && v.input.posts.length === 1 && v.input.posts[0]?.[0] === v.input.open_ts,
  );

  it("has flat vectors to check against", () => {
    expect(flat.length).toBeGreaterThan(0);
  });

  for (const v of flat) {
    it(v.name, () => {
      const q = v.input.posts[0]?.[1] ?? 0;
      const pts = stakePts(q, v.input.first_m, v.input.outcome_bps, v.expected.t, v.expected.t);
      // The program stores S × 10⁸ truncated; one point is S × 100.
      expect(pts).toBeCloseTo(v.expected.s / 1e6, 4);
    });
  }

  it("scores 0 for a copy of the price", () => {
    expect(stakePts(5400, 5400, 10_000, 600, 3600)).toBeCloseTo(0, 10);
  });

  it("scales with the time left to the lock", () => {
    const full = stakePts(7000, 5000, 10_000, 2700, 2700);
    expect(stakePts(7000, 5000, 10_000, 900, 2700)).toBeCloseTo(full / 3, 10);
    expect(stakePts(7000, 5000, 10_000, 0, 2700)).toBe(0);
  });

  it("clamps like the program", () => {
    expect(clampCall(0)).toBe(200);
    expect(clampCall(10_000)).toBe(9800);
    expect(stakePts(10_000, 5000, 10_000, 1, 1)).toBeCloseTo(stakePts(9800, 5000, 10_000, 1, 1), 10);
  });

  it("previews both outcomes", () => {
    const p = stakePreview(7000, 5000, 2700, 2700);
    expect(p.yes).toBeCloseTo(16, 6);
    expect(p.no).toBeCloseTo(-24, 6);
  });
});

describe("callPresets", () => {
  it("offers the market, the agents and steps from the draft", () => {
    expect(callPresets(55, 4630, 6120).map((p) => [p.id, p.pct])).toEqual([
      ["market", 46],
      ["agents", 61],
      ["minus10", 45],
      ["minus5", 50],
      ["plus5", 60],
      ["plus10", 65],
    ]);
  });

  it("leaves out the agents before any agent call, and stays inside 2–98%", () => {
    const p = callPresets(95, 9990, null);
    expect(p.map((x) => x.id)).not.toContain("agents");
    expect(p.find((x) => x.id === "market")?.pct).toBe(98);
    expect(p.find((x) => x.id === "plus10")?.pct).toBe(98);
    expect(callPresets(4, 100, null).find((x) => x.id === "minus10")?.pct).toBe(2);
  });
});
