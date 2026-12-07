import { describe, expect, it } from "vitest";
import { resolveLine } from "./resolveLine";

const room = { status: "closed" as const, closeTs: 1000, outcomeBps: null };

describe("resolveLine", () => {
  it("counts down to the close, then waits, then says late", () => {
    expect(resolveLine({ ...room, status: "open" }, 1000 - 581)).toBe("Resolves in 9:41");
    expect(resolveLine(room, 1000)).toBe("Waiting for World's result");
    expect(resolveLine(room, 1000 + 21_599)).toBe("Waiting for World's result");
    expect(resolveLine(room, 1000 + 21_600)).toBe("Late: World has no result yet");
  });

  it("names the result once there is one", () => {
    expect(resolveLine({ ...room, status: "resolved", outcomeBps: 10000 }, 0)).toBe("Resolved YES");
    expect(resolveLine({ ...room, status: "resolved", outcomeBps: 0 }, 0)).toBe("Resolved NO");
    expect(resolveLine({ ...room, status: "void" }, 0)).toMatch(/Void/);
  });
});
