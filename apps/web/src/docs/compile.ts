import { Marked, type Tokens } from "marked";

// Docs compile at build time (KONSEP §7): docs/nav.json plus the markdown it names become HTML,
// headings and a search index, so no markdown parser ships to the browser. Runs in Node only,
// from the Vite plugin in vite.config.ts and from the tests.

type NavItem =
  | { slug: string; file: string; title: string; tldr: string; omit?: string[] }
  | { href: string; title: string };
export type Nav = { sections: { title: string; items: NavItem[] }[] };

type Heading = { id: string; text: string; depth: 2 | 3 };
export type Page = { slug: string; title: string; tldr: string; html: string; headings: Heading[] };
export type Entry = { slug: string; page: string; id: string; heading: string; text: string };
export type Docs = {
  sections: { title: string; items: { title: string; href: string }[] }[];
  pages: Page[];
};

/** Where a markdown file that is not in the nav lives, so a link to it still goes somewhere. */
const REPO = "https://github.com/youvandra/noyna/blob/main/docs/";

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

const pageHref = (slug: string) => (slug ? `/docs/${slug}` : "/docs");

/** Drops the H1 (the nav gives the title) and every "## X" section named in omit. */
export function trim(md: string, omit: string[] = []): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let skip = false;
  let fence = false;
  for (const line of lines) {
    if (/^(```|~~~)/.test(line)) fence = !fence;
    if (!fence && /^# /.test(line)) continue;
    if (!fence && /^## /.test(line)) skip = omit.includes(line.slice(3).trim());
    if (!skip) out.push(line);
  }
  return out.join("\n").trim();
}

/** A relative .md link, resolved against the file it sits in: "telegram.md#caps" from spec/api.md. */
function resolveLink(href: string, from: string, files: Map<string, string>): string {
  if (/^[a-z]+:|^\/|^#/.test(href)) return href;
  const [path = "", hash] = href.split("#");
  if (!path.endsWith(".md")) return href;
  const dir = from.split("/").slice(0, -1);
  for (const part of path.split("/")) {
    if (part === "..") dir.pop();
    else if (part !== ".") dir.push(part);
  }
  const file = dir.join("/");
  const slug = files.get(file);
  const base = slug === undefined ? `${REPO}${file}` : pageHref(slug);
  return hash ? `${base}#${hash}` : base;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Plain text of inline markdown, for heading ids, the outline and search. */
const plain = (s: string) =>
  s
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, "$1");

export function compile(nav: Nav, read: (file: string) => string): { docs: Docs; index: Entry[] } {
  const items = nav.sections
    .flatMap((s) => s.items)
    .filter((i): i is Extract<NavItem, { file: string }> => "file" in i);
  const files = new Map(items.map((i) => [i.file, i.slug]));
  const pages: Page[] = [];
  const index: Entry[] = [];

  for (const item of items) {
    const md = trim(read(item.file), item.omit);
    const headings: Heading[] = [];
    const seen = new Map<string, number>();
    const idFor = (text: string) => {
      const base = slugify(text) || "section";
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      return n ? `${base}-${n}` : base;
    };
    const marked = new Marked({ gfm: true });
    marked.use({
      walkTokens(t) {
        if (t.type === "link")
          (t as Tokens.Link).href = resolveLink((t as Tokens.Link).href, item.file, files);
      },
      renderer: {
        heading(t) {
          const text = this.parser.parseInline(t.tokens);
          if (t.depth !== 2 && t.depth !== 3) return `<h${t.depth}>${text}</h${t.depth}>\n`;
          const id = idFor(plain(t.text));
          headings.push({ id, text: plain(t.text), depth: t.depth });
          return `<h${t.depth} id="${id}"><a class="doc-anchor" href="#${id}" aria-label="Link to this section">#</a>${text}</h${t.depth}>\n`;
        },
        code(t) {
          return `<div class="doc-code"><pre><code>${escapeHtml(t.text)}</code></pre></div>\n`;
        },
        table(t) {
          // Default table markup, wrapped so a wide table scrolls on its own.
          const head = t.header.map((c) => `<th>${this.parser.parseInline(c.tokens)}</th>`).join("");
          const body = t.rows
            .map((r) => `<tr>${r.map((c) => `<td>${this.parser.parseInline(c.tokens)}</td>`).join("")}</tr>`)
            .join("");
          return `<div class="doc-table"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>\n`;
        },
        link(t) {
          const text = this.parser.parseInline(t.tokens);
          const external = /^https?:/.test(t.href);
          const attrs = external ? ' target="_blank" rel="noreferrer"' : "";
          return `<a href="${escapeHtml(t.href)}"${attrs}>${text}</a>`;
        },
      },
    });
    const html = marked.parse(md, { async: false });
    pages.push({ slug: item.slug, title: item.title, tldr: item.tldr, html, headings });

    // Search: one entry per section, its text without markdown.
    let current = { id: "", heading: item.title };
    let buf: string[] = [];
    const flush = () => {
      const text = plain(buf.join(" "))
        .replace(/[#|>*`-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      index.push({ slug: item.slug, page: item.title, id: current.id, heading: current.heading, text });
      buf = [];
    };
    let h = 0;
    for (const line of md.split("\n")) {
      const m = /^(##|###) (.*)/.exec(line);
      if (m) {
        flush();
        current = { id: headings[h]?.id ?? "", heading: plain(m[2] ?? "") };
        h++;
      } else buf.push(line);
    }
    flush();
  }

  const sections = nav.sections.map((s) => ({
    title: s.title,
    items: s.items.map((i) => ({ title: i.title, href: "file" in i ? pageHref(i.slug) : i.href })),
  }));
  return { docs: { sections, pages }, index };
}
