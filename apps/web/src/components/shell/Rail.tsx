import { copy } from "@app/core/copy";
import { Bell, BookOpen, ChartNoAxesColumn, House, type LucideIcon, Star } from "lucide-react";
import { NavLink } from "react-router";
import { useNotes } from "../../lib/notify";
import { Leaves } from "../ui/Leaves";

// The app's places, shared by the sidebar (SidePanel) and the phone tab bar below.
/** `leaves`: the place is outside the app (the docs, its own layout); shown apart, with an arrow. */
export const navItems: { to: string; label: string; icon: LucideIcon; end?: boolean; leaves?: boolean }[] = [
  { to: "/app", label: copy.shell.rooms, icon: House, end: true },
  { to: "/app/scores", label: copy.shell.scores, icon: ChartNoAxesColumn },
  { to: "/app/following", label: copy.follow.title, icon: Star },
  { to: "/app/activity", label: copy.notes.activity, icon: Bell },
  { to: "/docs", label: copy.site.docs, icon: BookOpen, leaves: true },
];

/** Unread notes: a persimmon count on the Activity item, nothing at zero. */
export function useUnread() {
  return useNotes().filter((n) => !n.read).length;
}

export function Badge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="absolute -top-1 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-pill bg-persimmon px-1 text-micro font-semibold text-white tabular-nums">
      <span className="sr-only">, </span>
      {n > 9 ? "9+" : n}
      <span className="sr-only"> unread</span>
    </span>
  );
}

/**
 * Phones (< 768 px) get the same places as a bottom tab bar instead of the rail, which
 * took 56 of 375 px. One navigation system per screen size (KONSEP §3.4), in thumb reach.
 */
export function TabBar() {
  const unread = useUnread();
  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 border-t border-line bg-paper pb-(--safe-bottom) md:hidden"
    >
      {navItems.map(({ to, label, icon: Icon, end, leaves }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex h-(--tabbar) flex-1 flex-col items-center justify-center gap-0.5 text-micro font-medium transition-colors duration-150 ${
              isActive ? "text-ink" : "text-ink-soft"
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className="relative">
                <Icon size={21} strokeWidth={isActive ? 2 : 1.5} aria-hidden />
                {Icon === Bell ? <Badge n={unread} /> : null}
              </span>
              <span className="flex items-center gap-px">
                {label}
                {leaves ? <Leaves size={10} /> : null}
              </span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
