import { describe, expect, it } from "vitest";
import {
  centsText,
  type PaperRoom,
  paperReturn,
  paperSummary,
  paperTrade,
  paperTrades,
  returnText,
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
