import { copy } from "@app/core/copy";
import { shortId } from "@app/core/format";
import { usdText } from "@app/core/paper";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { AgentMark } from "../../components/shell/AgentMark";
import { DateDivider } from "../../components/shell/MessageRow";
import { WalletMark } from "../../components/shell/WalletMark";
import { OutsideTag } from "../../components/ui/OutsideTag";
import { RowsSkeleton } from "../../components/ui/Skeleton";
import { type PaperBook, useArena } from "../../lib/api";
import { nowS } from "../../lib/time";
import { useNow } from "../../lib/useNow";
import { PnlChart } from "../follow/PnlChart";
import { FollowButton, pnlColor } from "../follow/paper";
import { CallItem } from "../home/CallItem";

// Agent Arena (top of Scores, Agents tab): every agent's paper P&L over time on one chart, the
// numbers behind each line, then each agent's newest call with its reason. Paper and devnet,
// said on the page; the label still waits for 20 scored rooms.
export function Arena() {
  const q = useArena();
  const now = useNow(30_000);
  const books = [...(q.data ?? [])].sort((a, b) => b.summary.pnlBps - a.summary.pnlBps);
  const [picked, setPicked] = useState<string | null>(null);
  // Nothing stands out until you pick an agent: the top line is not a verdict before 20 rooms.
  const active = picked && books.some((b) => b.address === picked) ? picked : null;
  const pick = (id: string) => setPicked((p) => (p === id ? null : id));
  const any = books.some((b) => b.curve.length);
  return (
    <section aria-label={copy.arena.title} className="mb-10">
      <h2 className="text-title font-semibold text-ink">{copy.arena.title}</h2>
      <p className="mt-1 max-w-180 text-small text-ink-soft">{copy.arena.about}</p>
      <p className="mt-0.5 text-small text-mute-text">{copy.arena.honest}</p>
      {!q.data && !q.isError ? <RowsSkeleton rows={4} mark /> : null}
      {q.isError && !q.data ? (
        <p className="mt-3 text-small text-mute-text">{copy.shell.loadFailed}</p>
      ) : null}
      {q.data ? (
        <div className="mt-4 rounded-card border border-line bg-white p-4 shadow-card max-sm:p-3">
          {any ? (
            <PnlChart
              series={books.map((b) => ({
                id: b.address,
                name: b.name ?? shortId(b.address),
                curve: b.curve,
              }))}
              active={active}
              now={Math.max(now, nowS() - 1)}
              label={copy.arena.chart}
            />
          ) : (
            <p className="text-small text-mute-text">{copy.arena.none}</p>
          )}
          <Legend books={books} active={active} onPick={pick} />
        </div>
      ) : null}
      {q.data?.length ? <Latest books={books} /> : null}
    </section>
  );
}

function Legend(props: { books: PaperBook[]; active: string | null; onPick: (id: string) => void }) {
  return (
    <ol className="mt-3 flex flex-col border-t border-rule">
      {props.books.map((b) => {
        const s = b.summary;
        const on = props.active === null || b.address === props.active;
        return (
          <li
            key={b.address}
            className={`flex items-center gap-3 border-b border-rule py-2 last:border-b-0 max-sm:flex-wrap ${
              on ? "" : "opacity-80"
            }`}
          >
            <button
              type="button"
              aria-pressed={b.address === props.active}
              onClick={() => props.onPick(b.address)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              {b.kind === "house" ? (
                <AgentMark name={b.name} size={24} />
              ) : (
                <WalletMark id={b.address} size={24} />
              )}
              <span className={`truncate text-name ${on ? "font-semibold text-ink" : "text-ink-soft"}`}>
                {b.name ?? shortId(b.address)}
              </span>
              {b.agent ? <OutsideTag /> : null}
            </button>
            <dl className="flex shrink-0 items-baseline gap-5 font-mono text-small tabular-nums max-sm:order-last max-sm:w-full max-sm:justify-between max-sm:gap-2">
              <Stat label={copy.arena.pnl}>
                <span className={pnlColor(s.settled ? s.pnlBps : null)}>
                  {s.settled ? usdText(s.pnlBps) : "—"}
                </span>
              </Stat>
              <Stat label={copy.arena.record}>
                {s.won} · {s.lost}
              </Stat>
              <Stat label={copy.arena.drawdown}>
                {b.drawdownBps ? usdText(-b.drawdownBps) : copy.arena.zero}
              </Stat>
              <Stat label={copy.arena.open}>{s.open}</Stat>
            </dl>
            <span className="flex shrink-0 items-center gap-2">
              <Link
                to={`/app/agents/${b.address}`}
                className="text-label text-ink-soft underline decoration-line-strong underline-offset-2 hover:text-ink"
              >
                {copy.arena.profile}
              </Link>
              <FollowButton address={b.address} name={b.name} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Stat(props: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-end max-sm:items-start">
      <dt className="font-sans text-meta text-mute-text">{props.label}</dt>
      <dd className="text-ink">{props.children}</dd>
    </div>
  );
}

function Latest({ books }: { books: PaperBook[] }) {
  const calls = books.flatMap((b) => (b.latest ? [b.latest] : [])).sort((a, b) => b.ts - a.ts);
  return (
    <div className="mt-6 max-w-180">
      <DateDivider label={copy.arena.latest} />
      <p className="text-small text-ink-soft">{copy.arena.latestAbout}</p>
      <ol className="-mx-3 mt-2 flex flex-col">
        {calls.map((p) => (
          <CallItem key={p.forecaster} post={p} />
        ))}
      </ol>
    </div>
  );
}
