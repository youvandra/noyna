import { describe, expect, it } from "vitest";
import { countOf } from "./copy";
import { sentenceFor } from "./errors";
import { formatCompact, formatUsd, shortId, shortTitle } from "./format";

describe("format", () => {
  it("formats dollars and compact figures", () => {
    expect(formatUsd(1234.5)).toBe("$1,234.50");
    expect(formatCompact(2_160_000)).toBe("2.2M");
  });

  it("shortens long ids and keeps short ones", () => {
    expect(shortId("0x1234567890abcdef1234567890abcdef12345678")).toBe("0x1234…5678");
    expect(shortId("0x12")).toBe("0x12");
  });
});

describe("errors", () => {
  it("falls back to the unknown sentence", () => {
    expect(sentenceFor("TooSoon")).toBe("One call per room every 10 minutes.");
    expect(sentenceFor("SomethingNew")).toBe("Something went wrong. Nothing was sent.");
  });
});

describe("countOf", () => {
  it("uses the singular for one only", () => {
    expect(countOf(1, "room")).toBe("1 room");
    expect(countOf(0, "room")).toBe("0 rooms");
    expect(countOf(3, "room")).toBe("3 rooms");
  });
});

describe("shortTitle", () => {
  it("names the team, the line and the opponent for a spread", () => {
    expect(shortTitle("NJ Devils -2.5 · NJ vs NYR (Dec 7)")).toBe("Devils −2.5 vs NYR");
    expect(shortTitle("SEA Seahawks -6.5 · DAL vs SEA (Dec 7)")).toBe("Seahawks −6.5 vs DAL");
    expect(shortTitle("TB Lightning -1.5 · CBJ vs TB (Dec 7)")).toBe("Lightning −1.5 vs CBJ");
    expect(shortTitle("MON Canadiens -1.5 · FLA vs MTL (Dec 5)")).toBe("Canadiens −1.5 vs FLA");
    expect(shortTitle("MON Canadiens -1.5 · MTL vs FLA (Dec 5)")).toBe("Canadiens −1.5 vs FLA");
  });

  it("shortens totals and leaves other titles alone", () => {
    expect(shortTitle("COL@NYI Over 7.5 · COL vs NYI (Dec 7)")).toBe("COL @ NYI over 7.5");
    expect(shortTitle("ETH Up 16:00–17:00 UTC")).toBe("ETH Up 16:00–17:00 UTC");
    expect(shortTitle("Something else")).toBe("Something else");
  });
});
