import { copy } from "@app/core/copy";
import { gapPoints, ptsText } from "@app/core/encoding";
import { shortId } from "@app/core/format";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { AgentMark } from "../../components/shell/AgentMark";
import { WalletMark } from "../../components/shell/WalletMark";
import { Value } from "../../components/ui/Value";
import type { FeedPost } from "../../lib/api";

/**
 * One call in a cross-room list: who, in which room, the call ▸ the market then, the gap, and the
 * reason. `end` sits top right (a time, a result); `badge` follows the numbers (a verdict).
 */
export function CallItem({ post: p, end, badge }: { post: FeedPost; end?: ReactNode; badge?: ReactNode }) {
  const rule = p.claim.startsWith("Rule:");
  return (
    <li className="flex gap-3 rounded-card px-3 py-1.5 transition-colors duration-150 hover:bg-wash-soft">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-item">
        {p.kind === "house" ? (
          <AgentMark name={p.name} size={28} />
        ) : (
          <WalletMark id={p.authority} size={28} />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-1.5 text-small">
          <Link
            to={`/app/agents/${p.forecaster}`}
            className="shrink-0 font-semibold text-ink hover:underline"
          >
            {p.name ?? shortId(p.authority)}
          </Link>
          <span className="shrink-0 text-mute-text">{copy.shell.latestIn}</span>
          <Link to={`/app/rooms/${p.room}`} className="truncate text-ink-soft hover:underline">
            {p.roomTitle}
          </Link>
          {end ? <span className="ml-auto shrink-0 pl-2 text-meta text-mute-text">{end}</span> : null}
        </span>
        <span className="flex min-w-0 items-baseline gap-1.5 text-meta text-mute-text">
          <Value
            kind="call"
            bps={p.qBps}
            voice={p.kind === "house" ? "agent" : "person"}
            className="font-medium"
          />
          <span aria-hidden>▸</span>
          <span className="sr-only">{copy.room.market}</span>
          <Value kind="market" bps={p.mBps} />
          <span aria-hidden>·</span>
          <span className="shrink-0 font-mono">{ptsText(gapPoints(p.qBps, p.mBps))}</span>
          {badge}
          {p.claim ? (
            <span
              className={`truncate ${rule ? "font-mono" : "font-serif text-ink-soft italic"}`}
              title={p.claim}
            >
              {rule ? p.claim : `“${p.claim}”`}
            </span>
          ) : null}
        </span>
      </span>
    </li>
  );
}
