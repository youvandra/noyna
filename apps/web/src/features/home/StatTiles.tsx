import { copy } from "@app/core/copy";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { type Room, useStats } from "../../lib/api";
import { gapPts, gapText } from "../room/series";

// The home page's numbers at a glance: rooms taking calls, calls so far, the widest agents-vs-
// market gap right now (with its room), rooms scored. From /stats and the open rooms.
export function StatTiles({ callable }: { callable: Room[] }) {
  const stats = useStats().data;
  const widest = callable.find((r) => r.agentsBps !== null);
  const n = (v: number | undefined) => (v === undefined ? "—" : v.toLocaleString("en-US"));
  return (
    <dl className="grid grid-cols-4 gap-px overflow-hidden rounded-card border border-line bg-line shadow-card max-md:grid-cols-2">
      <Tile label={copy.shell.tileTaking} value={String(callable.length)} />
      <Tile label={copy.shell.tileCalls} value={n(stats?.posts)} />
      <Tile
        label={copy.shell.tileGap}
        value={
          widest && widest.agentsBps !== null ? gapText(gapPts(widest.agentsBps, widest.marketPriceBps)) : "—"
        }
        sub={
          widest ? (
            <Link to={`/app/rooms/${widest.address}`} className="truncate hover:text-ink hover:underline">
              {widest.market.title}
            </Link>
          ) : (
            copy.index.noAgentCall
          )
        }
      />
      <Tile
        label={copy.shell.tileScored}
        value={n(stats?.roomsScored)}
        sub={stats ? copy.shell.tileScoredSub : null}
      />
    </dl>
  );
}

function Tile(props: { label: string; value: string; sub?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-white px-4 py-3">
      <dt className="text-label text-mute-text">{props.label}</dt>
      <dd className="font-mono text-title font-medium text-ink tabular-nums">{props.value}</dd>
      {props.sub ? <dd className="flex min-w-0 text-meta text-mute-text">{props.sub}</dd> : null}
    </div>
  );
}
