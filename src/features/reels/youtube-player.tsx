import React, { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { WebView } from "react-native-webview";
import { Linking } from 'react-native';
import {
  parseReelPlayerEvent,
  reelPlayerHtml,
  type ReelPlayerEvent,
} from "./player-html";
export type YouTubePlayerHandle = { play(): void; pause(): void };
export type YouTubePlayerProps = {
  videoId: string;
  token: string;
  autoPlay?: boolean;
  onEvent(event: ReelPlayerEvent): void;
};
const origin = "https://com.zrf.aarambh";
export const YouTubePlayer = forwardRef<
  YouTubePlayerHandle,
  YouTubePlayerProps
>(function YouTubePlayer({ videoId, token, autoPlay = true, onEvent }, ref) {
  const web = useRef<WebView>(null);
  const source = useMemo(
    () => ({
      html: reelPlayerHtml(videoId, token, origin, autoPlay),
      baseUrl: `${origin}/`,
    }),
    [videoId, token, autoPlay],
  );
  useImperativeHandle(
    ref,
    () => ({
      play: () => web.current?.injectJavaScript("window.reelPlay?.();true;"),
      pause: () => web.current?.injectJavaScript("window.reelPause?.();true;"),
    }),
    [],
  );
  return (
    <WebView
      ref={web}
      source={source}
      style={{ flex: 1, backgroundColor: "#080b0e" }}
      originWhitelist={["https://*", "about:blank"]}
      scrollEnabled={false}
      nestedScrollEnabled={false}
      bounces={false}
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      allowsFullscreenVideo
      setSupportMultipleWindows
      javaScriptCanOpenWindowsAutomatically={false}
      mixedContentMode="never"
      onOpenWindow={({ nativeEvent }) => {
        // Popups require a user gesture; preserve YouTube's own links and ad links.
        try { if (new URL(nativeEvent.targetUrl).protocol === 'https:') { web.current?.injectJavaScript('window.reelPause?.();true;'); void Linking.openURL(nativeEvent.targetUrl).catch(() => undefined); } } catch { /* Ignore unsupported schemes. */ }
      }}
      onShouldStartLoadWithRequest={(request) => {
        if (
          request.url === "about:blank" ||
          request.url.startsWith(`${origin}/`) ||
          request.url === origin
        )
          return true;
        try {
          const u = new URL(request.url);
          if (u.protocol !== 'https:') return false;

          const host = u.hostname.toLowerCase();
          const isYouTube =
            host.endsWith("youtube.com") ||
            host.endsWith("youtube-nocookie.com") ||
            host.endsWith("googlevideo.com") ||
            host.endsWith("ytimg.com") ||
            host.endsWith("google.com") ||
            host.endsWith("gstatic.com");

          if (request.navigationType === 'click') {
            web.current?.injectJavaScript('window.reelPause?.();true;');
            void Linking.openURL(request.url).catch(() => undefined);
            return false;
          }

          if (!request.isTopFrame || isYouTube) return true;
          return false;
        } catch {
          return false;
        }
      }}
      onMessage={(event) => {
        const parsed = parseReelPlayerEvent(event.nativeEvent.data, token);
        if (parsed) onEvent(parsed);
      }}
      onError={() => onEvent({ token, type: "error", code: 5 })}
      onContentProcessDidTerminate={() =>
        onEvent({ token, type: "error", code: 5 })
      }
    />
  );
});
