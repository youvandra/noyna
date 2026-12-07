// Rooms index order (T16): the widest gap between the agents' average call and the market first,
// rooms with no agent call yet after them, then the soonest lock.

export type Gappy = { agentsBps: number | null; marketPriceBps: number; lockTs: number; address: string };

/** |agents − market| in basis points, or null before any agent call. */
export function absGap(r: Gappy): number | null {
  return r.agentsBps === null ? null : Math.abs(r.agentsBps - r.marketPriceBps);
}

export function byGap<T extends Gappy>(rooms: T[]): T[] {
  return [...rooms].sort((a, b) => {
    const ga = absGap(a);
    const gb = absGap(b);
    if (ga !== null && gb !== null && ga !== gb) return gb - ga;
    if (ga === null && gb !== null) return 1;
    if (gb === null && ga !== null) return -1;
    return a.lockTs - b.lockTs || a.address.localeCompare(b.address);
  });
}

export type Groupable = Gappy & { market: { title: string; eventTicker: string | null } };
export type Game<T> = { key: string; label: string | null; rooms: T[] };

/** "DAL Cowboys -7.5 · DAL vs SEA (Dec 7)" → "DAL vs SEA (Dec 7)"; null without a game part. */
export function gameLabel(title: string): string | null {
  return title.split(" · ")[1] ?? null;
}

/**
 * Open rooms as games: every line of one game (same World event) in one group, widest gap first
 * inside it, groups ordered by their widest line. A room with no event is a group of its own.
 * `waiting` holds the groups where no line has an agent call yet, folded at the end of the list.
 */
export function byGame<T extends Groupable>(rooms: T[]): { games: Game<T>[]; waiting: Game<T>[] } {
  const groups = new Map<string, T[]>();
  for (const r of byGap(rooms)) {
    const key = r.market.eventTicker ?? r.address;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const all = [...groups].map(([key, list]) => ({
    key,
    label: list.length > 1 ? gameLabel(list[0]?.market.title ?? "") : null,
    rooms: list,
  }));
  const called = (g: Game<T>) => g.rooms.some((r) => r.agentsBps !== null);
  return { games: all.filter(called), waiting: all.filter((g) => !called(g)) };
}
