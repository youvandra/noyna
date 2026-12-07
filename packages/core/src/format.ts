// Number formatting for every surface (site, README generator, video). Figures use tabular numerals in CSS.

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function formatUsd(value: number): string {
  return usd.format(value);
}

export function formatCompact(value: number): string {
  return compact.format(value);
}

/** Shortens 0x addresses and long ids for display: 0x1234…abcd. */
export function shortId(id: string, head = 6, tail = 4): string {
  return id.length <= head + tail + 1 ? id : `${id.slice(0, head)}…${id.slice(-tail)}`;
}

/** World team codes that differ from Kalshi's game titles (World "MON", Kalshi "MTL"). */
const SAME_TEAM: Record<string, string> = { MON: "MTL" };

/**
 * A room title short enough for the 252px side panel, without the date:
 * "NJ Devils -2.5 · NJ vs NYR (Dec 7)" → "Devils −2.5 vs NYR",
 * "COL@NYI Over 7.5 · COL vs NYI (Dec 7)" → "COL @ NYI over 7.5".
 * Anything else (crypto windows) comes back as its first part.
 */
export function shortTitle(title: string): string {
  const [head = title, game = ""] = title.split(" · ");
  const teams = game.match(/^([A-Z]{2,4}) vs ([A-Z]{2,4})\b/);
  const spread = head.match(/^([A-Z]{2,4}) (.+?) ([+-])(\d+(?:\.\d+)?)$/);
  if (spread?.[1] && spread[2] && spread[4] && teams?.[1] && teams[2]) {
    const code = SAME_TEAM[spread[1]] ?? spread[1];
    const other = teams[1] === code ? teams[2] : teams[1];
    return `${spread[2]} ${spread[3] === "-" ? "−" : "+"}${spread[4]} vs ${other}`;
  }
  const total = head.match(/^([A-Z]{2,4})@([A-Z]{2,4}) Over (\d+(?:\.\d+)?)$/);
  if (total?.[1] && total[2] && total[3]) return `${total[1]} @ ${total[2]} over ${total[3]}`;
  return head;
}
