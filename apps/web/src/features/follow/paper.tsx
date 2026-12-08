import { copy } from "@app/core/copy";
import { marketText } from "@app/core/encoding";
import {
  centsText,
  type PaperRoom,
  type PaperSummary,
  type PaperTrade,
  paperReturn,
  paperSummary,
  paperTrades,
  returnText,
  usdText,
} from "@app/core/paper";
import { Check, Plus } from "lucide-react";
import { useMemo } from "react";
import { type Post, type RoomResult, useArena, usePaperBook } from "../../lib/api";
import { followAgent, unfollowAgent, useIsFollowing } from "../../lib/following";

// Follow agent (paper): the copied trade behind each call and the sum of them. The numbers come
// from the profile the API already serves (latest 100 calls, the rooms they are in).

export function usePaper(posts: Post[] | undefined, rooms: RoomResult[] | undefined) {
  return useMemo(() => {
    const byRoom = new Map<string, PaperRoom>((rooms ?? []).map((r) => [r.room.address, r.room]));
    const trades = paperTrades(posts ?? [], byRoom);
    const byKey = new Map(trades.map((t, i) => [keyOf(posts?.[i]), t]));
    return { trades, byKey, summary: paperSummary(trades) };
  }, [posts, rooms]);
}

/**
 * An agent's paper totals over every call, the numbers the Agent Arena draws. Agents come from the
 * one `/arena` answer every view shares; anyone else (a person you follow) from its own
 * `/forecasters/:id/paper`. Until either answers, `fallback`: the totals over the calls on screen.
 */
export function useBookSummary(address: string, fallback: PaperSummary | null): PaperSummary | null {
  const arena = useArena();
  const inArena = arena.data?.find((b) => b.address === address);
  const own = usePaperBook(address, { enabled: !!arena.data && !inArena });
  return inArena?.summary ?? own.data?.summary ?? fallback;
}

export const keyOf = (p: Post | undefined) => (p ? `${p.tx}:${p.index}` : "");

/** Profit green, loss persimmon, nothing yet neutral. */
export const pnlColor = (bps: number | null) =>
  bps === null || bps === 0 ? "text-ink-soft" : bps > 0 ? "text-yes-text" : "text-persimmon-deep";

export function PaperCells({ s }: { s: PaperSummary }) {
  const r = paperReturn(s);
  return (
    <dl className="grid grid-cols-4 gap-px overflow-hidden rounded-card border border-line bg-line shadow-card max-sm:grid-cols-2">
      <Cell
        label={copy.follow.pnl}
        value={s.settled ? usdText(s.pnlBps) : "—"}
        color={pnlColor(s.settled ? s.pnlBps : null)}
      />
      <Cell
        label={copy.follow.ret}
        value={r === null ? "—" : returnText(r)}
        color={pnlColor(r === null ? null : s.pnlBps)}
      />
      <Cell label={copy.follow.record} value={`${s.won} · ${s.lost}`} />
      <Cell label={copy.follow.open} value={String(s.open)} />
    </dl>
  );
}

function Cell(props: { label: string; value: string; color?: string }) {
  return (
    <div className="flex flex-col gap-1 bg-white px-4 py-3">
      <dt className="text-label text-mute-text">{props.label}</dt>
      <dd className={`font-mono text-title font-semibold tabular-nums ${props.color ?? "text-ink"}`}>
        {props.value}
      </dd>
    </div>
  );
}

/** What a share cost: 4000 -> "40¢", 40 -> "0.4¢". */
const costText = (bps: number) => (bps < 100 ? `${(bps / 100).toFixed(1)}¢` : marketText(bps));

/** "YES at 40¢ · won 60¢" for one copied call; the colour carries the sign. */
export function TradeText({ t }: { t: PaperTrade }) {
  if (t.side === null) {
    return (
      <span className="font-sans">{t.status === "settled" ? copy.follow.settled : copy.follow.flat}</span>
    );
  }
  const result =
    t.status === "open"
      ? copy.follow.waiting
      : t.status === "void"
        ? copy.follow.void
        : t.status === "flat"
          ? centsText(0)
          : `${t.status === "won" ? copy.follow.won : copy.follow.lost} ${centsText(t.pnlBps ?? 0, false)}`;
  return (
    <span className="inline-flex items-center gap-x-1.5">
      <span className="font-sans font-medium text-ink">
        {t.side === "yes" ? copy.follow.yes : copy.follow.no}
      </span>
      <span className="font-sans">{copy.follow.at}</span>
      <span>{costText(t.costBps)}</span>
      <span aria-hidden>·</span>
      <span className={`${t.pnlBps === null ? "font-sans" : ""} ${pnlColor(t.pnlBps)}`}>{result}</span>
    </span>
  );
}

export function FollowButton({ address, name }: { address: string; name: string | null }) {
  const on = useIsFollowing(address);
  return (
    <button
      type="button"
      aria-pressed={on}
      title={on ? copy.follow.unfollow : copy.follow.follow}
      onClick={() => (on ? unfollowAgent(address) : followAgent(address, name))}
      className={`group flex shrink-0 items-center gap-1 rounded-button border px-2.5 py-1 text-label font-medium transition-colors duration-150 ${
        on
          ? "border-line bg-white text-ink hover:bg-paper-shade"
          : "border-ink bg-ink text-paper hover:border-persimmon hover:bg-persimmon"
      }`}
    >
      {on ? <Check size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
      {on ? copy.follow.following : copy.follow.follow}
    </button>
  );
}
