import { copy } from "@app/core/copy";
import { shortId, shortTitle } from "@app/core/format";
import { paperSummary, usdText } from "@app/core/paper";
import { ArrowUpRight, Hash, PanelLeftClose, PanelLeftOpen, Star } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { Link, NavLink } from "react-router";
import { paperRows } from "../../features/follow/AgentLine";
import { pnlColor, useBookSummary } from "../../features/follow/paper";
import { useAgentProfiles, useFollowed } from "../../features/follow/useFollowed";
import { type Profile, type Room, useOpenRooms } from "../../lib/api";
import { useIsFollowing } from "../../lib/following";
import { useConnection } from "../../lib/live";
import { nowS, untilText } from "../../lib/time";
import { Leaves } from "../ui/Leaves";
import { Logo, LogoMark } from "../ui/Logo";
import { AgentMark } from "./AgentMark";
import { Badge, navItems, useUnread } from "./Rail";
import { WalletMark } from "./WalletMark";

// The sidebar: one navigation, then what is worth a glance from any page: the agents with what
// copying them would have made (paper) and the rooms about to resolve. Rooms themselves live on
// Home, grouped by game; the sidebar no longer repeats them. Collapsed, it keeps the icons.
export function SidePanel(props: { collapsed?: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  if (props.collapsed) return <Icons onToggle={props.onToggle} />;
  return (
    <div className="flex h-full w-(--panel) flex-col px-2.5 pt-3.5 pb-3">
      <div className="flex items-center justify-between pr-0.5 pb-3 pl-2.5">
        <Link to="/" aria-label="Noyna home" className="text-ink">
          <Logo height={18} />
        </Link>
        {props.onToggle ? (
          <button
            type="button"
            onClick={props.onToggle}
            aria-label={copy.shell.collapse}
            title={copy.shell.collapse}
            className="flex size-7 items-center justify-center rounded-item text-mute-text transition-colors duration-150 hover:bg-wash hover:text-ink"
          >
            <PanelLeftClose size={16} strokeWidth={1.7} aria-hidden />
          </button>
        ) : null}
      </div>

      <Nav onNavigate={props.onNavigate} />

      <div className="relative -mx-2.5 mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2.5">
        <Agents onNavigate={props.onNavigate} />
        <ResultsSoon onNavigate={props.onNavigate} />
      </div>

      <div className="mt-2 border-t border-rule px-2.5 pt-2.5">
        <LiveDot />
      </div>
    </div>
  );
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const unread = useUnread();
  return (
    <nav aria-label="Main" className="flex flex-col gap-px">
      {navItems.map(({ to, label, icon: Icon, end, leaves }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          title={leaves ? `${label} ${copy.shell.opensDocs}` : undefined}
          className={({ isActive }) =>
            `flex h-8 items-center gap-2.5 rounded-item border px-2.5 text-nav transition-colors duration-150 ${leaves ? "mt-2" : ""} ${
              isActive
                ? "border-hairline bg-hilite font-medium text-ink shadow-item"
                : "border-transparent text-ink-soft hover:bg-wash hover:text-ink"
            }`
          }
        >
          <Icon size={17} strokeWidth={1.7} aria-hidden className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {leaves ? <Leaves /> : null}
          {to === "/app/activity" && unread ? (
            <span className="flex h-4.25 min-w-4.25 items-center justify-center rounded-pill bg-persimmon px-1.5 text-micro font-semibold text-white tabular-nums">
              {unread > 9 ? "9+" : unread}
              <span className="sr-only"> unread</span>
            </span>
          ) : null}
        </NavLink>
      ))}
    </nav>
  );
}

/** Collapsed: the logo mark and the same places as icons, with a button to open it again. */
function Icons({ onToggle }: { onToggle?: () => void }) {
  const unread = useUnread();
  return (
    <nav aria-label="Main" className="flex h-full w-(--rail) flex-col items-center gap-1.5 pt-3.5 pb-3">
      <Link to="/" aria-label="Noyna home" className="mb-3 flex h-7 items-center text-ink">
        <LogoMark height={16} />
      </Link>
      {navItems.map(({ to, label, icon: Icon, end, leaves }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          title={leaves ? `${label} ${copy.shell.opensDocs}` : label}
          aria-label={leaves ? `${label} ${copy.shell.opensDocs}` : label}
          className={({ isActive }) =>
            `relative flex size-9 items-center justify-center rounded-item border transition-colors duration-150 ${leaves ? "mt-2" : ""} ${
              isActive
                ? "border-hairline bg-hilite text-ink shadow-item"
                : "border-transparent text-ink-soft hover:bg-wash hover:text-ink"
            }`
          }
        >
          <Icon size={18} strokeWidth={1.7} aria-hidden />
          {leaves ? (
            <ArrowUpRight
              size={10}
              strokeWidth={2.2}
              aria-hidden
              className="absolute top-0.5 right-0.5 text-mute-text"
            />
          ) : null}
          {to === "/app/activity" ? <Badge n={unread} /> : null}
        </NavLink>
      ))}
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-label={copy.shell.expand}
          title={copy.shell.expand}
          className="mt-auto flex size-9 items-center justify-center rounded-item text-mute-text transition-colors duration-150 hover:bg-wash hover:text-ink"
        >
          <PanelLeftOpen size={17} strokeWidth={1.7} aria-hidden />
        </button>
      ) : null}
    </nav>
  );
}

