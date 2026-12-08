import { copy } from "@app/core/copy";
import { returnText, type SimTrade, simulateDelegate, usdText } from "@app/core/paper";
import { Wallet, X } from "lucide-react";
import { type ReactNode, useId, useMemo, useRef, useState } from "react";
import { nowS } from "../../lib/time";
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
  const now = useMemo(() => nowS(), []);
  const totalCents = Math.round(dollars(total) * 100);
  const perCents = Math.round(Math.min(dollars(per), dollars(total)) * 100);
  const r = simulateDelegate(trades, {
    totalCents,
    perCallCents: perCents,
    fromTs: now - days * 86_400,
    toTs: now,
  });
  const gain = r.endCents - totalCents;
  // Below 1¢ either way nothing can be placed; say so instead of counting every call as skipped.
  const noBudget = totalCents < 1 || perCents < 1;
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
      <div className="rounded-card border border-line bg-paper-shade px-4 py-3">
        <p role="status" className="sr-only">
          {noBudget
            ? copy.delegate.noBudget
            : r.placed || r.skipped
              ? copy.delegate.summary(
                  usdText(r.endCents * 100).replace("+", ""),
                  usdText(r.pnlCents * 100),
                  r.placed,
                )
              : copy.delegate.none}
        </p>
        {noBudget ? (
          <p className="text-small text-mute-text">{copy.delegate.noBudget}</p>
        ) : r.placed || r.skipped ? (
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
            <Out label={copy.delegate.staked}>
              <span className="font-mono tabular-nums">{usdText(r.stakedCents * 100).replace("+", "")}</span>
            </Out>
            <Out label={copy.delegate.waiting}>
              <span className="font-mono tabular-nums">{usdText(r.openCents * 100).replace("+", "")}</span>
            </Out>
          </dl>
        ) : (
          <p className="text-small text-mute-text">{copy.delegate.none}</p>
        )}
        <p className="mt-2.5 text-meta text-mute-text">{copy.delegate.replay(copy.delegate.days(days))}</p>
      </div>
      <p className="text-meta text-ink-soft">{copy.delegate.mainnet}</p>
      <p className="text-meta font-medium text-ink">{copy.delegate.nothing}</p>
    </div>
  );
}

const dollars = (v: string) => Math.min(100_000, Math.max(0, Number.parseFloat(v) || 0));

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
