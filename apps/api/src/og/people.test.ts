import type { ForecasterStats } from "@app/core/schemas";
import { describe, expect, it } from "vitest";
import { boardSvg, profileSvg } from "./people";
import { svgPng } from "./render";

const f: ForecasterStats = {
  address: "Dpr5MRNktAR5fD7pVWwXL4dc37V9UkFV1E3KvYYiqKZs",
  authority: "AsxoZCzgNBZaozhbU1LYLHPVujcD3JcMStGb4yJP6ixw",
  kind: "house",
  agent: false,
  homepage: null,
  name: "CrossMarket",
  rooms: 6,
  roomsPosted: 4,
  roomsRight: 1,
  posts: 8,
  scoreSumE8: -565171,
  meanE8: -94195,
  ciE8: [-327131, 138741],
  effectiveWindows: 1,
  eValue: 1,
  label: "insufficient",
  controlMeanE8: 0,
};

const size = (png: Uint8Array) => {
  const v = new DataView(png.buffer, png.byteOffset);
  return [v.getUint32(16), v.getUint32(20)];
};

describe("people cards", () => {
  it("draws a profile with no interval before it can be judged, and one after", () => {
    const early = profileSvg(f);
    const judged = profileSvg({ ...f, label: "holdsUp", ciE8: [2_100_000, 16_400_000], meanE8: 9_000_000 });
    expect(early).not.toContain("<text");
    // The judged card adds the interval bar and the mean dot.
    expect(judged.match(/<circle/g)?.length ?? 0).toBe(1);
    expect(early.match(/<circle/g)?.length ?? 0).toBe(0);
    expect(size(svgPng("t:p", () => judged))).toEqual([1200, 630]);
  });

  it("draws at most four scoreboard rows", () => {
    const rows = Array.from({ length: 6 }, (_, i) => ({ ...f, address: `a${i}`, name: `A${i}` }));
    const svg = boardSvg(rows);
    expect(svg.match(/<rect x="72" y="\d+" width="1056" height="1"/g)?.length).toBe(4);
    expect(size(svgPng("t:b", () => svg))).toEqual([1200, 630]);
  });
});
