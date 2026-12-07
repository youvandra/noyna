import { copy, points } from "@app/core/copy";
import { callText } from "@app/core/encoding";
import { shortTitle } from "@app/core/format";
import { useState } from "react";
import { Link } from "react-router";
import { type RoomResult, useForecaster } from "../../lib/api";
import { ShareCall } from "../share/ShareCall";

// Your calls at the top of Activity: every room you called in, your latest call and its score
// once the room resolves. The wallet is the one used last time on this device, reconnected
// quietly; with none, a line says what will appear here.

export function YourCalls({ me }: { me: string | null }) {
  return (
    <section className="mb-8">
      <h2 className="mb-1 px-3 text-label font-semibold text-mute-text">{copy.notes.yours}</h2>
      {me ? <Mine me={me} /> : <Empty />}
    </section>
  );
}

function Empty() {
  return (
    <p className="px-3 py-2 text-small text-mute-text">
      {copy.notes.yoursNone}{" "}
      <Link to="/app" className="underline decoration-line-strong underline-offset-2 hover:text-ink">
        {copy.notes.makeCall}
      </Link>
    </p>
  );
}

/** Rows shown before "Show all", so the updates below stay in reach. */
const FIRST = 10;

function Mine({ me }: { me: string }) {
  const q = useForecaster(me);
  const [all, setAll] = useState(false);
  // A wallet that never called has no profile (404): same as no calls.
  const rooms = (q.data?.rooms ?? []).filter((r) => r.qBps !== null);
  if (q.isPending) return <p className="px-3 py-2 text-small text-mute-text">…</p>;
  if (!rooms.length) return <Empty />;
  const scored = rooms.filter((r) => r.sE8 !== null).length;
  return (
    <>
      <p className="px-3 pb-1 text-small text-ink-soft">{copy.notes.yoursSummary(rooms.length, scored)}</p>
      <ul>
        {(all ? rooms : rooms.slice(0, FIRST)).map((r) => (
          <Row key={r.room.address} r={r} me={me} />
        ))}
      </ul>
      {!all && rooms.length > FIRST ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-1 px-3 py-1.5 text-small text-ink-soft underline decoration-line-strong underline-offset-2 hover:text-ink"
        >
          {copy.notes.showAll(rooms.length)}
        </button>
      ) : null}
    </>
  );
}

function Row({ r, me }: { r: RoomResult; me: string }) {
  const result =
    r.sE8 !== null ? points(r.sE8) : r.room.status === "void" ? copy.notes.voided : copy.notes.waiting;
  const tone =
    r.sE8 === null || r.sE8 === 0 ? "text-mute-text" : r.sE8 > 0 ? "text-yes-text" : "text-persimmon-deep";
  return (
    <li className="flex items-center gap-1">
      <Link
        to={`/app/rooms/${r.room.address}`}
        title={r.room.market.title}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-item px-3 py-2.5 transition-colors duration-150 hover:bg-paper-shade"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-small font-semibold text-ink">
            {shortTitle(r.room.market.title)}
          </span>
          <span className="block text-meta text-mute-text">
            {r.room.market.category}
            {r.late ? ` · ${copy.notes.lateTag}` : ""}
          </span>
        </span>
        <span className="shrink-0 font-mono text-small text-persimmon tabular-nums">
          {r.qBps !== null ? callText(r.qBps) : ""}
        </span>
        <span
          className={`w-28 shrink-0 text-right font-mono text-meta whitespace-nowrap tabular-nums max-sm:w-auto ${tone}`}
        >
          {result}
        </span>
      </Link>
      <ShareCall
        room={r.room.address}
        who={me}
        title={shortTitle(r.room.market.title)}
        className="shrink-0 px-2 py-2.5 no-underline [&>span]:sr-only"
      />
    </li>
  );
}
