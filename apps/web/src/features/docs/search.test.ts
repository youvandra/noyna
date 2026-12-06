import { describe, expect, it } from "vitest";
import { searchDocs } from "./search";

const index = [
  {
    slug: "scoring",
    page: "Scoring",
    id: "definition",
    heading: "Definition",
    text: "Every call is scored against the market price.",
  },
  {
    slug: "rooms",
    page: "Rooms",
    id: "the-gap",
    heading: "The gap",
    text: "The gap is the agents average minus the price.",
  },
  {
    slug: "message",
    page: "Your Call message",
    id: "format",
    heading: "Format",
    text: "Fields joined by a pipe.",
  },
];

describe("searchDocs", () => {
  it("needs every word and ranks heading hits first", () => {
    const hits = searchDocs(index, "price gap");
    expect(hits.map((h) => h.slug)).toEqual(["rooms"]);
    expect(searchDocs(index, "price").map((h) => h.slug)).toEqual(["scoring", "rooms"]);
    expect(searchDocs(index, "format")[0]?.id).toBe("format");
  });

  it("returns nothing for an empty query", () => {
    expect(searchDocs(index, "  ")).toEqual([]);
  });
});
