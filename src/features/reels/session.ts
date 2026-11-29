import type { ReelPlayerEvent } from "./player-html";
/** Invalidated sessions cannot react to late iframe/native messages. */
export function createReelSession(token: string) {
  let active = false,
    started = false,
    ended = false;
  return {
    activate() {
      active = true;
      started = false;
      ended = false;
    },
    invalidate() {
      active = false;
    },
    accept(event: ReelPlayerEvent) {
      if (!active || event.token !== token) return false;
      if (event.type === "playing") {
        started = true;
        ended = false;
      }
      if (event.type === "error") {
        active = false;
        started = false;
      }
      if (event.type === "ended") {
        if (!started || ended) return false;
        ended = true;
      }
      return true;
    },
  };
}
