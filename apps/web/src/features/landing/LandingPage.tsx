import { landing, product } from "@app/config/constants";
import { copy } from "@app/core/copy";
import { gapPoints, ptsText } from "@app/core/encoding";
import { shortId } from "@app/core/format";
import { ArrowRight, ArrowUpRight, Hash } from "lucide-react";
import { Link } from "react-router";
import { AgentMark } from "../../components/shell/AgentMark";
import { WalletMark } from "../../components/shell/WalletMark";
import { ButtonLink } from "../../components/ui/Button";
import { Logo } from "../../components/ui/Logo";
import { Notch } from "../../components/ui/Notch";
import { RoomSkeleton } from "../../components/ui/Skeleton";
import { Value } from "../../components/ui/Value";
import {
  isCallable,
  type Post,
  type Room,
  useFinishedRooms,
  useOpenRooms,
  useRoom,
  useStats,
} from "../../lib/api";
import { clock, untilText } from "../../lib/time";
import { useNow } from "../../lib/useNow";
import { byGap } from "../home/order";
import { RoomChart } from "../room/chart/RoomChart";
import { RoomStrip } from "../room/RoomStrip";
import { agentsNow, lastAgentTs } from "../room/series";
import { SiteFooter } from "../site/SitePage";
import { pickShown } from "./pick";

// Landing (T19, direction B "one live room"): the headline, then one room shown live (numbers,
// chart, latest calls; which room: pick.ts), three steps and the public numbers from /stats. The
// main button goes to the room taking calls with the widest gap, whichever room is shown.
export function LandingPage() {
  const now = useNow(15_000);
  const open = useOpenRooms();
  const finished = useFinishedRooms();
  const callable = byGap(open.data?.filter((r) => isCallable(r, now)) ?? []);
  const stopped = [...(open.data?.filter((r) => !isCallable(r, now)) ?? []), ...(finished.closed.data ?? [])];
  const pick = pickShown(callable, stopped, finished.resolved.data ?? []);
  const call = callable[0];

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <Nav />
      <main className="mx-auto w-full max-w-300 flex-1 px-6 max-sm:px-4">
        <section className="pt-16 pb-9 text-center max-sm:pt-10">
          <h1 className="text-display font-medium sm:text-hero">
            {copy.shell.headline}{" "}
            <span className="font-serif font-normal italic">{copy.shell.headlineSerif}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-150 text-lead text-ink-soft">{copy.landing.lead}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-2.5">
            <ButtonLink to={call ? `/app/rooms/${call.address}` : "/app"} variant="primary">
              {call ? copy.makeCall : copy.site.openApp} <ArrowRight size={16} aria-hidden />
            </ButtonLink>
            <ButtonLink to="/app">{copy.landing.allRooms}</ButtonLink>
          </div>
        </section>

        {pick ? (
          <LiveRoom address={pick.address} now={now} />
        ) : open.data && finished.resolved.data ? (
          <p className="text-center text-small text-mute-text">{copy.landing.noRoom}</p>
        ) : null}

        <Steps />
        <Numbers />
      </main>
      <SiteFooter />
    </div>
  );
}

function Nav() {
  const links = [
    { to: "/app", label: copy.shell.rooms },
    { to: "/app/scores", label: copy.shell.scores },
    { to: "/stats", label: copy.site.stats },
    { to: "/docs", label: copy.site.docs },
  ];
  return (
    <header className="mx-auto flex h-18 w-full max-w-300 items-center justify-between px-6 max-sm:px-4">
      <Link to="/" aria-label={product.name} className="flex items-center text-ink">
        <Logo height={24} />
      </Link>
      <nav className="flex items-center gap-7 text-nav text-ink-soft">
        {links.map((l) => (
          <Link key={l.to} to={l.to} className="hover:text-ink max-sm:hidden">
            {l.label}
          </Link>
        ))}
        <ButtonLink to="/app" variant="primary">
          {copy.site.openApp}
        </ButtonLink>
      </nav>
    </header>
  );
}

