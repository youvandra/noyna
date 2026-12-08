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
import { useMemo } from "react";
import { Link } from "react-router";
import { AgentMark } from "../../components/shell/AgentMark";
import { WalletMark } from "../../components/shell/WalletMark";
import type { Post, Profile } from "../../lib/api";
import { FollowButton, pnlColor, useBookSummary } from "./paper";

export type Row = { post: Post; trade: PaperTrade; title: string };

/** Each of a profile's calls with the paper trade behind it and its room's title. */
export function paperRows(p: Profile): Row[] {
  const rooms = new Map<string, PaperRoom>(p.rooms.map((r) => [r.room.address, r.room]));
  const titles = new Map(p.rooms.map((r) => [r.room.address, r.room.market.title]));
  const trades = paperTrades(p.posts, rooms);
  return p.posts.map((post, i) => ({
    post,
    trade: trades[i] as PaperTrade,
    title: titles.get(post.room) ?? shortId(post.room),
  }));
}

/** An agent with what copying its calls would have made (paper), and Follow. */
export function AgentLine(props: {
  address: string;
  name: string | null;
  q: { data?: Profile; isError: boolean };
}) {
  const d = props.q.data;
  const s = useBookSummary(
    props.address,
    useMemo(() => (d ? paperSummary(paperRows(d).map((r) => r.trade)) : null), [d]),
  );
  const name = d?.forecaster.name ?? props.name;
  const house = d ? d.forecaster.kind === "house" : true;
  const authority = d?.forecaster.authority ?? props.address;
  const failed = props.q.isError;
  return (
    <div className="flex items-center gap-3 rounded-card px-3 py-2 transition-colors duration-150 hover:bg-wash-soft">
      {house ? <AgentMark name={name} size={28} /> : <WalletMark id={authority} size={28} />}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link
          to={`/app/agents/${props.address}`}
          className="truncate text-name font-semibold text-ink hover:underline"
        >
          {name ?? shortId(authority)}
        </Link>
        <span className="font-mono text-meta text-mute-text">
          {failed ? (
            <span className="font-sans">{copy.shell.loadFailed}</span>
          ) : s ? (
            <SummaryText s={s} />
          ) : (
            "…"
          )}
        </span>
      </div>
      <FollowButton address={props.address} name={name} />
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
