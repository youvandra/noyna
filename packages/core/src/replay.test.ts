import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { replay, scoreFrom } from "./replay";

type Vector = {
  name: string;
  input: {
    open_ts: number;
    close_ts: number;
    created_ts: number;
    first_m: number;
    ticks: [number, number][];
    posts: [number, number][];
    outcome_bps: number;
  };
  expected: { lock_ts: number; t: number; c1: number; c2: number; d1: number; d2: number; s: number };
};

const { vectors } = JSON.parse(
  readFileSync(resolve(__dirname, "../../../docs/spec/vectors.json"), "utf8"),
) as { vectors: Vector[] };

describe("replay", () => {
  it.each(vectors.map((v) => [v.name, v] as const))("%s", (_, v) => {
    const i = v.input;
    const out = replay(
      { openTs: i.open_ts, closeTs: i.close_ts, createdTs: i.created_ts, firstM: i.first_m, ticks: i.ticks },
      i.posts,
      i.outcome_bps,
    );
    const e = v.expected;
    expect(out.lockTs).toBe(e.lock_ts);
    expect([out.t, out.c1, out.c2, out.d1, out.d2, out.s]).toEqual(
      [e.t, e.c1, e.c2, e.d1, e.d2, e.s].map((n) => BigInt(n)),
    );
    expect(scoreFrom(out.d1, out.d2, out.t, i.outcome_bps)).toBe(out.s);
  });
});