function Section(props: { label: string; meta?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-px">
      <p className="flex items-baseline justify-between px-2.5 pb-1 text-label font-medium text-mute-text">
        <span>{props.label}</span>
        {props.meta ? <span className="text-micro font-normal">{props.meta}</span> : null}
      </p>
      {props.children}
    </section>
  );
}

function Row(props: {
  to: string;
  lead: ReactNode;
  label: string;
  hint?: string;
  end: ReactNode;
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={props.to}
      onClick={props.onNavigate}
      title={props.hint}
      className={({ isActive }) =>
        `flex h-7.5 items-center gap-2.25 rounded-item px-2.5 text-nav transition-colors duration-150 ${
          isActive ? "bg-hilite text-ink shadow-item" : "text-ink-soft hover:bg-wash hover:text-ink"
        }`
      }
    >
      <span className="flex size-4.5 shrink-0 items-center justify-center">{props.lead}</span>
      <span className="min-w-0 flex-1 truncate">{props.label}</span>
      {props.end}
    </NavLink>
  );
}

/** House agents, then any outside agent you follow, each with its paper P&L. */
function Agents({ onNavigate }: { onNavigate?: () => void }) {
  const house = useAgentProfiles();
  const followed = useFollowed();
  const seen = new Set(house.map((h) => h.followed.address));
  const all = [...house, ...followed.filter((f) => !seen.has(f.followed.address))];
  if (!all.length) return null;
  return (
    <Section label={copy.shell.agents} meta={copy.shell.paperPnl}>
      {all.map(({ followed: f, q }) => (
        <AgentRow
          key={f.address}
          address={f.address}
          name={f.name}
          profile={q.data}
          onNavigate={onNavigate}
        />
      ))}
    </Section>
  );
}

function AgentRow(props: {
  address: string;
  name: string | null;
  profile?: Profile;
  onNavigate?: () => void;
}) {
  const d = props.profile;
  const s = useBookSummary(
    props.address,
    useMemo(() => (d ? paperSummary(paperRows(d).map((r) => r.trade)) : null), [d]),
  );
  const following = useIsFollowing(props.address);
  const house = d ? d.forecaster.kind === "house" : true;
  const name = d?.forecaster.name ?? props.name ?? shortId(d?.forecaster.authority ?? props.address);
  return (
    <Row
      to={`/app/agents/${props.address}`}
      lead={
        house ? (
          <AgentMark name={name} size={18} />
        ) : (
          <WalletMark id={d?.forecaster.authority ?? props.address} size={18} />
        )
      }
      label={name}
      onNavigate={props.onNavigate}
      end={
        <span className="flex shrink-0 items-center gap-1.5">
          {following ? (
            <Star size={11} className="fill-current text-ink-soft" aria-label={copy.follow.following} />
          ) : null}
          <span className={`font-mono text-meta tabular-nums ${pnlColor(s?.settled ? s.pnlBps : null)}`}>
            {s?.settled ? usdText(s.pnlBps) : "—"}
          </span>
        </span>
      }
    />
  );
}

/** The next five rooms to close, soonest first, each with the time left. */
function ResultsSoon({ onNavigate }: { onNavigate?: () => void }) {
  const rooms = useOpenRooms();
  const now = nowS();
  const next = (rooms.data ?? [])
    .filter((r) => r.closeTs > now)
    .sort((a, b) => a.closeTs - b.closeTs)
    .slice(0, 5);
  if (!next.length) return null;
  return (
    <Section label={copy.shell.resultsSoon}>
      {next.map((r) => (
        <Row
          key={r.address}
          to={`/app/rooms/${r.address}`}
          lead={<RoomThumb room={r} />}
          label={shortTitle(r.market.title)}
          hint={r.market.title}
          onNavigate={onNavigate}
          end={
            <span className="shrink-0 font-mono text-meta text-mute-text">{untilText(r.closeTs, now)}</span>
          }
        />
      ))}
    </Section>
  );
}

function RoomThumb({ room }: { room: Room }) {
  if (!room.market.imageUrl)
    return <Hash size={15} strokeWidth={1.6} className="text-ink-mute" aria-hidden />;
  return (
    <img
      src={room.market.imageUrl}
      alt=""
      className="size-4.5 rounded-thumb border border-hairline object-cover"
    />
  );
}

/**
 * Honest status: green only while a stream is open (a room page), grey while the app polls,
 * dark red when the browser is offline.
 */
function LiveDot() {
  const c = useConnection();
  const dot = c === "live" ? "bg-online" : c === "offline" ? "bg-persimmon-deep" : "bg-ink-mute";
  return (
    <span role="status" className="flex items-center gap-1.5 text-label text-mute-text">
      <span className={`size-1.5 rounded-pill ${dot}`} aria-hidden />
      {c === "live" ? copy.shell.live : c === "offline" ? copy.shell.offline : copy.shell.polling}
    </span>
  );
}
