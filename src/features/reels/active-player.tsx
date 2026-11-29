import React, {
  forwardRef,
  useLayoutEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { YouTubePlayer, type YouTubePlayerHandle } from "./youtube-player";
import type { ReelPlayerEvent } from "./player-html";
import { createReelSession } from "./session";

/** A mounted instance owns exactly one playback generation. Removed pages cannot advance the feed. */
export const ActiveReelPlayer = forwardRef<
  YouTubePlayerHandle,
  { videoId: string; paused?: boolean; onEvent(event: ReelPlayerEvent): void }
>(function ActiveReelPlayer({ videoId, paused = false, onEvent }, ref) {
  const [token] = useState(
    () => `reel_${Date.now()}_${Math.random().toString(36).slice(2)}`,
  );
  const [autoPlay] = useState(() => !paused);
  const [session] = useState(() => createReelSession(token));
  const player = useRef<YouTubePlayerHandle>(null),
    listener = useRef(onEvent),
    timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useLayoutEffect(() => {
    listener.current = onEvent;
  }, [onEvent]);
  useLayoutEffect(() => {
    session.activate();
    timeout.current = setTimeout(() => {
      const event = { token, type: "error" as const, code: 5 };
      if (session.accept(event)) listener.current(event);
    }, 20000);
    return () => {
      session.invalidate();
      clearTimeout(timeout.current);
    };
  }, [token, session]);
  useLayoutEffect(() => {
    if (paused) {
      session.invalidate();
      player.current?.pause();
    } else {
      session.activate();
      player.current?.play();
    }
  }, [paused, session]);
  useImperativeHandle(
    ref,
    () => ({
      play: () => {
        session.activate();
        player.current?.play();
      },
      pause: () => {
        session.invalidate();
        player.current?.pause();
      },
    }),
    [session],
  );
  return (
    <YouTubePlayer
      ref={player}
      videoId={videoId}
      token={token}
      autoPlay={autoPlay}
      onEvent={(event) => {
        if (!session.accept(event)) return;
        if (["playing", "blocked", "error"].includes(event.type))
          clearTimeout(timeout.current);
        listener.current(event);
      }}
    />
  );
});
