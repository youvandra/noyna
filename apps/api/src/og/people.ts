// Share images for a forecaster's profile and for the scoreboard, in the scoreboard's own format
// (@app/core/board): a number only when there is something to judge, "—" otherwise.

import { scoreboard } from "@app/config/constants";
import { anyDash, cells, DASH } from "@app/core/board";
import { copy } from "@app/core/copy";
import { shortId } from "@app/core/format";
import { agentPath, personPath } from "@app/core/marks";
import type { ForecasterStats } from "@app/core/schemas";
import { c, frame, header, RIGHT, X } from "./card";
import { line, measure } from "./text";

const nameOf = (f: ForecasterStats) => f.name ?? shortId(f.authority);

/** A forecaster's mark: its agent shape, or a ring for a person, in a paper-shade tile. */
export function mark(f: Pick<ForecasterStats, "kind" | "name">, x: number, y: number, size: number): string {
  const path = f.kind === "house" ? agentPath(f.name) : personPath;
  const k = (size * 0.62) / 24;
  const inset = (size - 24 * k) / 2;
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.22}" fill="rgb(243,241,236)"/><path d="${path}" transform="translate(${x + inset} ${y + inset}) scale(${k})" fill="none" stroke="${c.ink}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
}

const e8ToPts = (e8: number) => (e8 / 1e8) * scoreboard.pointsPerUnit;

export function profileSvg(f: ForecasterStats): string {
  const parts: string[] = [
    header(f.kind === "house" ? copy.profile.agent : `${copy.profile.wallet} ${shortId(f.authority)}`),
  ];
  parts.push(mark(f, X, 150, 72));
  parts.push(line("semibold", nameOf(f), X + 96, 208, 64, c.ink));

  // Three numbers.
  const cols: [string, string, "medium" | "regular"][] = [
    [copy.board.total, cells.total(f), "medium"],
    [copy.board.record, cells.record(f), "regular"],
    [copy.board.control, cells.control(f), "regular"],
  ];
  const colX = [X, X + 400, X + 760];
  cols.forEach(([label, value, face], i) => {
    const x = colX[i] ?? X;
    parts.push(line("regular", label, x, 316, 24, c.mute));
    // A dash is the same in every column, however large that column's number would be.
    if (value === DASH) parts.push(line("regular", DASH, x, 390, 44, c.soft));
    else parts.push(line(face, value, x, 390, i === 0 ? 72 : 44, c.ink));
  });

  // The interval: per-room mean with its 95% interval on an axis centred on 0, so whether the
  // record clears zero is visible at a glance. Losses sit left of 0, as large as gains.
  const ay = 506;
  const mid = (X + RIGHT) / 2;
  parts.push(`<rect x="${X}" y="${ay - 2}" width="${RIGHT - X}" height="4" rx="2" fill="${c.line}"/>`);
  parts.push(`<rect x="${mid - 1.5}" y="${ay - 16}" width="3" height="32" rx="1.5" fill="${c.mute}"/>`);
  parts.push(line("mono", "0", mid - measure("mono", "0", 20) / 2, ay + 46, 20, c.mute));
  const judged = f.label !== "insufficient" && f.ciE8 !== null;
  if (judged && f.ciE8) {
    const lo = e8ToPts(f.ciE8[0]);
    const hi = e8ToPts(f.ciE8[1]);
    const mean = e8ToPts(f.meanE8);
    const span = Math.max(1, Math.abs(lo), Math.abs(hi)) * 1.15;
    const sx = (v: number) => mid + ((RIGHT - X) / 2) * (v / span);
    parts.push(
      `<rect x="${sx(lo)}" y="${ay - 6}" width="${Math.max(2, sx(hi) - sx(lo))}" height="12" rx="6" fill="${c.ink}" opacity="0.22"/>`,
    );
    parts.push(
      `<circle cx="${sx(mean)}" cy="${ay}" r="12" fill="${c.ink}" stroke="${c.paper}" stroke-width="4"/>`,
    );
    parts.push(
      line("regular", `${copy.board.perRoom} ${cells.perRoom(f)} ${cells.range(f)}`, X, ay + 46, 22, c.soft),
    );
    parts.push(
      line("regular", cells.status(f), RIGHT, ay + 46, 22, f.label === "holdsUp" ? c.yes : c.soft, "end"),
    );
  } else {
    parts.push(line("regular", copy.board.dash, X, ay + 46, 22, c.soft));
  }
  return frame(parts);
}

/** Up to four rows: mark, name, "Right x of n", main total. */
export function boardSvg(rows: ForecasterStats[]): string {
  const parts: string[] = [header(copy.board.topic)];
  parts.push(line("semibold", copy.shell.scores, X, 196, 64, c.ink));
  parts.push(
    line("regular", copy.shell.agents, X + measure("semibold", copy.shell.scores, 64) + 24, 196, 32, c.mute),
  );
  const top = 256;
  const h = 74;
  parts.push(line("regular", copy.board.record, X + 520, top - 18, 20, c.mute));
  parts.push(line("regular", copy.board.total, RIGHT, top - 18, 20, c.mute, "end"));
  rows.slice(0, 4).forEach((f, i) => {
    const y = top + i * h;
    parts.push(`<rect x="${X}" y="${y}" width="${RIGHT - X}" height="1" fill="${c.line}"/>`);
    parts.push(mark(f, X, y + 17, 44));
    parts.push(line("semibold", nameOf(f), X + 64, y + 52, 32, c.ink));
    parts.push(line("regular", cells.record(f), X + 520, y + 50, 26, c.soft));
    const total = cells.total(f);
    // A dash matches the record column's, not the size of a total.
    if (total === DASH) parts.push(line("regular", DASH, RIGHT, y + 50, 26, c.soft, "end"));
    else parts.push(line("mono", total, RIGHT, y + 52, 34, c.ink, "end"));
  });
  if (anyDash(rows.slice(0, 4)))
    parts.push(line("regular", copy.board.dash, X, top + 4 * h + 38, 20, c.mute));
  return frame(parts);
}
