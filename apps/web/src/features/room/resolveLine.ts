import { protocol } from "@app/config/constants";
import { copy } from "@app/core/copy";
import type { Room } from "../../lib/api";
import { untilText } from "../../lib/time";

// What the World card says about the result. Past the close the countdown would sit at 0:00, so
// it says the room waits on World instead, and after the void window that the result is late.
export function resolveLine(r: Pick<Room, "status" | "closeTs" | "outcomeBps">, now: number): string {
  if (r.status === "open" || r.status === "closed") {
    if (now < r.closeTs) return `${copy.room.resolves} in ${untilText(r.closeTs, now)}`;
    return now < r.closeTs + protocol.voidAfterS ? copy.room.awaitingResult : copy.room.lateResult;
  }
  if (r.outcomeBps === null) return copy.roomVoid;
  return r.outcomeBps >= 5000 ? copy.room.resolvedYes : copy.room.resolvedNo;
}
