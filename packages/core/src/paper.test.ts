import { describe, expect, it } from "vitest";
import {
  centsText,
  maxDrawdown,
  type PaperRoom,
  paperCurve,
  paperReturn,
  paperSummary,
  paperTrade,
  paperTrades,
  returnText,
  simulateDelegate,
  stakeResultCents,
  usdText,
} from "./paper";

const call = (qBps: number, mBps: number, room = "r") => ({ room, ts: 1, qBps, mBps });
const yes = { status: "resolved" as const, outcomeBps: 10_000 };
const no = { status: "resolved" as const, outcomeBps: 0 };

describe("paper copy-trading", () => {
  it("buys YES at the price when the call sits above it", () => {
    const t = paperTrade(call(6000, 4000), yes);
    expect(t).toMatchObject({ side: "yes", costBps: 4000, status: "won", pnlBps: 6000 });
    expect(paperTrade(call(6000, 4000), no)).toMatchObject({ status: "lost", pnlBps: -4000 });
  });

  it("buys NO when the call sits below it", () => {
    const t = paperTrade(call(2000, 3000), no);
    expect(t).toMatchObject({ side: "no", costBps: 7000, status: "won", pnlBps: 3000 });
    expect(paperTrade(call(2000, 3000), yes)).toMatchObject({ status: "lost", pnlBps: -7000 });
  });

  it("copies nothing when the call equals the price", () => {
    expect(paperTrade(call(5000, 5000), yes)).toMatchObject({ side: null, status: "flat", pnlBps: null });
  });

  it("does not copy a call against a price that has already settled", () => {
    // NO at 0¢ (market 100¢) and YES at 0.5¢ cost under 1¢: no one gets that trade.
    expect(paperTrade(call(8500, 10_000), yes)).toMatchObject({
      side: null,
      status: "settled",
      pnlBps: null,
    });
    expect(paperTrade(call(300, 50), no)).toMatchObject({ side: null, status: "settled" });
    expect(paperTrade(call(9000, 9900), yes)).toMatchObject({ side: "no", costBps: 100, status: "lost" });
  });

  it("keeps unresolved and unknown rooms open, and void rooms out", () => {
    expect(paperTrade(call(6000, 4000), { status: "open", outcomeBps: null }).status).toBe("open");
    expect(paperTrade(call(6000, 4000), { status: "closed", outcomeBps: null }).status).toBe("open");
    expect(paperTrade(call(6000, 4000), null).status).toBe("open");
    expect(paperTrade(call(6000, 4000), { status: "void", outcomeBps: null }).status).toBe("void");
  });

  it("sums settled shares only", () => {
    const rooms = new Map<string, PaperRoom>([
      ["a", yes],
      ["b", no],
      ["v", { status: "void" as const, outcomeBps: null }],
    ]);
    const s = paperSummary(
      paperTrades(
        [call(6000, 4000, "a"), call(6000, 4000, "b"), call(1000, 2000, "c"), call(9000, 1000, "v")],
        rooms,
      ),
    );
    expect(s).toEqual({ trades: 3, settled: 2, won: 1, lost: 1, open: 1, pnlBps: 2000, costBps: 8000 });
    expect(paperReturn(s)).toBe(0.25);
    expect(paperReturn(paperSummary([]))).toBeNull();
  });

  it("formats dollars and returns with a true minus", () => {
    expect(usdText(1234)).toBe("+$0.12");
    expect(usdText(-25_000)).toBe("−$2.50");
    expect(usdText(40)).toBe("$0.00");
    expect(returnText(0.123)).toBe("+12%");
    expect(returnText(-0.5)).toBe("−50%");
  });
});

describe("centsText", () => {
  it("shows one share's result in cents, a decimal only under 1¢", () => {
    expect(centsText(6000)).toBe("+60¢");
    expect(centsText(-3600, false)).toBe("36¢");
    expect(centsText(-20, false)).toBe("0.2¢");
    expect(centsText(-40)).toBe("−0.4¢");
    expect(centsText(0)).toBe("0¢");
    expect(centsText(-749)).toBe("−7¢");
  });
});

