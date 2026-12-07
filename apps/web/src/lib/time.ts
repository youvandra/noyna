/**
 * Seconds until `ts` as "6h 12m" or "12m", and in the last 10 minutes as a clock that counts
 * every second ("9:41", "0:07"): urgency shows only when time is short (KONSEP §6).
 */
export function untilText(ts: number, now: number): string {
  const s = Math.max(0, ts - now);
  if (s < 600) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h >= 48) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h ? `${h}h ${m}m` : `${m}m`;
}

export const nowS = () => Math.floor(Date.now() / 1000);

/** A moment in the reader's own zone: "14:05" today, "7 Dec 14:05" on any other day. */
export function clock(ts: number, today = nowS()): string {
  const d = new Date(ts * 1000);
  const hm = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  if (d.toDateString() === new Date(today * 1000).toDateString()) return hm;
  return `${d.toLocaleDateString([], { day: "numeric", month: "short" })} ${hm}`;
}

/** How long ago `ts` was: "now", "4m ago", "2h ago", then the clock. */
export function agoText(ts: number, now: number): string {
  const s = Math.max(0, now - ts);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`;
  return clock(ts, now);
}

/**
 * A crypto window's title in the reader's own zone, like every other time on the page:
 * "SOL Up 17:00–18:00 UTC" reads "SOL Up 00:00–01:00" in Jakarta. Other titles come back as is.
 */
export function localTitle(title: string, today = nowS()): string {
  const m = title.match(/^(.*?)(\d{2}):(\d{2})–(\d{2}):(\d{2}) UTC$/);
  if (!m) return title;
  const at = (h: string | undefined, min: string | undefined) => {
    const d = new Date(today * 1000);
    d.setUTCHours(Number(h), Number(min), 0, 0);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  };
  return `${m[1]}${at(m[2], m[3])}–${at(m[4], m[5])}`;
}

/** Every `title` and `roomTitle` in an API body through localTitle (the body is fresh JSON). */
export function localTitles<T>(value: T): T {
  if (Array.isArray(value)) {
    for (const v of value) localTitles(v);
  } else if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    for (const [k, v] of Object.entries(o)) {
      if ((k === "title" || k === "roomTitle") && typeof v === "string") o[k] = localTitle(v);
      else if (v && typeof v === "object") localTitles(v);
    }
  }
  return value;
}
