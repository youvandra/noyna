import { scoreboard } from "@app/config/constants";
import { copy, points, pointsRange, rightOf } from "./copy";
import type { ForecasterStats } from "./schemas";

// One score format for the scoreboard, the profile and the side panel (KONSEP §3.2): a number only
// when there is something to judge, "—" otherwise, explained once per page by copy.board.dash.
export const DASH = "—";

const judged = (f: ForecasterStats) => f.label !== "insufficient";

export const cells = {
  record: (f: ForecasterStats) => (f.roomsPosted ? rightOf(f.roomsRight, f.roomsPosted) : DASH),
  total: (f: ForecasterStats) => (f.roomsPosted ? points(f.scoreSumE8) : DASH),
  perRoom: (f: ForecasterStats) => (judged(f) ? points(f.meanE8, 1) : DASH),
  range: (f: ForecasterStats) => (judged(f) ? pointsRange(f.ciE8) : ""),
  status: (f: ForecasterStats) => (judged(f) ? copy.labels[f.label] : DASH),
  control: (f: ForecasterStats) => (f.controlMeanE8 === null ? DASH : points(f.controlMeanE8, 1)),
};

/**
 * How far a record is from being judged: independent windows scored so far, out of the
 * `minWindowsForLabel` the significance test needs. Null once it is judged.
 */
export function progress(f: ForecasterStats): { done: number; of: number } | null {
  if (judged(f)) return null;
  const of = scoreboard.minWindowsForLabel;
  return { done: Math.min(of, Math.floor(f.effectiveWindows)), of };
}

/** True when any number on the page shows as "—", so the one-line explanation is needed. */
export const anyDash = (rows: ForecasterStats[]) =>
  rows.some((f) => !f.roomsPosted || !judged(f) || f.controlMeanE8 === null);

/** "Main +2 pts" for the side panel; "Main —" before the first scored room. */
export const mainScore = (f: ForecasterStats) => `${copy.score.main} ${cells.total(f)}`;
