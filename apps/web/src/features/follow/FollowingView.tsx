import { copy } from "@app/core/copy";
import { shortId } from "@app/core/format";
import { type PaperSummary, paperSummary } from "@app/core/paper";
import { Star } from "lucide-react";
import { Link } from "react-router";
import { PanelButton } from "../../components/shell/AppShell";
import { ChannelBar } from "../../components/shell/ChannelBar";
import { DateDivider } from "../../components/shell/MessageRow";
import { ButtonLink } from "../../components/ui/Button";
import { RowsSkeleton } from "../../components/ui/Skeleton";
import { Value } from "../../components/ui/Value";
import { useArena, usePaperBooks } from "../../lib/api";
import { clock, nowS } from "../../lib/time";
import { AgentLine, paperRows, type Row } from "./AgentLine";
import { PaperCells, TradeText } from "./paper";
import { useAgentProfiles, useFollowed } from "./useFollowed";

// Following (Follow agent, paper): every agent you follow with what copying all of their calls
// would have made, then their latest calls side by side with the copied trade behind each. With
// no one followed yet, the house agents with the same numbers, each one Follow away.

export function FollowingView() {
  const all = useFollowed();
  const loaded = all.flatMap(({ followed, q }) =>
    q.data ? [{ followed, p: q.data, rows: paperRows(q.data) }] : [],
  );
  // Agents' totals come from the shared Arena answer; people you follow from their own book.
  const arena = useArena();
  const byAddress = new Map((arena.data ?? []).map((b) => [b.address, b.summary]));
  const others = arena.data
    ? all.map(({ followed }) => followed.address).filter((a) => !byAddress.has(a))
    : [];
  const books = usePaperBooks(others);
  // Every call when each book has answered; until then the calls on screen.
  const ready = !!arena.data && books.every((b) => b.data);
  const total: PaperSummary = ready
    ? sumSummaries(
        all.flatMap(({ followed }) => {
          const s =
            byAddress.get(followed.address) ??
            books.find((b) => b.data?.address === followed.address)?.data?.summary;
          return s ? [s] : [];
        }),
      )
    : paperSummary(loaded.flatMap((a) => a.rows.map((r) => r.trade)));
  const feed = loaded
    .flatMap((a) => a.rows)
    .sort((x, y) => y.post.ts - x.post.ts || y.post.index - x.post.index)
    .slice(0, 40);
  const waiting = all.some(({ q }) => !q.data && !q.isError);
  return (
    <>
      <ChannelBar
        menu={<PanelButton />}
        lead={<Star size={20} strokeWidth={1.6} className="text-ink-mute" aria-hidden />}
        title={copy.follow.title}
        topic={copy.follow.topic}
      />
      <div className="flex max-w-200 flex-col px-9 pt-6 pb-16 max-sm:px-4">
        {all.length === 0 ? (
          <Suggestions />
        ) : (
          <>
            <PaperCells s={total} />
            <p className="mt-2 text-meta text-mute-text">{copy.follow.how}</p>
            <DateDivider label={`${all.length} ${all.length === 1 ? "agent" : "agents"}`} />
            <ul className="-mx-3 flex flex-col">
              {all.map(({ followed, q }) => (
                <li key={followed.address}>
                  <AgentLine address={followed.address} name={followed.name} q={q} />
                </li>
              ))}
            </ul>
            <DateDivider label={copy.follow.calls} />
            {waiting && !feed.length ? <RowsSkeleton rows={3} /> : null}
            {!waiting && !feed.length ? (
              <p className="text-small text-mute-text">{copy.follow.noTrades}</p>
            ) : null}
            <ol className="-mx-3 flex flex-col">
              {feed.map((r) => (
                <li key={`${r.post.tx}:${r.post.index}`}>
                  <FeedLine r={r} />
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </>
  );
}

/** Nothing followed yet: the house agents, what copying each would have made, Follow beside it. */
function Suggestions() {
  const agents = useAgentProfiles();
  return (
    <div className="flex flex-col gap-2 py-4">
      <p className="text-body text-ink-soft">{copy.follow.none}</p>
      <p className="text-meta text-mute-text">{copy.follow.how}</p>
      <ul className="-mx-3 mt-2 flex flex-col">
        {agents.map(({ followed, q }) => (
          <li key={followed.address}>
            <AgentLine address={followed.address} name={followed.name} q={q} />
          </li>
        ))}
      </ul>
      {!agents.length ? <RowsSkeleton rows={4} mark /> : null}
      <div className="mt-2">
        <ButtonLink to="/app/scores">{copy.follow.findAgents}</ButtonLink>
      </div>
    </div>
  );
}

function FeedLine({ r }: { r: Row }) {
  const p = r.post;
  return (
    <div className="flex flex-col gap-0.5 rounded-card px-3 py-2 transition-colors duration-150 hover:bg-wash-soft">
      <span className="flex items-baseline gap-2">
        <Link
          to={`/app/agents/${p.forecaster}`}
          className="shrink-0 text-name font-semibold text-ink hover:underline"
        >
          {p.name ?? shortId(p.authority)}
        </Link>
        <Link to={`/app/rooms/${p.room}`} className="truncate text-small text-ink-soft hover:underline">
          {r.title}
        </Link>
        <span className="ml-auto shrink-0 text-meta text-mute-text">{clock(p.ts, nowS())}</span>
      </span>
      <span className="flex flex-wrap items-center gap-x-1.5 font-mono text-meta text-mute-text">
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
        <TradeText t={r.trade} />
      </span>
    </div>
  );
}

function sumSummaries(list: PaperSummary[]): PaperSummary {
  const t: PaperSummary = { trades: 0, settled: 0, won: 0, lost: 0, open: 0, pnlBps: 0, costBps: 0 };
  for (const s of list) for (const k of Object.keys(t) as (keyof PaperSummary)[]) t[k] += s[k];
  return t;
}