describe("paper curve", () => {
  const trades = paperTrades(
    [call(6000, 4000, "a"), call(2000, 3000, "a"), call(6000, 4000, "b"), call(6000, 4000, "c")],
    new Map<string, PaperRoom>([
      ["a", yes],
      ["b", no],
      ["c", { status: "open", outcomeBps: null }],
    ]),
  );

  it("adds every share settled in a room at that room's resolve time", () => {
    const curve = paperCurve(
      trades,
      new Map([
        ["a", 20],
        ["b", 10],
      ]),
    );
    // b: −4000 at 10; a: +6000 − 7000 = −1000 at 20
    expect(curve).toEqual([
      { ts: 10, pnlBps: -4000 },
      { ts: 20, pnlBps: -5000 },
    ]);
    expect(curve.at(-1)?.pnlBps).toBe(paperSummary(trades).pnlBps);
  });

  it("measures the largest fall from a running peak, the start included", () => {
    expect(maxDrawdown([])).toBe(0);
    expect(
      maxDrawdown([
        { ts: 1, pnlBps: 3000 },
        { ts: 2, pnlBps: -1000 },
        { ts: 3, pnlBps: 5000 },
      ]),
    ).toBe(4000);
    expect(maxDrawdown([{ ts: 1, pnlBps: -2000 }])).toBe(2000);
  });

  it("scales each settled call to a dollar stake", () => {
    // YES at 40¢ won 60¢ → $10 buys 25 shares → +$15; NO at 70¢ lost 70¢ → −$10; YES at 40¢ lost → −$10
    expect(stakeResultCents(trades, 10)).toBe(1500 - 1000 - 1000);
  });
});

describe("delegation simulation", () => {
  const t = (ts: number, costBps: number, pnlBps: number | null, settledTs: number | null) => ({
    ts,
    costBps,
    pnlBps,
    settledTs,
  });
  const all = { fromTs: 0, toTs: 1_000 };

  it("stakes up to the per-call limit and pays out at settlement", () => {
    // $5 on YES at 40¢ that wins 60¢: 12.5 shares → +$7.50
    const r = simulateDelegate([t(10, 4000, 6000, 20)], { totalCents: 2000, perCallCents: 500, ...all });
    expect(r).toMatchObject({ placed: 1, skipped: 0, stakedCents: 500, pnlCents: 750, openCents: 0 });
    expect(r.endCents).toBe(2750);
  });

  it("skips calls while the budget is in use, then reuses settled payouts", () => {
    const trades = [t(10, 5000, -5000, 100), t(20, 5000, 5000, 30), t(200, 5000, 5000, 300)];
    const r = simulateDelegate(trades, { totalCents: 500, perCallCents: 500, ...all });
    // call 1 takes the whole budget and loses it; call 2 finds nothing; call 3 finds nothing either
    expect(r).toMatchObject({ placed: 1, skipped: 2, pnlCents: -500, endCents: 0 });
  });

  it("keeps calls outside the window out and counts open stakes at cost", () => {
    const trades = [t(5, 5000, 5000, 6), t(50, 2000, null, null)];
    const r = simulateDelegate(trades, { totalCents: 1000, perCallCents: 300, fromTs: 10, toTs: 100 });
    expect(r).toMatchObject({ placed: 1, stakedCents: 300, openCents: 300, pnlCents: 0, endCents: 1000 });
  });

  it("stops copying once the budget falls the set share below its peak", () => {
    // $10 budget, $2 a call: +$2, then two −$2 losses take it from a $12 peak to $8 (−33%)
    const trades = [
      t(10, 5000, 5000, 11),
      t(20, 5000, -5000, 21),
      t(30, 5000, -5000, 31),
      t(40, 5000, 5000, 41),
    ];
    const limits = { totalCents: 1000, perCallCents: 200, ...all };
    expect(simulateDelegate(trades, limits)).toMatchObject({ placed: 4, halted: 0, stoppedTs: null });
    const r = simulateDelegate(trades, { ...limits, stopLossPct: 30 });
    expect(r).toMatchObject({
      placed: 3,
      halted: 1,
      stoppedTs: 31,
      stoppedBy: "loss",
      pnlCents: -200,
      endCents: 800,
    });
  });

  it("pauses at the venue guard's time and still settles what was placed", () => {
    const trades = [t(10, 5000, 5000, 50), t(20, 5000, 5000, 50), t(30, 5000, 5000, 50)];
    const r = simulateDelegate(trades, { totalCents: 1000, perCallCents: 100, ...all, pauseTs: 15 });
    expect(r).toMatchObject({ placed: 1, halted: 2, stoppedTs: 15, stoppedBy: "venue", pnlCents: 100 });
  });

  it("leaves out calls too close to the price and second calls in a room", () => {
    const trades = [
      { ...t(10, 5000, 5000, 100), room: "a", gapBps: 300 },
      { ...t(20, 5000, 5000, 100), room: "a", gapBps: 1200 },
      { ...t(30, 5000, 5000, 100), room: "b", gapBps: 1500 },
      { ...t(40, 5000, 5000, 100), room: "b", gapBps: 1800 },
    ];
    const limits = { totalCents: 1000, perCallCents: 100, ...all };
    expect(simulateDelegate(trades, { ...limits, minGapBps: 1000 })).toMatchObject({
      placed: 3,
      filtered: 1,
    });
    expect(simulateDelegate(trades, { ...limits, onePerRoom: true })).toMatchObject({
      placed: 2,
      filtered: 2,
    });
    const both = simulateDelegate(trades, { ...limits, minGapBps: 1000, onePerRoom: true });
    expect(both).toMatchObject({ placed: 2, filtered: 2, stakedCents: 200 });
  });
});
