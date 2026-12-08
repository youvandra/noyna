import { copy } from "@app/core/copy";
import { returnText, type SimTrade, simulateDelegate, usdText } from "@app/core/paper";
import { Wallet, X } from "lucide-react";
import { type ReactNode, useId, useMemo, useRef, useState } from "react";
import { useWorldVenue } from "../../lib/api";
import { clock, nowS } from "../../lib/time";
import { pnlColor } from "./paper";

// Delegate (simulation), the last step of the story (roadmap "Delegated follow"): the limits a
// smart wallet would enforce on mainnet (total, per call, expiry), replayed over the agent's past
// calls with core simulateDelegate. Labelled a simulation everywhere; nothing is signed or stored.

const DAYS = [1, 3, 7] as const;

export function DelegateButton(props: { name: string; trades: SimTrade[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const show = () => {
    setOpen(true);
    ref.current?.showModal();
  };
  const close = () => ref.current?.close();
  const title = useId();
  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={show}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-button border border-ink bg-ink px-3 py-1.5 text-label font-medium text-paper transition-colors duration-150 hover:border-persimmon hover:bg-persimmon"
      >
        <Wallet size={14} aria-hidden />
        {copy.delegate.button}
        <span className="rounded-pill bg-paper/15 px-1.5 text-meta">{copy.delegate.badge}</span>
      </button>
      <dialog
        ref={ref}
        aria-labelledby={title}
        onClose={() => {
          setOpen(false);
          btn.current?.focus();
        }}
        className="m-auto w-full max-w-md rounded-card border border-line bg-white p-0 text-ink shadow-dock max-sm:mb-0 max-sm:max-h-(--sheet-max) max-sm:max-w-none max-sm:rounded-b-none"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3 max-sm:px-4">
          <h2 id={title} className="flex min-w-0 items-center gap-2 text-title font-semibold">
            <span className="truncate">{copy.delegate.title(props.name)}</span>
            <span className="shrink-0 rounded-pill border border-line-strong bg-paper-shade px-2 py-0.5 text-meta font-medium text-ink">
              {copy.delegate.badge}
            </span>
          </h2>
          <button
            type="button"
            aria-label={copy.delegate.close}
            onClick={close}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-item text-ink-soft transition-colors duration-150 hover:bg-wash hover:text-ink"
          >
            <X size={18} strokeWidth={1.6} aria-hidden />
          </button>
        </div>
        <div className="px-5 pt-4 pb-5 max-sm:px-4 max-sm:pb-(--safe-bottom)">
          {open ? <Body trades={props.trades} /> : null}
        </div>
      </dialog>
    </>
  );
}

function Body({ trades }: { trades: SimTrade[] }) {
  const [total, setTotal] = useState("100");
  const [per, setPer] = useState("2");
  const [days, setDays] = useState<(typeof DAYS)[number]>(3);
  const [stop, setStop] = useState("25");
  const [gap, setGap] = useState("");
  const [perRoom, setPerRoom] = useState(false);
  const [guard, setGuard] = useState(true);
  const venue = useWorldVenue();
  const now = useMemo(() => nowS(), []);
  const fromTs = now - days * 86_400;
  const deployTs = venue.data?.deployTs ?? null;
  const pauseTs = guard && deployTs !== null && deployTs >= fromTs && deployTs <= now ? deployTs : null;
  const totalCents = Math.round(dollars(total) * 100);
  const perCents = Math.round(Math.min(dollars(per), dollars(total)) * 100);
  const r = simulateDelegate(trades, {
    totalCents,
    perCallCents: perCents,
    fromTs,
    toTs: now,
    stopLossPct: Math.min(100, number(stop)),
    minGapBps: Math.round(Math.min(99, number(gap)) * 100),
    onePerRoom: perRoom,
    pauseTs,
  });
  const gain = r.endCents - totalCents;
  // Below 1¢ either way nothing can be placed; say so instead of counting every call as skipped.
  const noBudget = totalCents < 1 || perCents < 1;
  const any = r.placed + r.skipped + r.filtered + r.halted > 0;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-small text-ink-soft">{copy.delegate.about}</p>
      <div className="grid grid-cols-2 gap-3">
        <Money label={copy.delegate.total} value={total} onChange={setTotal} />
        <Money label={copy.delegate.perCall} value={per} onChange={setPer} />
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-label text-mute-text">{copy.delegate.runsFor}</legend>
        <div className="flex rounded-button border border-line bg-white p-0.5">
          {DAYS.map((d) => (
            <label
              key={d}
              className={`flex-1 cursor-pointer rounded-item px-2.5 py-1 text-center text-label font-medium transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-persimmon-deep ${
                days === d ? "bg-ink text-white" : "text-ink-soft hover:bg-paper-shade"
              }`}
            >
              <input
                type="radio"
                name="delegate-days"
                checked={days === d}
                onChange={() => setDays(d)}
                className="sr-only"
              />
              {copy.delegate.days(d)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-label text-mute-text">{copy.delegate.rules}</legend>
        <Rule
          before={copy.delegate.stopLoss}
          after={copy.delegate.stopLossUnit}
          value={stop}
          onChange={setStop}
        />
        <Rule before={copy.delegate.minGap} after={copy.delegate.minGapUnit} value={gap} onChange={setGap} />
        <label className="flex items-center gap-2 text-small text-ink">
          <input
            type="checkbox"
            checked={perRoom}
            onChange={(e) => setPerRoom(e.target.checked)}
            className="size-4 accent-ink"
          />
          {copy.delegate.onePerRoom}
        </label>
        <p className="text-meta text-mute-text">{copy.delegate.off}</p>
      </fieldset>
      <fieldset className="flex flex-col gap-1.5 rounded-card border border-line px-4 py-3">
        <legend className="px-1 text-label text-mute-text">{copy.delegate.guard}</legend>
        <p className="text-small text-ink">
          {venue.data
            ? copy.delegate.guardControl(venue.data)
            : venue.isError
              ? copy.delegate.guardFailed
              : copy.delegate.guardReading}
        </p>
        {venue.data?.deployTs ? (
          <p className="text-meta text-mute-text">
            {copy.delegate.guardLast(clock(venue.data.deployTs, now))}
          </p>
        ) : null}
        <label className="mt-1 flex items-start gap-2 text-small text-ink">
          <input
            type="checkbox"
            checked={guard}
            onChange={(e) => setGuard(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-ink"
          />
          {copy.delegate.guardRule}
        </label>
        {guard && venue.data && pauseTs === null ? (
          <p className="text-meta text-mute-text">{copy.delegate.guardCalm}</p>
        ) : null}
      </fieldset>
      <div className="rounded-card border border-line bg-paper-shade px-4 py-3">
        <p role="status" className="sr-only">
          {noBudget
            ? copy.delegate.noBudget
            : any
              ? copy.delegate.summary(
                  usdText(r.endCents * 100).replace("+", ""),
                  usdText(r.pnlCents * 100),
                  r.placed,
                )
              : copy.delegate.none}
        </p>
        {noBudget ? (
          <p className="text-small text-mute-text">{copy.delegate.noBudget}</p>
        ) : any ? (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            <Out label={copy.delegate.end}>
              <span className="font-mono text-title font-semibold tabular-nums">
                {usdText(r.endCents * 100).replace("+", "")}
              </span>
              <span className={`ml-1.5 font-mono text-small tabular-nums ${pnlColor(gain)}`}>
                {totalCents ? returnText(gain / totalCents) : ""}
              </span>
            </Out>
            <Out label={copy.delegate.pnl}>
              <span className={`font-mono text-title font-semibold tabular-nums ${pnlColor(r.pnlCents)}`}>
                {usdText(r.pnlCents * 100)}
              </span>
            </Out>
            <Out label={copy.delegate.placed}>
              <span className="font-mono tabular-nums">{r.placed}</span>
            </Out>
            <Out label={copy.delegate.skipped}>
              <span className="font-mono tabular-nums">{r.skipped}</span>
            </Out>
            {r.filtered ? (
              <Out label={copy.delegate.filtered}>
                <span className="font-mono tabular-nums">{r.filtered}</span>
              </Out>
            ) : null}
            <Out label={copy.delegate.staked}>
              <span className="font-mono tabular-nums">{usdText(r.stakedCents * 100).replace("+", "")}</span>
            </Out>
            <Out label={copy.delegate.waiting}>
              <span className="font-mono tabular-nums">{usdText(r.openCents * 100).replace("+", "")}</span>
            </Out>
          </dl>
        ) : null}
        {!noBudget && r.stoppedTs !== null ? (
          <p className="mt-2.5 text-small font-medium text-ink">
            {(r.stoppedBy === "venue" ? copy.delegate.paused : copy.delegate.stopped)(
              clock(r.stoppedTs, now),
              r.halted,
            )}
          </p>
        ) : null}
        {noBudget || any ? null : <p className="text-small text-mute-text">{copy.delegate.none}</p>}
        <p className="mt-2.5 text-meta text-mute-text">{copy.delegate.replay(copy.delegate.days(days))}</p>
      </div>
      <p className="text-meta text-ink-soft">{copy.delegate.mainnet}</p>
      <p className="text-meta font-medium text-ink">{copy.delegate.nothing}</p>
    </div>
  );
}

const number = (v: string) => Math.max(0, Number.parseFloat(v) || 0);
const dollars = (v: string) => Math.min(100_000, number(v));

function Rule(props: { before: string; after: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink">
      <label htmlFor={id}>{props.before}</label>
      <input
        id={id}
        inputMode="decimal"
        value={props.value}
        placeholder="off"
        onChange={(e) => props.onChange(e.target.value.replace(/[^\d.]/g, "").slice(0, 4))}
        className="w-14 rounded-button border border-line bg-white px-2 py-1 font-mono tabular-nums outline-none focus:outline-2 focus:outline-persimmon-deep"
      />
      <span>{props.after}</span>
    </div>
  );
}

function Money(props: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-mute-text">
        {props.label}
      </label>
      <span className="inline-flex items-center rounded-button border border-line bg-white px-2.5 py-1.5 font-mono text-ink focus-within:outline-2 focus-within:outline-persimmon-deep">
        $
        <input
          id={id}
          inputMode="decimal"
          value={props.value}
          onChange={(e) => props.onChange(e.target.value.replace(/[^\d.]/g, "").slice(0, 8))}
          className="w-full bg-transparent pl-0.5 outline-none tabular-nums"
        />
        <span className="ml-1 font-sans text-meta text-mute-text">USDC</span>
      </span>
    </div>
  );
}

function Out(props: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-meta text-mute-text">{props.label}</dt>
      <dd className="text-small text-ink">{props.children}</dd>
    </div>
  );
}
