import { describe, expect, it } from "vitest";
import { compile, slugify, trim } from "./compile";

describe("docs compile", () => {
  it("drops the H1 and omitted sections, but not lines inside code", () => {
    const md =
      "# Title\n\nIntro\n\n## Keep\n\n```\n## not a heading\n```\n\n## Running\n\nops\n\n## After\n\nyes";
    const out = trim(md, ["Running"]);
    expect(out).not.toContain("# Title");
    expect(out).not.toContain("ops");
    expect(out).toContain("## not a heading");
    expect(out).toContain("## After");
  });

  it("gives headings ids, rewrites .md links and wraps tables and code", () => {
    const nav = {
      sections: [
        {
          title: "S",
          items: [
            { slug: "", file: "guide/a.md", title: "A", tldr: "a" },
            { slug: "b", file: "spec/b.md", title: "B", tldr: "b" },
            { href: "/stats", title: "Stats" },
          ],
        },
      ],
    };
    const files: Record<string, string> = {
      "guide/a.md":
        "# A\n\n## The `gap` rule\n\nSee [B](../spec/b.md#x) and [hidden](../spec/llm-budget.md).\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\nx < y\n```",
      "spec/b.md": "# B\n\n## Same\n\n## Same",
    };
    const { docs, index } = compile(nav, (f) => files[f] ?? "");
    const a = docs.pages[0];
    expect(a?.headings).toEqual([{ id: "the-gap-rule", text: "The gap rule", depth: 2 }]);
    expect(a?.html).toContain('href="/docs/b#x"');
    expect(a?.html).toContain("https://github.com/youvandra/noyna/blob/main/docs/spec/llm-budget.md");
    expect(a?.html).toContain('<div class="doc-table">');
    expect(a?.html).toContain("x &lt; y");
    expect(docs.pages[1]?.headings.map((h) => h.id)).toEqual(["same", "same-1"]);
    expect(docs.sections[0]?.items.map((i) => i.href)).toEqual(["/docs", "/docs/b", "/stats"]);
    expect(index.find((e) => e.id === "the-gap-rule")?.text).toContain("See B");
  });

  it("slugifies", () => {
    expect(slugify('`Config` · seeds `[b"config"]`')).toBe("config-seeds-bconfig");
  });
});
