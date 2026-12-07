import { copy } from "@app/core/copy";
import { shortId } from "@app/core/format";
import {
  type PaperRoom,
  type PaperSummary,
  type PaperTrade,
  paperSummary,
  paperTrades,
  usdText,
} from "@app/core/paper";
import { Star } from "lucide-react";
import { Link } from "react-router";
import { AgentMark } from "../../components/shell/AgentMark";
import { PanelButton } from "../../components/shell/AppShell";
import { ChannelBar } from "../../components/shell/ChannelBar";
import { DateDivider } from "../../components/shell/MessageRow";
import { WalletMark } from "../../components/shell/WalletMark";
import { ButtonLink } from "../../components/ui/Button";
import { RowsSkeleton } from "../../components/ui/Skeleton";
import { Value } from "../../components/ui/Value";
import type { Post, Profile } from "../../lib/api";
import { clock, nowS } from "../../lib/time";
import { FollowButton, PaperCells, pnlColor, TradeText } from "./paper";
import { useFollowed } from "./useFollowed";

// Following (Follow agent, paper): every agent you follow with what copying all of their calls
// would have made, then their latest calls side by side with the copied trade behind each.

type Row = { post: Post; trade: PaperTrade; title: string };

function rowsOf(p: Profile): Row[] {
  const rooms = new Map<string, PaperRoom>(p.rooms.map((r) => [r.room.address, r.room]));
  const titles = new Map(p.rooms.map((r) => [r.room.address, r.room.market.title]));
  const trades = paperTrades(p.posts, rooms);
  return p.posts.map((post, i) => ({
    post,
    trade: trades[i] as PaperTrade,
    title: titles.get(post.room) ?? shortId(post.room),
  }));
}

export function FollowingView() {
  const all = useFollowed();
  const loaded = all.flatMap(({ followed, q }) =>
    q.data ? [{ followed, p: q.data, rows: rowsOf(q.data) }] : [],
  );
  const total: PaperSummary = paperSummary(loaded.flatMap((a) => a.rows.map((r) => r.trade)));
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
          <div className="flex flex-col items-start gap-4 py-10">
            <p className="text-body text-mute-text">{copy.follow.none}</p>
            <ButtonLink to="/app/scores">{copy.follow.findAgents}</ButtonLink>
          </div>
        ) : (
          <>
            <PaperCells s={total} />
            <p className="mt-2 text-meta text-mute-text">{copy.follow.how}</p>
            <DateDivider label={`${all.length} ${all.length === 1 ? "agent" : "agents"}`} />
            <ul className="-mx-3 flex flex-col">
              {all.map(({ followed, q }) => (
                <li key={followed.address}>
                  <AgentLine
                    address={followed.address}
                    name={q.data?.forecaster.name ?? followed.name}
                    house={q.data ? q.data.forecaster.kind === "house" : true}
                    authority={q.data?.forecaster.authority ?? followed.address}
                    summary={q.data ? paperSummary(rowsOf(q.data).map((r) => r.trade)) : null}
                    failed={q.isError}
                  />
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

function AgentLine(props: {
  address: string;
  name: string | null;
  house: boolean;
  authority: string;
  summary: PaperSummary | null;
  failed: boolean;
}) {
  const s = props.summary;
  return (
    <div className="flex items-center gap-3 rounded-card px-3 py-2 transition-colors duration-150 hover:bg-wash-soft">
      {props.house ? (
        <AgentMark name={props.name} size={28} />
      ) : (
        <WalletMark id={props.authority} size={28} />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link
          to={`/app/agents/${props.address}`}
          className="truncate text-name font-semibold text-ink hover:underline"
        >
          {props.name ?? shortId(props.authority)}
        </Link>
        <span className="font-mono text-meta text-mute-text">
          {props.failed ? (
            <span className="font-sans">{copy.shell.loadFailed}</span>
          ) : s ? (
            <SummaryText s={s} />
          ) : (
            "…"
          )}
        </span>
      </div>
      <FollowButton address={props.address} name={props.name} />
    </div>
  );
}

function SummaryText({ s }: { s: PaperSummary }) {
  if (!s.trades) return <span className="font-sans">{copy.follow.noTrades}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5">
      {s.settled ? <PnlText bps={s.pnlBps} /> : <span className="font-sans">—</span>}
      <span aria-hidden>·</span>
      <span>
        {s.won} · {s.lost}
      </span>
      <span aria-hidden>·</span>
      <span className="font-sans">
        {s.open} {copy.follow.waiting}
      </span>
    </span>
  );
}

function PnlText({ bps }: { bps: number }) {
  return <span className={pnlColor(bps)}>{usdText(bps)}</span>;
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
