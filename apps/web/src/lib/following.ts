import { useSyncExternalStore } from "react";

// Agents you follow (Follow agent, paper). Kept in this browser only: no account, no funds.
// `seenTs` is the newest call of theirs we have already told you about, so a reload never
// repeats an alert and following someone never floods the inbox with their past calls.

export type Followed = { address: string; name: string | null; since: number; seenTs: number };

const KEY = "noyna.following.v1";
const nowS = () => Math.floor(Date.now() / 1000);

function load(): Record<string, Followed> {
  try {
    const v = localStorage.getItem(KEY);
    return v ? (JSON.parse(v) as Record<string, Followed>) : {};
  } catch {
    return {};
  }
}

let state = typeof localStorage === "undefined" ? {} : load();
let list: Followed[] = sorted(state);
const listeners = new Set<() => void>();

function sorted(s: Record<string, Followed>): Followed[] {
  return Object.values(s).sort((a, b) => b.since - a.since);
}

function save(next: Record<string, Followed>) {
  state = next;
  list = sorted(state);
  localStorage.setItem(KEY, JSON.stringify(state));
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    state = load();
    list = sorted(state);
    fn();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function followAgent(address: string, name: string | null, now = nowS()) {
  if (state[address]) return;
  save({ ...state, [address]: { address, name, since: now, seenTs: now } });
}

export function unfollowAgent(address: string) {
  if (!state[address]) return;
  const { [address]: _, ...rest } = state;
  save(rest);
}

/** Move the "already told you" mark forward; never back. */
export function markSeen(address: string, ts: number) {
  const f = state[address];
  if (!f || ts <= f.seenTs) return;
  save({ ...state, [address]: { ...f, seenTs: ts } });
}

const empty: Followed[] = [];
export const useFollowing = () =>
  useSyncExternalStore(
    subscribe,
    () => list,
    () => empty,
  );
export const useIsFollowing = (address: string | undefined) =>
  useSyncExternalStore(
    subscribe,
    () => (address ? address in state : false),
    () => false,
  );
