import { describe, expect, it } from "vitest";
import { localTitle, localTitles, untilText } from "./time";

describe("untilText", () => {
  it("counts seconds in the last 10 minutes", () => {
    expect(untilText(100 + 581, 100)).toBe("9:41");
    expect(untilText(107, 100)).toBe("0:07");
    expect(untilText(90, 100)).toBe("0:00");
  });

  it("uses minutes and hours before that", () => {
    expect(untilText(100 + 720, 100)).toBe("12m");
    expect(untilText(100 + 6 * 3600 + 720, 100)).toBe("6h 12m");
    expect(untilText(100 + 50 * 3600, 100)).toBe("2d 2h");
  });
});

describe("localTitle", () => {
  const hm = (h: number) => {
    const d = new Date(1_796_650_000 * 1000);
    d.setUTCHours(h, 0, 0, 0);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  };

  it("puts a crypto window in the reader's zone and leaves other titles alone", () => {
    expect(localTitle("SOL Up 17:00–18:00 UTC", 1_796_650_000)).toBe(`SOL Up ${hm(17)}–${hm(18)}`);
    expect(localTitle("NJ Devils -2.5 · NJ vs NYR (Dec 7)")).toBe("NJ Devils -2.5 · NJ vs NYR (Dec 7)");
  });

  it("rewrites titles anywhere in a body", () => {
    const body = { rooms: [{ room: { market: { title: "ETH Up 17:00–18:00 UTC" } } }], roomTitle: "x" };
    const out = localTitles(body);
    expect(out.rooms[0]?.room.market.title).not.toContain("UTC");
    expect(out.roomTitle).toBe("x");
  });
});
