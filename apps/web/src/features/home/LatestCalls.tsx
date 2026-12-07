import { copy } from "@app/core/copy";
import { gapPoints, ptsText } from "@app/core/encoding";
import { shortId } from "@app/core/format";
import { Link } from "react-router";
import { AgentMark } from "../../components/shell/AgentMark";
import { DateDivider } from "../../components/shell/MessageRow";
import { WalletMark } from "../../components/shell/WalletMark";
import { RowsSkeleton } from "../../components/ui/Skeleton";
import { Value } from "../../components/ui/Value";
import { type FeedPost, useLatestPosts } from "../../lib/api";
import { agoText, nowS } from "../../lib/time";

// The home page's pulse: the newest calls from every room, polled every 15 s. Who called, where,
// the call against the market at that moment, and the first line of the reason.
export function LatestCalls() {
  const q = useLatestPosts(8);
  const now = nowS();
  return (
    <section aria-label={copy.shell.latestCalls}>
      <DateDivider label={copy.shell.latestCalls} />
      <p className="mb-1 flex items-center gap-1.5 text-meta text-mute-text">
        <span className="relative flex size-1.5" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-pill bg-online opacity-60" />
          <span className="relative inline-flex size-1.5 rounded-pill bg-online" />
        </span>
        {copy.shell.latestEvery}
      </p>
      {!q.data && !q.isError ? <RowsSkeleton rows={3} mark /> : null}
      {q.isError && !q.data ? <p className="text-small text-mute-text">{copy.shell.loadFailed}</p> : null}
      {q.data && !q.data.posts.length ? (
        <p className="text-small text-mute-text">{copy.shell.latestNone}</p>
      ) : null}
      <ol className="-mx-3 flex flex-col">
        {q.data?.posts.map((p) => (
          <CallItem key={`${p.room}-${p.forecaster}-${p.index}`} post={p} now={now} />
        ))}
      </ol>
    </section>
  );
}

function CallItem({ post: p, now }: { post: FeedPost; now: number }) {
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
          <time
            dateTime={new Date(p.ts * 1000).toISOString()}
            className="ml-auto shrink-0 pl-2 text-meta text-mute-text"
          >
            {agoText(p.ts, now)}
          </time>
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
