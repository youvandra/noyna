import { useRoom } from "../../lib/api";
import { Sparkline } from "../room/chart/Sparkline";

/**
 * The mini chart beside an open room on the home page, from the room's own ticks and calls. Hidden
 * on phones, where the room title needs the width.
 */
export function RoomSpark({ address, title }: { address: string; title: string }) {
  const d = useRoom(address).data;
  if (!d)
    return (
      <span
        className="block h-7.5 w-22 animate-pulse rounded-thumb bg-paper-shade max-sm:hidden"
        aria-hidden
      />
    );
  // From the room's open: ticks before it are the price while waiting, and would squeeze the window
  // into the right edge. The last earlier tick stays as the starting price.
  const from = d.room.openTs;
  const start = d.ticks.findLastIndex((t) => t.ts <= from);
  const ticks = d.ticks.slice(Math.max(0, start)).map((t) => ({ ts: Math.max(t.ts, from), bps: t.mBps }));
  return (
    <span className="max-sm:hidden">
      <Sparkline
        ticks={ticks}
        calls={d.posts.filter((p) => p.kind === "house").map((p) => ({ ts: p.ts, bps: p.qBps }))}
        label={`${title}: market price and agent calls`}
      />
    </span>
  );
}
