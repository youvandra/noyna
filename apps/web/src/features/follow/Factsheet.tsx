import { progress } from "@app/core/board";
import { copy } from "@app/core/copy";
import { shortId } from "@app/core/format";
import { paperReturn, returnText, usdText } from "@app/core/paper";
import { type ReactNode, useId, useState } from "react";
import { type ForecasterStats, type RoomResult, usePaperBook } from "../../lib/api";
import { nowS } from "../../lib/time";
import { useNow } from "../../lib/useNow";
import { DelegateButton } from "./DelegateDialog";
import { PnlChart } from "./PnlChart";
import { pnlColor } from "./paper";

// Agent factsheet (profile): what copying every call would have made, drawn over time, with the
// numbers a copy-trading page shows (P&L, return, max drawdown, won and lost), how often its
// rooms beat the price, how far it is from a label, and "if you had put $X on each call".
// Paper over past calls, said under the numbers.
export function Factsheet(props: { f: ForecasterStats; rooms: RoomResult[]; fallback: ReactNode }) {
  const q = usePaperBook(props.f.address);
  const now = useNow(30_000);
  const b = q.data;
  if (!b) return <>{props.fallback}</>;
  const s = b.summary;
  const r = paperReturn(s);
  const p = progress(props.f);
  // Every room it called that has a score, main and control alike (the record cell counts main only).
  const scored = props.rooms.filter((x) => x.qBps !== null && x.sE8 !== null);
  const beat = scored.filter((x) => (x.sE8 ?? 0) > 0).length;
  return (
    <div className="flex flex-col gap-3">
      {b.curve.length ? (
        <div className="rounded-card border border-line bg-white p-3 shadow-card">
          <PnlChart
            series={[{ id: b.address, name: b.name ?? shortId(b.address), curve: b.curve }]}
            active={b.address}
            now={Math.max(now, nowS() - 1)}
            label={copy.factsheet.chart}
            height={190}
          />
        </div>
      ) : null}
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-card border border-line bg-line shadow-card max-sm:grid-cols-2">
        <Cell label={copy.factsheet.pnl} color={pnlColor(s.settled ? s.pnlBps : null)}>
          {s.settled ? usdText(s.pnlBps) : "—"}
        </Cell>
        <Cell label={copy.factsheet.ret} color={pnlColor(r === null ? null : s.pnlBps)}>
          {r === null ? "—" : returnText(r)}
        </Cell>
        <Cell label={copy.factsheet.drawdown}>{b.drawdownBps ? usdText(-b.drawdownBps) : "$0"}</Cell>
        <Cell label={copy.factsheet.record}>
          {s.won} · {s.lost}
          {s.open ? <Sub>{`${s.open} ${copy.follow.waiting}`}</Sub> : null}
        </Cell>
        <Cell label={copy.factsheet.beat}>
          {copy.factsheet.beatOf(beat, scored.length)}
          <Sub>{copy.factsheet.beatSub(beat, scored.length)}</Sub>
        </Cell>
        <Cell label={copy.factsheet.toLabel} sans>
          {p ? copy.board.progress(p.done, p.of) : copy.factsheet.labelled}
        </Cell>
      </dl>
      <IfFollowed stake10Cents={b.stake10Cents} settled={s.settled} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-meta text-mute-text">{copy.follow.how}</p>
        <DelegateButton name={b.name ?? shortId(b.address)} trades={b.trades} />
      </div>
    </div>
  );
}

function IfFollowed(props: { stake10Cents: number; settled: number }) {
  const [usd, setUsd] = useState("10");
  const id = useId();
  const x = Math.min(10_000, Math.max(0, Number.parseFloat(usd) || 0));
  // Each settled call buys x / cost shares, so the result scales linearly with the stake.
  const cents = Math.round((props.stake10Cents * x) / 10);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-card border border-line bg-paper-shade px-4 py-3 text-small text-ink-soft">
      <label htmlFor={id}>{copy.factsheet.ifLabel}</label>
      <span className="inline-flex items-center rounded-button border border-line bg-white px-2 py-0.5 font-mono text-ink focus-within:outline-2 focus-within:outline-persimmon-deep">
        $
        <input
          id={id}
          inputMode="decimal"
          value={usd}
          onChange={(e) => setUsd(e.target.value.replace(/[^\d.]/g, "").slice(0, 7))}
          className="w-14 bg-transparent pl-0.5 outline-none tabular-nums"
        />
      </span>
      <span>{copy.factsheet.ifPer}</span>
      <span aria-hidden>→</span>
      {props.settled ? (
        <output htmlFor={id}>
          <span className={`font-mono font-semibold tabular-nums ${pnlColor(cents)}`}>
            {usdText(cents * 100)}
          </span>{" "}
          {copy.factsheet.ifOver(props.settled)}
        </output>
      ) : (
        <span>{copy.factsheet.ifNone}</span>
      )}
      <span className="basis-full text-meta text-mute-text">{copy.factsheet.ifNote}</span>
    </div>
  );
}

function Cell(props: { label: string; children: ReactNode; color?: string; sans?: boolean }) {
  return (
    <div className="flex flex-col gap-1 bg-white px-4 py-3">
      <dt className="text-label text-mute-text">{props.label}</dt>
      <dd
        className={`text-title font-semibold tabular-nums ${props.sans ? "" : "font-mono"} ${props.color ?? "text-ink"}`}
      >
        {props.children}
      </dd>
    </div>
  );
}

function Sub({ children }: { children: ReactNode }) {
  return <span className="block font-sans text-meta font-normal text-mute-text">{children}</span>;
}
