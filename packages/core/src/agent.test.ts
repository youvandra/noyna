import { describe, expect, it } from "vitest";
import { agentMessage, listingProblem, nameKey, parseAgentMessage } from "./agent";

const l = {
  program: "P",
  authority: "A",
  name: "Tape Reader",
  homepage: "https://example.com/a",
  ts: 1796640000,
};

describe("agent listing", () => {
  it("round-trips the signed line", () => {
    const s = agentMessage(l);
    expect(s).toBe("noyna:agent:v1|P|A|Tape Reader|https://example.com/a|1796640000");
    expect(parseAgentMessage(s)).toEqual(l);
    expect(parseAgentMessage(agentMessage({ ...l, homepage: "" }))).toEqual({ ...l, homepage: "" });
  });

  it("refuses bad names and links", () => {
    expect(listingProblem("ab", "")).toMatch(/3 to 24/);
    expect(listingProblem(" Quant", "")).toMatch(/3 to 24/);
    expect(listingProblem("a".repeat(25), "")).toMatch(/3 to 24/);
    expect(listingProblem("Two  spaces", "")).toMatch(/3 to 24/);
    expect(listingProblem("Okay", "http://x.com")).toMatch(/https/);
    expect(listingProblem("Okay", "https://x.com/a|b")).toMatch(/https/);
    expect(listingProblem("Okay_1.v2-x", "")).toBeNull();
    expect(parseAgentMessage("noyna:agent:v1|P|A|ab||1")).toBeNull();
    expect(parseAgentMessage("noyna:v1|P|A|Okay||1")).toBeNull();
  });

  it("compares names loosely", () => {
    expect(nameKey("Chain Flow")).toBe(nameKey("chainflow"));
    expect(nameKey("Q-uant")).toBe("quant");
  });
});
