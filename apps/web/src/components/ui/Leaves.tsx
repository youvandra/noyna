import { copy } from "@app/core/copy";
import { ArrowUpRight } from "lucide-react";

// A link that leaves the app for the docs (another layout, no sidebar) carries this arrow, the
// same one Solscan and World links use, and says so to screen readers.
export function Leaves({ size = 13 }: { size?: number }) {
  return (
    <>
      <ArrowUpRight size={size} strokeWidth={1.8} aria-hidden className="shrink-0 text-mute-text" />
      <span className="sr-only"> {copy.shell.opensDocs}</span>
    </>
  );
}
