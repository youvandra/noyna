import { copy } from "@app/core/copy";
import { DateDivider } from "../../components/shell/MessageRow";
import { RowsSkeleton } from "../../components/ui/Skeleton";
import { useLatestPosts } from "../../lib/api";
import { agoText, nowS } from "../../lib/time";
import { CallItem } from "./CallItem";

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
          <CallItem
            key={`${p.room}-${p.forecaster}-${p.index}`}
            post={p}
            end={<time dateTime={new Date(p.ts * 1000).toISOString()}>{agoText(p.ts, now)}</time>}
          />
        ))}
      </ol>
    </section>
  );
}
