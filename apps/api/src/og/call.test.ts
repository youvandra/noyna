import { describe, expect, it } from "vitest";
import { callCardFor, callSvg, describeCall } from "./call";
import { svgPng } from "./render";

const room = {
  address: "R",
  kind: "main" as const,
  status: "open" as const,
  lockTs: 10_000,
  closeTs: 11_000,
  outcomeBps: null,
  marketPriceBps: 5400,
  market: { title: "NJ Devils -2.5 · NJ vs NYR (Dec 7)", category: "NHL" },
};
const post = (qBps: number, mBps: number, sE8: number | null = null) => ({
  forecaster: "F",
  authority: "W1234567890abcdefghij",
  kind: "user" as const,
  name: null,
  qBps,
  mBps,
  sE8,
});

describe("call card", () => {
  it("takes the person's latest call and the market when they made it", () => {
    const k = callCardFor(room, [post(5000, 4800), post(6200, 5400)], "F", 0);
    expect(k?.qBps).toBe(6200);
    expect(k && describeCall(k)).toBe("Called 62% · Market 54¢ · Taking calls · locks in 2h 46m");
    expect(callCardFor(room, [post(6200, 5400)], "W1234567890abcdefghij", 0)).not.toBeNull();
    expect(callCardFor(room, [post(6200, 5400)], "someone else", 0)).toBeNull();
  });

  it("shows the score once the room resolves", () => {
    const done = { ...room, status: "resolved" as const, outcomeBps: 10000 };
    const k = callCardFor(done, [post(6200, 5400, 16_000_000)], "F", 20_000);
    expect(k && describeCall(k)).toBe("Called 62% · Market 54¢ · +16 pts");
  });

  it("renders a 1200×630 PNG with text as paths", () => {
    const k = callCardFor(room, [post(6200, 5400)], "F", 0);
    if (!k) throw new Error("no card");
    expect(callSvg(k)).not.toContain("<text");
    const png = svgPng("test-call", () => callSvg(k));
    const view = new DataView(png.buffer, png.byteOffset);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630]);
  });
});