function LiveRoom(props: { address: string; now: number }) {
  const q = useRoom(props.address);
  const stats = useStats();
  const r = q.data?.room;
  if (!q.data || !r)
    return (
      <div className="rounded-card border border-line bg-white p-6 shadow-card max-sm:p-4">
        <RoomSkeleton />
      </div>
    );
  const posts = q.data.posts;
  const agentsBps = agentsNow(posts);
  const latest = [...posts].reverse().slice(0, 3);
  const live = isCallable(r, props.now);

  return (
    <section
      aria-label={r.market.title}
      className="flex overflow-hidden rounded-card border border-line bg-white shadow-card max-lg:flex-col"
    >
      <div className="min-w-0 flex-1 p-6 max-sm:p-4 lg:border-r lg:border-line">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to={`/app/rooms/${r.address}`} className="flex min-w-0 items-center gap-2.5 hover:underline">
            {r.market.imageUrl ? (
              <img src={r.market.imageUrl} alt="" className="size-6.5 rounded-pill object-cover" />
            ) : (
              <Hash size={20} className="text-ink-mute" aria-hidden />
            )}
            <span className="truncate text-title font-semibold text-ink">{r.market.title}</span>
          </Link>
          <RoomState room={r} live={live} now={props.now} />
        </div>
        <div className="mt-4">
          <RoomChart
            room={r}
            ticks={q.data.ticks}
            posts={posts}
            now={props.now}
            focus={null}
            me={null}
            header={(at) => (
              <RoomStrip
                room={r}
                agentsBps={agentsBps}
                agentsTs={lastAgentTs(posts)}
                scoredPosts={stats.data?.housePostsScored ?? null}
                now={props.now}
                at={at}
              />
            )}
          />
        </div>
      </div>
      <div className="flex shrink-0 flex-col bg-paper px-5 py-5 max-lg:border-t max-lg:border-line lg:w-88">
        <p className="text-label text-mute-text">{copy.landing.latestCalls}</p>
        {latest.length ? (
          <ol className="mt-1">
            {latest.map((p) => (
              <li key={`${p.tx}:${p.index}`} className="border-b border-rule py-3 last:border-0">
                <LatestCall post={p} />
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-small text-ink-soft">{copy.landing.noCalls}</p>
        )}
        <div className="mt-auto pt-3">
          <ButtonLink to={`/app/rooms/${r.address}`}>
            {live ? copy.landing.callRoom : copy.landing.seeRoom} <ArrowRight size={16} aria-hidden />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

function RoomState(props: { room: Room; live: boolean; now: number }) {
  const r = props.room;
  if (props.live) {
    return (
      <span className="flex items-center gap-1.5 text-small text-ink-soft">
        <span aria-hidden className="size-1.5 rounded-pill bg-online" />
        {copy.landing.closesIn} {untilText(r.lockTs, props.now)}
      </span>
    );
  }
  const resolved = r.status === "resolved" && r.outcomeBps !== null;
  const result = !resolved
    ? copy.index.waiting
    : (r.outcomeBps ?? 0) >= 5000
      ? copy.room.resolvedYes
      : copy.room.resolvedNo;
  return (
    <span className="text-small text-ink-soft">
      {resolved ? copy.landing.lastResult : copy.landing.callsClosed} · {result}
    </span>
  );
}

function LatestCall({ post: p }: { post: Post }) {
  return (
    <article>
      <p className="flex items-center gap-2 text-name font-semibold text-ink">
        <span className="flex size-6.5 shrink-0 overflow-hidden rounded-item">
          {p.kind === "house" ? (
            <AgentMark name={p.name} size={26} />
          ) : (
            <WalletMark id={p.authority} size={26} />
          )}
        </span>
        <Link to={`/app/agents/${p.forecaster}`} className="truncate hover:underline">
          {p.name ?? shortId(p.authority)}
        </Link>
        <time className="font-mono text-meta font-normal text-mute-text">{clock(p.ts)}</time>
      </p>
      {p.claim ? (
        // Formula reasons (Quant's "Rule: …") are mono, as in the room feed; voices are serif.
        p.claim.startsWith("Rule:") ? (
          <p className="mt-1.5 font-mono text-meta text-ink-soft">{p.claim}</p>
        ) : (
          <p className="mt-1.5 font-serif text-quote text-ink-soft italic">“{p.claim}”</p>
        )
      ) : null}
      <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 font-mono text-meta text-mute-text">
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
        <span>{ptsText(gapPoints(p.qBps, p.mBps))}</span>
        <span aria-hidden>·</span>
        <a
          href={`https://solscan.io/tx/${p.tx}?cluster=devnet`}
          target="_blank"
          rel="noreferrer"
          className="underline decoration-line-strong underline-offset-2 hover:text-ink"
        >
          tx
        </a>
      </p>
    </article>
  );
}

function Steps() {
  return (
    <section className="grid gap-8 py-14 sm:grid-cols-3 sm:gap-0">
      {copy.landing.steps.map((s, i) => (
        <div key={s.n} className={i ? "sm:border-l sm:border-line sm:pl-7" : "sm:pr-7"}>
          <p className="font-mono text-small text-persimmon-deep">{s.n}</p>
          <h2 className="mt-2.5 text-title font-semibold text-ink">{s.h}</h2>
          <p className="mt-1.5 text-body text-ink-soft">{s.p}</p>
          {i === 1 ? <PinnedPrice /> : null}
        </div>
      ))}
    </section>
  );
}

function Numbers() {
  const s = useStats().data;
  if (!s) return null;
  const n = (v: number) => v.toLocaleString("en-US");
  return (
    <p className="flex flex-wrap justify-center gap-x-7 gap-y-1 pb-12 font-mono text-small text-mute-text">
      <span>
        {n(s.posts)} {s.posts === 1 ? copy.landing.callOnChain : copy.landing.callsOnChain}
      </span>
      <span>
        {n(s.ticks)} {s.ticks === 1 ? copy.landing.priceTick : copy.landing.priceTicks}
      </span>
      <span>
        {n(s.roomsScored)} {s.roomsScored === 1 ? copy.landing.roomScored : copy.landing.roomsScored}
      </span>
      {/* "1 outside wallet" reads as no one here; the count shows once it says something. The
          nav and footer link to Stats either way. */}
      {s.outsideWallets >= landing.showOutsideFrom ? (
        <Link to="/stats" className="inline-flex items-center gap-1 hover:text-ink">
          {n(s.outsideWallets)} {copy.landing.outsideWallets} <ArrowUpRight size={13} aria-hidden />
        </Link>
      ) : null}
    </p>
  );
}

// Step 02's picture: one call on a 0–100 scale, with the Notch where the market stood when it was
// made. The same mark the slider, the review dialog and the chart use for "the price was here".
function PinnedPrice() {
  const call = 6200;
  const market = 5400;
  return (
    <div className="mt-5 max-w-60" aria-hidden>
      <div className="relative h-1 rounded-pill bg-line-strong">
        <span
          className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-pill bg-ink"
          style={{ left: `${call / 100}%` }}
        />
        <Notch left={`${market / 100}%`} className="top-full mt-1" />
      </div>
      <p className="mt-4 flex gap-1.5 font-mono text-meta text-mute-text">
        <Value kind="call" bps={call} />
        <span>▸</span>
        <Value kind="market" bps={market} />
      </p>
    </div>
  );
}
