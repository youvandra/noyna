// Text as SVG paths for the share images. resvg cannot pick a weight from a variable font, so
// fontkit lays out the glyphs (it reads the same woff2 files the site serves) and the image
// needs no font at all.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import * as fontkit from "fontkit";

type Font = fontkit.Font;
const require = createRequire(import.meta.url);
const load = (path: string) => fontkit.create(readFileSync(path)) as Font;

const grotesk = load(
  require.resolve("@fontsource-variable/host-grotesk/files/host-grotesk-latin-wght-normal.woff2"),
);
const fonts = {
  regular: grotesk.getVariation({ wght: 400 }),
  medium: grotesk.getVariation({ wght: 500 }),
  semibold: grotesk.getVariation({ wght: 600 }),
  mono: load(require.resolve("@fontsource/fragment-mono/files/fragment-mono-latin-400-normal.woff2")),
  serif: load(new URL("../../../web/public/fonts/gambetta-italic-400.woff2", import.meta.url).pathname),
};
export type Face = keyof typeof fonts;

/** Advance width of a line in px. */
export function measure(face: Face, s: string, size: number): number {
  const f = fonts[face];
  return (f.layout(s).advanceWidth * size) / f.unitsPerEm;
}

/** One line as a filled path, its left baseline at (x, y); anchor "end" puts the right edge at x. */
export function line(
  face: Face,
  s: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  anchor: "start" | "end" = "start",
): string {
  const f = fonts[face];
  const run = f.layout(s);
  const k = size / f.unitsPerEm;
  let pen = anchor === "end" ? x - run.advanceWidth * k : x;
  let d = "";
  run.glyphs.forEach((g, i) => {
    const p = run.positions[i];
    if (!p) return;
    d += g.path
      .scale(k, -k)
      .translate(pen + p.xOffset * k, y - p.yOffset * k)
      .toSVG();
    pen += p.xAdvance * k;
  });
  return d ? `<path d="${d}" fill="${fill}"/>` : "";
}

/** Words into at most `max` lines of `width` px; the last line ends in "…" when text is cut. */
export function wrap(face: Face, s: string, size: number, width: number, max: number): string[] {
  const words = s.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (measure(face, next, size) <= width || !cur) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  let last = kept[max - 1] ?? "";
  while (last && measure(face, `${last}…`, size) > width) last = last.replace(/\s*\S+$/, "");
  kept[max - 1] = `${last}…`;
  return kept;
}
