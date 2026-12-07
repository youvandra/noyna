import { copy } from "@app/core/copy";
import { shortTitle } from "@app/core/format";
import { BookOpen, ChartNoAxesColumn, ChevronDown, Hash, PenLine } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { AgentMark } from "../../components/shell/AgentMark";
import { PanelButton } from "../../components/shell/AppShell";
import { ChannelBar } from "../../components/shell/ChannelBar";
import { DateDivider, MessageRow } from "../../components/shell/MessageRow";
import { ButtonLink } from "../../components/ui/Button";
import { RowsSkeleton } from "../../components/ui/Skeleton";
import { Value } from "../../components/ui/Value";
import { isCallable, type Room, useFinishedRooms, useHouseScores, useOpenRooms } from "../../lib/api";
import { clock, nowS, untilText } from "../../lib/time";
import { gapPts, gapText } from "../room/series";
import { AgentsCard } from "./AgentsCard";
import { LatestCalls } from "./LatestCalls";
import { byGame, byGap, type Game } from "./order";
import { RoomSpark } from "./RoomSpark";
import { StatTiles } from "./StatTiles";

// App home and rooms index (T16): a one-line welcome with the actions, number tiles, then two
// columns. Left: rooms taking calls by widest agents-vs-market gap (each with a mini chart), rooms
// waiting for World's result, the latest results. Right: the house agents with their paper P&L
// and the latest calls from every room (/posts); on narrow screens the calls come first instead.
export function HomeView() {
  const rooms = useOpenRooms();
  const scores = useHouseScores();
  const now = nowS();
  const finished = useFinishedRooms();
  const callable = byGap(rooms.data?.filter((r) => isCallable(r, now)) ?? []);
  const first = callable[0];
  const { games, waiting } = byGame(callable);

  return (
    <>
      <ChannelBar
        menu={<PanelButton />}
        lead={<Hash size={20} strokeWidth={1.6} className="text-ink-mute" aria-hidden />}
        title={copy.shell.rooms}
        topic={copy.shell.roomsTopic}
        right={<AgentStack names={scores.data?.map((s) => s.name) ?? []} />}
      />

      <div className="flex max-w-300 flex-col px-9 pt-8 pb-16 max-sm:px-4 max-sm:pt-5">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2 className="text-lead font-medium">
              {copy.shell.headline}{" "}
              <span className="font-serif font-normal italic tracking-tight">{copy.shell.headlineSerif}</span>
            </h2>
            <p className="mt-1 text-small text-ink-soft">{copy.shell.intro}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {first ? (
              <ButtonLink to={`/app/rooms/${first.address}`} variant="primary" icon={PenLine}>
                {copy.makeCall}
              </ButtonLink>
            ) : null}
            <ButtonLink to="/app/scores" icon={ChartNoAxesColumn}>
              {copy.shell.seeScores}
            </ButtonLink>
            <ButtonLink to="/docs/how-scores-work" icon={BookOpen} leaves>
              {copy.methodology}
            </ButtonLink>
          </div>
        </div>
        <div className="mt-5">
          <StatTiles callable={callable} />
        </div>

        <div className="mt-4 grid gap-x-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0">
            <div className="xl:hidden">
              <LatestCalls />
            </div>
            <DateDivider label={copy.shell.openNow} />
            {!rooms.data && !rooms.isError ? <RowsSkeleton rows={3} mark /> : null}
            {rooms.isError && !rooms.data ? (
              <p className="text-small text-mute-text">{copy.shell.loadFailed}</p>
            ) : null}
            {rooms.data && !callable.length ? (
              <p className="text-small text-mute-text">{copy.shell.noRooms}</p>
            ) : null}
            {callable.length > 1 ? <p className="mb-1 text-meta text-mute-text">{copy.index.byGap}</p> : null}
            <div className="-mx-3 flex flex-col">
              {games.map((g) => (
                <GameRow key={g.key} game={g} now={now} />
              ))}
            </div>
            <Waiting games={waiting} now={now} />

            {finished.closed.data?.length ? (
              <>
                <DateDivider label={copy.index.waiting} />
                <div className="-mx-3 flex flex-col">
                  {finished.closed.data.map((r) => (
                    <MessageRow
                      key={r.address}
                      to={`/app/rooms/${r.address}`}
                      avatar={<RoomAvatar room={r} />}
                      name={r.market.title}
                      time={`closed ${clock(r.closeTs)}`}
                    >
                      <GapLine room={r} />
                    </MessageRow>
                  ))}
                </div>
              </>
            ) : null}

            {finished.resolved.data?.length ? (
              <>
                <DateDivider label={copy.index.results} />
                <div className="-mx-3 flex flex-col">
                  {finished.resolved.data.map((r) => (
                    <MessageRow
                      key={r.address}
                      to={`/app/rooms/${r.address}`}
                      avatar={<RoomAvatar room={r} />}
                      name={r.market.title}
                      time={`closed ${clock(r.closeTs)}`}
                    >
                      <span className="font-medium text-ink">
                        {r.status === "void"
                          ? copy.roomVoid
                          : (r.outcomeBps ?? 0) >= 5000
                            ? copy.room.resolvedYes
                            : copy.room.resolvedNo}
                      </span>
                      {" · "}
                      {r.posts} {r.posts === 1 ? "call" : "calls"}
                      {r.kind === "control" ? ` · ${copy.controlRoom}` : ""}
                    </MessageRow>
                  ))}
                </div>
              </>
            ) : null}
          </div>
          <aside className="flex min-w-0 flex-col gap-4 max-xl:mt-6 xl:sticky xl:top-16 xl:self-start">
            <AgentsCard />
            <div className="max-xl:hidden">
              <LatestCalls />
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

/** One room as a row with its mini chart, or a game with several lines as one card. */
function GameRow({ game: g, now }: { game: Game<Room>; now: number }) {
  const lead = g.rooms[0];
  if (!lead) return null;
  if (g.rooms.length === 1 || !g.label)
    return (
      <MessageRow
        to={`/app/rooms/${lead.address}`}
        avatar={<RoomAvatar room={lead} />}
        name={lead.market.title}
        time={`locks in ${untilText(lead.lockTs, now)}`}
        aside={<RoomSpark address={lead.address} title={lead.market.title} />}
      >
        <GapLine room={lead} />
      </MessageRow>
    );
  const lock = Math.min(...g.rooms.map((r) => r.lockTs));
  return (
    <div className="flex gap-3 px-3 py-2">
      <span className="flex size-9.5 shrink-0 items-center justify-center overflow-hidden rounded-item">
        <RoomAvatar room={lead} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className="truncate text-name font-semibold">{g.label}</span>
          <span className="shrink-0 text-meta text-mute-text">
            {copy.index.lines(g.rooms.length)} · locks in {untilText(lock, now)}
          </span>
        </p>
        <ul className="mt-1 flex flex-col">
          {g.rooms.map((r) => (
            <li key={r.address}>
              <Link
                to={`/app/rooms/${r.address}`}
                title={r.market.title}
                className="-mx-2 flex flex-wrap items-baseline gap-x-3 rounded-item px-2 py-1 transition-colors duration-150 hover:bg-wash-soft"
              >
                <span className="w-44 shrink-0 truncate text-small font-medium text-ink">
                  {shortTitle(r.market.title)}
                </span>
                <GapLine room={r} compact />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Rooms no agent has called yet, folded under one line so the called ones lead. */
function Waiting({ games, now }: { games: Game<Room>[]; now: number }) {
  const [open, setOpen] = useState(false);
  const n = games.reduce((s, g) => s + g.rooms.length, 0);
  if (!n) return null;
  return (
    <div className="mt-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-small text-ink-soft underline decoration-line-strong underline-offset-2 hover:text-ink"
      >
        {copy.index.waitingFirst(n)}
        <ChevronDown size={14} aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div className="-mx-3 mt-1 flex flex-col">
          {games.map((g) => (
            <GameRow key={g.key} game={g} now={now} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function RoomAvatar({ room: r }: { room: Room }) {
  return r.market.imageUrl ? (
    <img src={r.market.imageUrl} alt="" className="size-9.5 object-cover" />
  ) : (
    <span className="flex size-9.5 items-center justify-center bg-paper-shade">
      <Hash size={18} className="text-ink-mute" aria-hidden />
    </span>
  );
}

/** "Agents 63% · Market 58¢ · Gap +5 pts", or the market price alone before any agent call. */
function GapLine({ room: r, compact = false }: { room: Room; compact?: boolean }) {
  return (
    <span className="font-mono text-meta">
      {r.agentsBps !== null ? (
        <>
          {copy.room.agents} <Value kind="call" bps={r.agentsBps} />
          {" · "}
        </>
      ) : null}
      {copy.room.market} <Value kind="market" bps={r.marketPriceBps} />
      {" · "}
      {r.agentsBps !== null ? (
        <span className="text-ink">
          {copy.room.gap} {gapText(gapPts(r.agentsBps, r.marketPriceBps))}
        </span>
      ) : (
        <span>{copy.index.noAgentCall}</span>
      )}
      {compact ? null : (
        <span className="font-sans">
          {" · "}
          {r.posts} {r.posts === 1 ? "call" : "calls"}
          {r.kind === "control" ? ` · ${copy.controlRoom}` : ""}
        </span>
      )}
    </span>
  );
}

/** Salmon Members: overlapping marks plus a count, here the house agents. */
function AgentStack({ names }: { names: (string | null)[] }) {
  if (!names.length) return null;
  return (
    <span className="flex shrink-0 items-center gap-2 rounded-button border border-line bg-white py-1 pr-2.5 pl-1">
      <span className="flex -space-x-1">
        {names.map((n) => (
          <span key={n} className="rounded-thumb ring-2 ring-white">
            <AgentMark name={n} size={22} />
          </span>
        ))}
      </span>
      <span className="text-label font-medium">
        {names.length} {copy.shell.agents.toLowerCase()}
      </span>
    </span>
  );
}
