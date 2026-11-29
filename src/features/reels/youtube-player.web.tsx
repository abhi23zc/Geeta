import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import { parseReelPlayerEvent, reelPlayerHtml } from "./player-html";
import type { YouTubePlayerHandle, YouTubePlayerProps } from "./youtube-player";
export const YouTubePlayer = forwardRef<
  YouTubePlayerHandle,
  YouTubePlayerProps
>(function YouTubePlayer({ videoId, token, autoPlay = true, onEvent }, ref) {
  const frame = useRef<HTMLIFrameElement>(null),
    latest = useRef(onEvent);
  useEffect(() => {
    latest.current = onEvent;
  }, [onEvent]);
  const origin =
    typeof window === "undefined"
      ? "https://localhost"
      : window.location.origin;
  const html = useMemo(
    () => reelPlayerHtml(videoId, token, origin, autoPlay),
    [videoId, token, origin, autoPlay],
  );
  useImperativeHandle(
    ref,
    () => ({
      play: () =>
        frame.current?.contentWindow?.postMessage(
          { token, command: "play" },
          origin,
        ),
      pause: () =>
        frame.current?.contentWindow?.postMessage(
          { token, command: "pause" },
          origin,
        ),
    }),
    [token, origin],
  );
  useEffect(() => {
    const receive = (e: MessageEvent) => {
      if (
        e.source !== frame.current?.contentWindow ||
        e.origin !== origin ||
        typeof e.data !== "string"
      )
        return;
      const parsed = parseReelPlayerEvent(e.data, token);
      if (parsed) latest.current(parsed);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [token, origin]);
  return (
    <iframe
      ref={frame}
      title="YouTube spiritual reel"
      srcDoc={html}
      allow="autoplay; encrypted-media; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      style={{
        border: 0,
        width: "100%",
        height: "100%",
        background: "#080b0e",
        flex: 1,
      }}
    />
  );
});
