import { Resvg } from "@resvg/resvg-js";
import { type Card, cardSvg } from "./card";

// PNG of a card. The card's text changes at most once a minute (the lock countdown), so equal
// cards share one render.
const cache = new Map<string, Uint8Array>();
const MAX = 200;

export const cardPng = (card: Card) => svgPng(JSON.stringify(card), () => cardSvg(card));

/** PNG of an SVG, cached under `key` (the data it was drawn from). */
export function svgPng(key: string, svg: () => string): Uint8Array {
  const hit = cache.get(key);
  if (hit) return hit;
  const png = new Resvg(svg(), { font: { loadSystemFonts: false } }).render().asPng();
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, png);
  return png;
}
