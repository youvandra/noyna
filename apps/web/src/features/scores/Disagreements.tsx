import { copy } from "@app/core/copy";
import { Check, X } from "lucide-react";
import { DateDivider } from "../../components/shell/MessageRow";
import { RowsSkeleton } from "../../components/ui/Skeleton";
import { useDisagreements } from "../../lib/api";
import { CallItem } from "../home/CallItem";
import { verdict } from "../room/series";

// Under the agents' scoreboard: where the agents disagreed most with the market, and who the
// result proved right. The summary counts every agent call 5+ pts away, not only the ones shown,
// main and control apart: in control rooms no one should beat the price.
export function Disagreements() {
  const q = useDisagreements(10);
  const s = q.data?.summary;
  return (
    <section aria-label={copy.board.disagreeTitle} className="mt-10 max-w-180">
      <DateDivider label={copy.board.disagreeTitle} />
      <p className="text-small text-ink-soft">{copy.board.disagreeAbout}</p>
      {s ? (
        <ul className="mt-2 mb-2 flex flex-col gap-0.5 text-small">
          <li className="font-medium text-ink">
            {copy.board.disagreeSummary(
              copy.board.disagreeMain,
              s.main.calls,
              s.main.closer,
              s.minGapBps / 100,
            )}
          </li>
          <li className="text-ink-soft">
            {copy.board.disagreeSummary(
              copy.board.disagreeControl,
              s.control.calls,
              s.control.closer,
              s.minGapBps / 100,
            )}{" "}
            <span className="text-mute-text">{copy.board.disagreeControlNote}</span>
          </li>
        </ul>
      ) : null}
      {!q.data && !q.isError ? <RowsSkeleton rows={3} mark /> : null}
      {q.isError && !q.data ? <p className="text-small text-mute-text">{copy.shell.loadFailed}</p> : null}
      {q.data && !q.data.posts.length ? (
        <p className="text-small text-mute-text">{copy.board.disagreeNone}</p>
      ) : null}
      <ol className="-mx-3 flex flex-col">
        {q.data?.posts.map((p) => {
          const v = verdict(p.qBps, p.mBps, p.outcomeBps);
          return (
            <CallItem
              key={`${p.room}-${p.forecaster}`}
              post={p}
              end={
                <>
                  {p.roomKind === "control" ? (
                    <span className="max-sm:hidden">{copy.controlRoom} · </span>
                  ) : null}
                  {p.outcomeBps >= 5000 ? copy.room.resolvedYes : copy.room.resolvedNo}
                </>
              }
              badge={
                v === "same" ? null : (
                  <span
                    className={`inline-flex shrink-0 items-center gap-0.5 font-sans ${
                      v === "closer" ? "text-yes-text" : "text-ink-soft"
                    }`}
                  >
                    {v === "closer" ? (
                      <Check size={12} strokeWidth={2.2} aria-hidden />
                    ) : (
                      <X size={12} strokeWidth={2.2} aria-hidden />
                    )}
                    {v === "closer" ? copy.room.closerShort : copy.room.furtherShort}
                  </span>
                )
              }
            />
          );
        })}
      </ol>
    </section>
  );
}
