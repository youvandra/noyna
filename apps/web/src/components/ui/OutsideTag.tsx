import { copy } from "@app/core/copy";

/** Marks a wallet that listed itself as an agent: scored like everyone, built by someone else. */
export function OutsideTag() {
  return (
    <span className="shrink-0 rounded-pill border border-line px-1.5 text-meta font-normal text-mute-text">
      {copy.profile.outsideAgent}
    </span>
  );
}
