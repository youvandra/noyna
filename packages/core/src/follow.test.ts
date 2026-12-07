import { describe, expect, it } from "vitest";
import { dayOf, type FollowRoom, FOLLOW_DEFAULTS as o, planCopy } from "./follow";

const now = 1_000_000;
const call = (qBps: number, mBps: number, ts = now - 10) => ({ room: "R", forecaster: "F", ts, qBps, mBps });
const room = (over: Partial<FollowRoom> = {}): FollowRoom => ({
  address: "R",
  kind: "main",
  status: "open",
  lockTs: now + 600,
  marketPriceBps: 4000,
  tradeLinks: true,
  ...over,
});

describe("planCopy", () => {
  it("buys YES under the call minus the edge", () => {
    const p = planCopy(call(6000, 4000), room(), o, now, 0);
    expect(p).toEqual({
      ok: true,
      side: "yes",
      maxPriceBps: 5800,
      stakeMicros: 1_000_000,
      minOutAtomic: 1_724_137n,
    });
  });

  it("buys NO when the call sits below the price", () => {
    const p = planCopy(call(2000, 4000), room(), o, now, 0);
    expect(p).toMatchObject({ ok: true, side: "no", maxPriceBps: 7800 });
  });

  it("says no by default", () => {
    const no = (p: ReturnType<typeof planCopy>) => (p.ok ? "ok" : p.reason);
    expect(no(planCopy(call(6000, 4000), null, o, now, 0))).toBe("room is not open");
    expect(no(planCopy(call(6000, 4000), room({ tradeLinks: false }), o, now, 0))).toMatch(/region/);
    expect(no(planCopy(call(6000, 4000), room({ kind: "control" }), o, now, 0))).toBe("control room");
    expect(no(planCopy(call(6000, 4000), room({ lockTs: now }), o, now, 0))).toMatch(/no longer/);
    expect(no(planCopy(call(6000, 4000), room({ status: "closed" }), o, now, 0))).toMatch(/no longer/);
    expect(no(planCopy(call(6000, 4000, now - 121), room(), o, now, 0))).toBe("call is 121 s old");
    expect(no(planCopy(call(4400, 4000), room(), o, now, 0))).toBe("gap +4.0 pts is under the minimum");
    expect(no(planCopy(call(6000, 4000), room(), o, now, 9_500_000))).toBe("daily cap reached");
    expect(no(planCopy(call(6000, 4000), room({ marketPriceBps: 5900 }), o, now, 0))).toMatch(
      /59¢, above the 58¢/,
    );
  });

  it("copies control rooms only when asked", () => {
    expect(
      planCopy(call(6000, 4000), room({ kind: "control" }), { ...o, controlRooms: true }, now, 0).ok,
    ).toBe(true);
  });

  it("keys the daily cap by UTC day", () => {
    expect(dayOf(1_796_650_000)).toBe("2026-12-07");
  });
});
