import { copy } from "@app/core/copy";
import { Check, Share2 } from "lucide-react";
import { useState } from "react";

// Share one person's call in a room. The link is the room with ?by=<wallet>: people land in the
// room, crawlers get a preview of that call and its score (apps/api og/call.ts). Phones open the
// share sheet; elsewhere the link is copied.

export const callLink = (room: string, who: string) =>
  `${window.location.origin}/app/rooms/${room}?by=${who}`;

/** Copies `text`; some embedded browsers (wallet apps) refuse the clipboard API, so try the old way. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    t.setAttribute("readonly", "");
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.append(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  }
}

export function ShareCall(props: { room: string; who: string; title: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = callLink(props.room, props.who);
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ url, title: props.title, text: copy.share.text(props.title) }).catch(() => {});
      return;
    }
    if (!(await copyText(url))) {
      window.prompt(copy.share.copyThis, url);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <button
      type="button"
      onClick={() => void share()}
      aria-label={`${copy.share.call}: ${props.title}`}
      className={`inline-flex items-center gap-1 text-small text-ink-soft underline decoration-line-strong underline-offset-2 hover:text-ink ${props.className ?? ""}`}
    >
      {copied ? <Check size={13} aria-hidden /> : <Share2 size={13} aria-hidden />}
      <span aria-live="polite">{copied ? copy.share.copied : copy.share.call}</span>
    </button>
  );
}
