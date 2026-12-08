import { copy } from "@app/core/copy";
import { ArrowUpRight } from "lucide-react";
import type { Room } from "../../lib/api";

// "Find it on World" opens World's sports or crypto page, where the user finds the game and trades
// with their own wallet. World's event ids are not on chain, so we cannot link the event itself.
// Shown in every region while geofence.worldEverywhere is on; World's own site applies its terms.
export function TradeLinks(props: { room: Room }) {
  const r = props.room;
  if (!r.tradeLinks) {
    return <p className="mt-3 text-small text-mute-text">{copy.room.notInRegion}</p>;
  }
  return <VenueLinks url={r.market.worldUrl} label={copy.openInWorld} />;
}

/** One link to a venue's own page, in a new tab. */
export function VenueLinks(props: { url: string; label: string }) {
  return (
    <div className="mt-3 flex flex-col gap-2">
      <a
        href={props.url}
        target="_blank"
        rel="noreferrer"
        className="flex items-center justify-center gap-1 rounded-button bg-ink px-3 py-2 text-nav font-medium text-white transition-colors duration-150 hover:bg-ink-soft"
      >
        {props.label} <ArrowUpRight size={15} aria-hidden />
      </a>
    </div>
  );
}
