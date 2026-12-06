import type { Entry } from "../../docs/compile";

export type Hit = Entry & { snippet: string };

/** Every word must appear in the page title, the heading or the text; title and heading hits rank first. */
export function searchDocs(index: Entry[], query: string, limit = 8): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits: { hit: Hit; rank: number }[] = [];
  for (const e of index) {
    const head = `${e.page} ${e.heading}`.toLowerCase();
    const text = e.text.toLowerCase();
    if (!words.every((w) => head.includes(w) || text.includes(w))) continue;
    const rank = words.reduce((n, w) => n + (head.includes(w) ? 10 : 0) + (text.includes(w) ? 1 : 0), 0);
    hits.push({ hit: { ...e, snippet: snippet(e.text, words) }, rank });
  }
  return hits
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)
    .map((h) => h.hit);
}

/** About 120 characters of text around the first word found. */
function snippet(text: string, words: string[]): string {
  const lower = text.toLowerCase();
  const at = Math.min(...words.map((w) => lower.indexOf(w)).filter((i) => i >= 0), text.length);
  const start = Math.max(0, at - 40);
  const out = text.slice(start, start + 120);
  return `${start ? "…" : ""}${out}${start + 120 < text.length ? "…" : ""}`;
}
