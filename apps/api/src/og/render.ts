import { Resvg } from "@resvg/resvg-js";
import { type Card, cardSvg } from "./card";

// PNG of a card. The card's text changes at most once a minute (the lock countdown), so equal
// cards share one render.
const cache = new Map<string, Uint8Array>();
const MAX = 200;

export function cardPng(card: Card): Uint8Array {
  const key = JSON.stringify(card);
  const hit = cache.get(key);
  if (hit) return hit;
  const png = new Resvg(cardSvg(card), { font: { loadSystemFonts: false } }).render().asPng();
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, png);
  return png;
}
