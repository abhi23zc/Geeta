import { analyticsAttemptId, track, trackControl } from '@/analytics/events';
import { subscribeUpdateGate, updateGateVisible } from '@/features/app-updates/visibility';
import {
  startupOverlaySnapshot,
  subscribeStartupOverlay,
} from "@/components/animated-splash-policy";
import { TextR, useDockHeight } from "@/components/ritual-ui";
import { ActiveReelPlayer } from "@/features/reels/active-player";
import { ReelsPager, type ReelsPagerHandle } from "@/features/reels/pager";
import {
  hydrateReels,
  saveReelsCheckpoint,
  reelsSnapshot,
  refreshReels,
  subscribeReels,
  toggleSavedReel,
} from "@/features/reels/repository";
import type { YouTubePlayerHandle } from "@/features/reels/youtube-player";
import { useLanguage } from "@/i18n/provider";
import { reelCategoryTitle } from "../../shared/reels";
import { useAlarmPresentation } from "@/navigation/alarm-presentation";
import { useMusicPlayer } from "@/state/music-player-store";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Play,
  RotateCw,
  Share2,
  SlidersHorizontal,
  BookOpen,
  X,
} from "lucide-react-native";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ActivityIndicator,
  AppState,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Defs,
  Rect,
  Stop,
  LinearGradient as SvgLinearGradient,
} from "react-native-svg";
import { reelsForFeed } from "@/features/reels/checkpoint";
import {
  feedCheckpoint,
  moveShuffledFeed,
  reelAt,
  reelPagerWindow,
  refreshShuffledFeed,
  startShuffledFeed,
  type ShuffledFeed,
} from "@/features/reels/shuffled-feed";
import { ReelShareCard } from "@/features/reels/share-card";
import { useReelShare } from "@/features/reels/use-reel-share";
import { TourHelpButton, TourTarget, useScreenTour } from "@/features/screen-tour";

export default function ReelsScreen() {
  const router = useRouter(),
    insets = useSafeAreaInsets(),
    { height: windowHeight, fontScale } = useWindowDimensions(),
    { text: t, language } = useLanguage();
  const compactRail = windowHeight < 680 || fontScale >= 1.2;

  const { catalog, saved, ready, loading, error, checkpointError } =
    useSyncExternalStore(
    subscribeReels,
    reelsSnapshot,
    reelsSnapshot,
  );

  const { adapter, closeFullPlayer } = useMusicPlayer(false),
    closePlayer = useRef(closeFullPlayer);

  useEffect(() => {
    closePlayer.current = closeFullPlayer;
  }, [closeFullPlayer]);

  const alarm = useAlarmPresentation(),
    pager = useRef<ReelsPagerHandle>(null),
    player = useRef<YouTubePlayerHandle>(null);

  const updateCovered = useSyncExternalStore(subscribeUpdateGate, updateGateVisible, updateGateVisible);
  const startupCovered = useSyncExternalStore(
    subscribeStartupOverlay,
    startupOverlaySnapshot,
    startupOverlaySnapshot,
  );

  const [focused, setFocused] = useState(false),
    [foreground, setForeground] = useState(AppState.currentState === "active");
  const [moving, setMoving] = useState(false),
    [order, setOrder] = useState<ShuffledFeed | null>(null),
    [attempt, setAttempt] = useState(0);
  const [playback, setPlayback] = useState({ id: "", status: "loading" }),
    [failure, setFailure] = useState("");
  const [showCategories, setShowCategories] = useState(false);
  const [sharePaused, setSharePaused] = useState(false);

  const feedEntry = useRef(0);
  const liveOrder = useRef<ShuffledFeed | null>(null);
  const movingNow = useRef(false);
  const entryActive = useRef(false);
  const livePager = useRef("");
  const pageWindow = useMemo(() => order && reelPagerWindow(order), [order]);
  const sequence = pageWindow?.key ?? "";
  const index = order?.index ?? 0;
  const current = order && catalog.reels.length ? reelAt(order, index) : undefined;
  const category = order?.feed ?? "all";
  const savedOnly = category === "saved";
  const completed = order?.completed ?? false;
  const hasNext = !!order && !!reelAt(order, index + 1);
  const hasCurrent = !!current;

  const eligible =
    !!current && focused && foreground && !alarm.active && !moving && !startupCovered && !updateCovered;
  const tour = useScreenTour("reels", {
    enabled: ready && !!current && !showCategories && !startupCovered && !updateCovered,
    night: true,
  });
  const videoPaused = sharePaused || tour.active;
  const sharing = useReelShare(`${current?.id}:${current?.videoId}:${category}`, focused && foreground && !alarm.active);
  const { cancel: cancelShare } = sharing;
  const playbackKey = `${sequence}:${index}:${current?.videoId}:${attempt}`;
  const status = completed
    ? "ended"
    : videoPaused ? "paused"
    : playback.id === playbackKey ? playback.status : "loading";
  const livePlayback = useRef("");
  const analyticsPlay = useRef<{ key: string; content_id: string; attempt_id: string; started: boolean; ended: boolean; milestones: Set<number> } | undefined>(undefined);
  const reelId = current?.id;
  useEffect(() => {
    if (!focused || !reelId) return;
    track('reel_viewed', { content_id: reelId, category });
  }, [category, focused, reelId]);
  useEffect(() => () => {
    const play = analyticsPlay.current;
    if (!play || play.key !== playbackKey || play.ended || !play.started) return;
    play.ended = true;
    track('reel_playback_ended', { content_id: play.content_id, attempt_id: play.attempt_id, outcome: 'left' });
  }, [focused, playbackKey]);
  useLayoutEffect(() => {
    livePlayback.current = eligible && !completed && !videoPaused ? playbackKey : "";
    return () => {
      livePlayback.current = "";
    };
  }, [eligible, completed, playbackKey, videoPaused]);

  const commit = useCallback((next: ShuffledFeed) => {
    const previous = liveOrder.current;
    if (previous === next) return;
    if (previous && reelPagerWindow(previous).key !== reelPagerWindow(next).key) {
      // Ignore callbacks from the old native pager after replacing its pages.
      livePager.current = "";
      livePlayback.current = "";
      movingNow.current = false;
      setMoving(false);
    }
    liveOrder.current = next;
    setOrder(next);
    const value = feedCheckpoint(next);
    const remembered = reelsSnapshot().checkpoint;
    if (value && (value.feed !== remembered?.feed || value.reelId !== remembered.reelId ||
      value.videoId !== remembered.videoId || value.index !== remembered.index ||
      value.completed !== remembered.completed)) {
      void saveReelsCheckpoint(value);
    }
  }, []);

  useLayoutEffect(() => {
    if (!focused || !ready) return;
    const previous = liveOrder.current;
    const remembered = reelsSnapshot().checkpoint;
    const { feed, reels } = reelsForFeed(catalog, saved, previous?.feed ?? remembered?.feed ?? "all");
    if (!reels.length) {
      livePager.current = "";
      livePlayback.current = "";
      movingNow.current = false;
      setMoving(false);
      return;
    }
    const fallback = previous ? feedCheckpoint(previous) : remembered;
    commit(previous?.feed === feed
      ? refreshShuffledFeed(previous, reels)
      : startShuffledFeed(++feedEntry.current, feed, reels, fallback));
  }, [focused, ready, catalog, saved, commit]);

  const setStatus = (value: string) =>
    setPlayback({ id: playbackKey, status: value });

  useLayoutEffect(() => {
    livePager.current = hasCurrent ? sequence : "";
    return () => {
      livePager.current = "";
    };
  }, [hasCurrent, sequence]);

  useFocusEffect(
    useCallback(() => {
      entryActive.current = true;
      liveOrder.current = null;
      movingNow.current = false;
      setPlayback({ id: "", status: "loading" });
      setOrder(null);
      setMoving(false);
      setFocused(true);
      adapter.pause();
      closePlayer.current();
      void hydrateReels();
      void refreshReels();
      return () => {
        cancelShare();
        entryActive.current = false;
        livePager.current = "";
        livePlayback.current = "";
        player.current?.pause();
        setFocused(false);
      };
    }, [adapter, cancelShare]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        cancelShare();
        livePlayback.current = "";
        player.current?.pause();
      }
      setForeground(state === "active");
      if (state === "active") void refreshReels();
    });
    return () => sub.remove();
  }, [cancelShare]);

  useEffect(() => {
    if (alarm.active) {
      cancelShare();
      livePlayback.current = "";
      player.current?.pause();
    }
  }, [alarm.active, cancelShare]);

  function select(next: number, rememberBeforeMoving = false) {
    const active = liveOrder.current;
    if (!active || !pageWindow || !pager.current || livePager.current !== sequence ||
        movingNow.current || next === active.index ||
        !pageWindow.reels[next - pageWindow.start]) return;
    cancelShare();
    livePlayback.current = "";
    player.current?.pause();
    // Preserve the next reel if the app closes before autoplay navigation settles.
    const successor = rememberBeforeMoving ? feedCheckpoint(active, next) : null;
    if (successor) void saveReelsCheckpoint(successor);
    movingNow.current = true;
    setMoving(true);
    pager.current.select(next - pageWindow.start);
  }

  function filter(requestedFeed: string) {
    const { feed, reels } = reelsForFeed(catalog, saved, requestedFeed);
    if (!reels.length || feed === liveOrder.current?.feed) return;
    cancelShare();
    livePlayback.current = "";
    livePager.current = "";
    player.current?.pause();
    track('reel_category_changed', { category: feed });
    commit(startShuffledFeed(++feedEntry.current, feed, reels));
  }

  const categoryLabel = useCallback(
    (item: Parameters<typeof reelCategoryTitle>[0]) =>
      item.titles?.[language]?.trim() || t(reelCategoryTitle(item, language)),
    [language, t],
  );
  const activeCategoryTitle = savedOnly
    ? t("Saved")
    : category === "all"
      ? t("All")
      : (() => {
          const match = catalog.categories.find((c) => c.id === category);
          return match ? categoryLabel(match) : t("All");
        })();

  const isSaved = current ? saved.includes(current.id) : false;
  const dockHeight = useDockHeight();
  const bottomInset = Math.max(
    insets.bottom + dockHeight + 14,
    dockHeight + 22,
  );
  const topScrimHeight = Math.max(insets.top + 75, 110);
  const bottomScrimHeight = Math.max(bottomInset + 160, 260);

  return (
    <View style={s.screen}>
      <StatusBar style="light" />
      {sharing.request && <ReelShareCard key={sharing.request.token} request={sharing.request}
        onReady={uri => void sharing.ready(sharing.request!.token, uri)}
        onError={() => {
          if (current) track('content_share_failed', { content_type: 'reel', content_id: current.id });
          sharing.failed(sharing.request!.token);
        }} /> }

      {!ready || (catalog.reels.length > 0 && !order) || (loading && !current) ? (
        <View style={s.empty}>
          <ActivityIndicator color="#f8ab6e" size="large" />
          <TextR style={s.dim}>{t("Loading Reels…")}</TextR>
        </View>
      ) : !current || !pageWindow ? (
        <View style={s.empty}>
          <Bookmark size={42} color="#b79073" />
          <TextR style={s.heading}>
            {t(savedOnly ? "No saved reels yet" : "No reels available yet")}
          </TextR>
          <TextR style={s.dim}>
            {t(
              savedOnly
                ? "Bookmark a reel to find it here."
                : "Come back soon for more wisdom.",
            )}
          </TextR>
          {checkpointError && <TextR style={s.errorNotice}>{t(checkpointError)}</TextR>}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Retry")}
            onPress={() => void refreshReels()}
            style={s.emptyRetryBtn}
          >
            <RotateCw size={18} color="#16110e" />
            <TextR style={s.emptyRetryText}>{t("Retry")}</TextR>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Main Full-Screen Vertical Pager */}
          <ReelsPager
            ref={pager}
            key={sequence}
            count={pageWindow.reels.length}
            initialIndex={index - pageWindow.start}
            onMoving={(value) => {
              if (!entryActive.current || livePager.current !== sequence) return;
              if (value) {
                cancelShare();
                livePlayback.current = "";
                player.current?.pause();
              }
              movingNow.current = value;
              setMoving(value);
            }}
            onSelect={(page) => {
              const active = liveOrder.current;
              if (!entryActive.current || livePager.current !== sequence || !active || !pageWindow.reels[page]) return;
              const next = moveShuffledFeed(active, pageWindow.start + page);
              if (next === active) return;
              livePlayback.current = "";
              player.current?.pause();
              commit(next);
            }}
            renderPage={(i) => {
              const reelItem = pageWindow.reels[i];
              const isActive = pageWindow.start + i === index;
              return (
                <View style={s.pageContainer}>
                  {/* Poster thumbnail always rendered in background */}
                  <Image
                    accessibilityLabel={reelItem.youtube.title}
                    source={{ uri: reelItem.youtube.thumbnail }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: "rgba(0,0,0,0.22)" },
                    ]}
                  />

                  {/* Active YouTube Player */}
                  {isActive && eligible && !completed ? (
                    <View style={StyleSheet.absoluteFill}>
                      <ActiveReelPlayer
                        key={playbackKey}
                        ref={player}
                        videoId={current.videoId}
                        paused={videoPaused}
                        onEvent={(event) => {
                          if (livePlayback.current !== playbackKey) return;
                          if (!analyticsPlay.current || analyticsPlay.current.key !== playbackKey || (event.type === 'playing' && analyticsPlay.current.ended)) {
                            analyticsPlay.current = { key: playbackKey, content_id: current.id, attempt_id: analyticsAttemptId(), started: false, ended: false, milestones: new Set() };
                          }
                          const play = analyticsPlay.current;
                          const eventProperties = { content_id: play.content_id, attempt_id: play.attempt_id };
                          if (event.type === 'playing' && !play.started) {
                            play.started = true;
                            track('reel_played', { ...eventProperties, category });
                          }
                          if (event.type === 'milestone' && event.percentage && !play.ended && !play.milestones.has(event.percentage)) {
                            play.milestones.add(event.percentage);
                            track('reel_watch_milestone', { ...eventProperties, percentage: event.percentage });
                          }
                          if ((event.type === 'ended' || event.type === 'error') && !play.ended) {
                            play.ended = true;
                            track('reel_playback_ended', { ...eventProperties, outcome: event.type === 'ended' ? 'completed' : 'failed' });
                          }
                          if (event.type === "ended") {
                            livePlayback.current = "";
                            if (hasNext) {
                              select(index + 1, true);
                            } else {
                              const active = liveOrder.current;
                              if (active) commit({ ...active, completed: true });
                              setStatus("ended");
                            }
                          } else if (event.type === "error") {
                            setStatus("error");
                            setFailure(
                              t(
                                [100, 101, 150].includes(event.code ?? 0)
                                  ? "This video is unavailable in the embedded player. Swipe to continue."
                                  : "Video could not load. Check your connection and retry.",
                              ),
                            );
                          } else if (event.type === "blocked")
                            setStatus("blocked");
                          else if (event.type === "playing")
                            setStatus("playing");
                          else if (event.type === "paused") setStatus("paused");
                          else if (event.type === "ready") setStatus("loading");
                        }}
                      />
                    </View>
                  ) : null}

                  {/* Poster overlay while video buffers so user never sees a black box */}
                  {isActive && status === "loading" && (
                    <View
                      style={[StyleSheet.absoluteFill, s.bufferingOverlay]}
                      pointerEvents="none"
                    >
                      <Image
                        accessibilityLabel={reelItem.youtube.title}
                        source={{ uri: reelItem.youtube.thumbnail }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                      />
                      <View
                        style={[
                          StyleSheet.absoluteFill,
                          { backgroundColor: "rgba(0,0,0,0.38)" },
                        ]}
                      />
                      <View style={s.centerSpinnerBox}>
                        <ActivityIndicator color="#ffb36d" size="large" />
                      </View>
                    </View>
                  )}
                </View>
              );
            }}
          />

          {/* Top Gradient Scrim for Header Readability */}
          <View
            style={[s.topScrimContainer, { height: topScrimHeight }]}
            pointerEvents="none"
          >
            <Svg height="100%" width="100%">
              <Defs>
                <SvgLinearGradient
                  id="topScrimGrad"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <Stop offset="0%" stopColor="#000" stopOpacity="0.75" />
                  <Stop offset="65%" stopColor="#000" stopOpacity="0.25" />
                  <Stop offset="100%" stopColor="#000" stopOpacity="0" />
                </SvgLinearGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="100%"
                height="100%"
                fill="url(#topScrimGrad)"
              />
            </Svg>
          </View>

          {/* Bottom Gradient Scrim for Content Readability */}
          <View
            style={[s.bottomScrimContainer, { height: bottomScrimHeight }]}
            pointerEvents="none"
          >
            <Svg height="100%" width="100%">
              <Defs>
                <SvgLinearGradient
                  id="bottomScrimGrad"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <Stop offset="0%" stopColor="#000" stopOpacity="0" />
                  <Stop offset="40%" stopColor="#000" stopOpacity="0.45" />
                  <Stop offset="100%" stopColor="#000" stopOpacity="0.94" />
                </SvgLinearGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="100%"
                height="100%"
                fill="url(#bottomScrimGrad)"
              />
            </Svg>
          </View>

          {/* Floating Top Bar */}
          <View
            style={[s.floatingTopBar, { top: insets.top + 8 }]}
            pointerEvents="box-none"
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Back")}
              onPress={() => {
                player.current?.pause();
                if (router.canGoBack()) router.back();
                else router.replace("/");
              }}
              style={s.topIconButton}
            >
              <ArrowLeft size={21} color="#fff" />
            </Pressable>

            {/* Category Selector Pill */}
            <TourTarget id="reels.category" style={{ maxWidth: "58%", flexShrink: 1 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Select Category")}
                onPress={() => {
                  void Haptics.impactAsync(
                    Haptics.ImpactFeedbackStyle.Light,
                  ).catch(() => undefined);
                  setShowCategories(true);
                }}
                style={s.categoryPill}
              >
                <SlidersHorizontal size={13} color="#ffb36d" style={{ flexShrink: 0 }} />
                <TextR numberOfLines={1} style={s.categoryPillText}>
                  {activeCategoryTitle}
                </TextR>
                <ChevronDown size={13} color="#ffb36d" style={{ flexShrink: 0 }} />
              </Pressable>
            </TourTarget>

            {/* Sync Indicator or Tour Guide Button */}
            {loading ? (
              <View style={s.topIconButton}>
                <ActivityIndicator color="#ffb36d" size="small" />
              </View>
            ) : (
              <TourHelpButton screenId="reels" night size={40} />
            )}
          </View>

          {/* Right-Hand Floating Action Rail (Reference Style) */}
          <TourTarget
            id="reels.actions"
            style={[
              s.floatingRightRail,
              { bottom: bottomInset },
              compactRail && s.floatingRightRailCompact,
            ]}
            pointerEvents="box-none"
          >
            {/* Category Button */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Categories")}
              onPress={() => {
                void Haptics.impactAsync(
                  Haptics.ImpactFeedbackStyle.Light,
                ).catch(() => undefined);
                setShowCategories(true);
              }}
              style={s.sideAction}
            >
              <View style={[s.sideIconCircle, compactRail && s.sideIconCircleCompact]}>
                <SlidersHorizontal size={compactRail ? 18 : 20} color="#ffb36d" />
              </View>
              <TextR style={s.sideActionLabel} numberOfLines={2}>{t("Category")}</TextR>
            </Pressable>

            {/* Save / Bookmark Button */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(isSaved ? "Saved" : "Save")}
              onPress={() => {
                void Haptics.impactAsync(
                  Haptics.ImpactFeedbackStyle.Medium,
                ).catch(() => undefined);
                void toggleSavedReel(current.id).then(result => {
                  if (result) track('content_saved', { content_type: 'reel', content_id: current.id, saved: result.saved });
                });
              }}
              style={s.sideAction}
            >
              <View
                style={[
                  s.sideIconCircle,
                  compactRail && s.sideIconCircleCompact,
                  isSaved && s.sideIconCircleActive,
                ]}
              >
                <Bookmark
                  size={compactRail ? 19 : 21}
                  color={isSaved ? "#ffb36d" : "#fff"}
                  fill={isSaved ? "#ffb36d" : "transparent"}
                />
              </View>
              <TextR
                style={[s.sideActionLabel, isSaved && { color: "#ffb36d" }]}
                numberOfLines={2}
              >
                {t(isSaved ? "Saved" : "Save")}
              </TextR>
            </Pressable>

            {/* Share Button */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Share")}
              disabled={sharing.busy}
              accessibilityState={{ disabled: sharing.busy, busy: sharing.busy }}
              onPress={() => { track('content_share_requested', { content_type: 'reel', content_id: current.id }); sharing.start({
                thumbnail: current.youtube.thumbnail,
                tagline: t("Discover spiritual wisdom on Aarambh."),
                unavailable: t("Thumbnail unavailable"),
              }, () => {
                livePlayback.current = "";
                player.current?.pause();
                setSharePaused(true);
              }); }}
              style={s.sideAction}
            >
              <View style={[s.sideIconCircle, compactRail && s.sideIconCircleCompact]}>
                {sharing.busy ? <ActivityIndicator color="#fff" /> : <Share2 size={compactRail ? 18 : 20} color="#fff" />}
              </View>
              <TextR style={s.sideActionLabel} numberOfLines={2}>{t("Share")}</TextR>
            </Pressable>

            {/* Play / Replay / Retry Button */}
            {!sharing.busy && ["blocked", "paused", "ended", "error"].includes(status) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(
                  status === "ended"
                    ? "Replay"
                    : status === "error"
                      ? "Retry"
                      : "Play",
                )}
                onPress={() => {
                  setSharePaused(false);
                  if (status === "ended") {
                    const active = liveOrder.current;
                    if (active) commit({ ...active, completed: false });
                    trackControl('reels', 'replay');
                    setAttempt(v => v + 1);
                  } else if (status === "error") {
                    trackControl('reels', 'retry_playback');
                    setAttempt(v => v + 1);
                  }
                  else player.current?.play();
                }}
                style={s.sideAction}
              >
                <View
                  style={[
                    s.sideIconCircle,
                    compactRail && s.sideIconCircleCompact,
                    { backgroundColor: "rgba(255, 179, 109, 0.32)" },
                  ]}
                >
                  {status === "error" ? (
                    <RotateCw size={compactRail ? 18 : 20} color="#ffb36d" />
                  ) : (
                    <Play size={compactRail ? 18 : 20} color="#ffb36d" fill="#ffb36d" />
                  )}
                </View>
                <TextR style={[s.sideActionLabel, { color: "#ffb36d" }]} numberOfLines={2}>
                  {t(
                    status === "ended"
                      ? "Replay"
                      : status === "error"
                        ? "Retry"
                        : "Play",
                  )}
                </TextR>
              </Pressable>
            )}

            {/* Discreet Up/Down Chevrons */}
            <TourTarget id="reels.pager" style={s.chevronCol}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Previous")}
                disabled={index === 0}
                onPress={() => select(index - 1)}
                style={[s.chevronBtn, compactRail && s.chevronBtnCompact, index === 0 && { opacity: 0.28 }]}
              >
                <ChevronUp size={compactRail ? 18 : 20} color="#fff" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Next")}
                disabled={!hasNext}
                onPress={() => select(index + 1)}
                style={[
                  s.chevronBtn,
                  compactRail && s.chevronBtnCompact,
                  !hasNext && { opacity: 0.28 },
                ]}
              >
                <ChevronDown size={compactRail ? 18 : 20} color="#fff" />
              </Pressable>
            </TourTarget>
          </TourTarget>

          {/* Bottom-Left Content Overlay (Video Info) */}
          <View
            style={[s.floatingBottomContent, { bottom: bottomInset }]}
            pointerEvents="box-none"
          >
            <View style={s.channelRow}>
              <View style={s.ytBadge}>
                <TextR style={s.ytBadgeText}>YouTube</TextR>
              </View>
            </View>

            {/* Geeta Reflection / Summary */}
            {!!current.summary && (
              <View style={s.reflectionBox}>
                <BookOpen
                  size={12}
                  color="#ffb36d"
                  style={{ marginTop: 2, marginRight: 5 }}
                />
                <TextR numberOfLines={2} style={s.reflectionText}>
                  {current.summary}
                </TextR>
              </View>
            )}

            {sharing.error && <TextR style={s.errorNotice}>{t("Could not share this reel.")}</TextR>}
            {/* Error Message Notice */}
            {status === "error" && !!failure && (
              <TextR style={s.errorNotice}>{failure}</TextR>
            )}
            {error && <TextR style={s.errorNotice}>{t(error)}</TextR>}
            {checkpointError && <TextR style={s.errorNotice}>{t(checkpointError)}</TextR>}
          </View>

          {/* Category Selector Bottom Sheet Modal */}
          <Modal
            visible={showCategories}
            transparent
            animationType="fade"
            onRequestClose={() => setShowCategories(false)}
          >
            <Pressable
              style={s.modalOverlay}
              onPress={() => setShowCategories(false)}
            >
              <Pressable
                style={[
                  s.modalSheet,
                  { paddingBottom: Math.max(insets.bottom + 16, 28) },
                ]}
                onPress={(e) => e.stopPropagation()}
              >
                <View style={s.modalHeader}>
                  <TextR style={s.modalTitle}>
                    {t("Spiritual Categories")}
                  </TextR>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("Close")}
                    onPress={() => setShowCategories(false)}
                    style={s.modalCloseBtn}
                  >
                    <X size={18} color="#fff" />
                  </Pressable>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                  contentContainerStyle={s.categoriesGrid}
                >
                  {[
                    { id: "all", title: t("All") },
                    { id: "saved", title: t("Saved") },
                    ...catalog.categories.map((c) => ({
                      ...c,
                      title: categoryLabel(c),
                    })),
                  ].map((c) => {
                    const active =
                      c.id === "saved"
                        ? savedOnly
                        : !savedOnly && category === c.id;
                    const count =
                      c.id === "all"
                        ? catalog.reels.length
                        : c.id === "saved"
                          ? saved.length
                          : catalog.reels.filter((r) => r.categoryId === c.id)
                              .length;

                    return (
                      <Pressable
                        key={c.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          void Haptics.impactAsync(
                            Haptics.ImpactFeedbackStyle.Light,
                          ).catch(() => undefined);
                          filter(c.id);
                          setShowCategories(false);
                        }}
                        style={[s.categoryCard, active && s.categoryCardActive]}
                      >
                        <TextR
                          style={[
                            s.categoryCardTitle,
                            active && s.categoryCardTitleActive,
                          ]}
                        >
                          {c.title}
                        </TextR>
                        <View style={s.categoryCardMeta}>
                          <TextR
                            style={[
                              s.categoryCardCount,
                              active && { color: "#332218" },
                            ]}
                          >
                            {count}
                          </TextR>
                          {active && <Check size={16} color="#16110e" />}
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000" },
  pageContainer: {
    width: "100%",
    height: "100%",
    backgroundColor: "#080b0e",
    overflow: "hidden",
  },
  bufferingOverlay: {
    justifyContent: "center",
    alignItems: "center",
  },
  centerSpinnerBox: {
    padding: 16,
    borderRadius: 30,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  topScrimContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  bottomScrimContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  floatingTopBar: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    zIndex: 10,
  },
  topIconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(22, 22, 26, 0.65)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  categoryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "rgba(22, 22, 26, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 179, 109, 0.28)",
    maxWidth: "100%",
  },
  categoryPillText: {
    color: "#fff4ea",
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    flexShrink: 1,
  },
  floatingRightRail: {
    position: "absolute",
    right: 12,
    alignItems: "center",
    gap: 16,
    zIndex: 10,
  },
  floatingRightRailCompact: {
    gap: 10,
  },
  sideAction: {
    alignItems: "center",
    gap: 4,
    maxWidth: 68,
  },
  sideIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(22, 22, 26, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    justifyContent: "center",
    alignItems: "center",
  },
  sideIconCircleCompact: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  sideIconCircleActive: {
    backgroundColor: "rgba(255, 179, 109, 0.28)",
    borderColor: "#ffb36d",
  },
  sideActionLabel: {
    color: "#e8d8cc",
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "500",
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.85)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  chevronCol: {
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  chevronBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(22, 22, 26, 0.55)",
    justifyContent: "center",
    alignItems: "center",
  },
  chevronBtnCompact: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  floatingBottomContent: {
    position: "absolute",
    left: 16,
    right: 84,
    gap: 7,
    zIndex: 10,
  },
  channelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  ytBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(255, 50, 50, 0.8)",
  },
  ytBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  reflectionBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "rgba(28, 22, 19, 0.72)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255, 179, 109, 0.22)",
    marginTop: 2,
  },
  reflectionText: {
    color: "#f0d5be",
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
  },
  errorNotice: {
    color: "#ff9d73",
    fontSize: 12,
    lineHeight: 17,
    backgroundColor: "rgba(35, 18, 14, 0.8)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 3,
  },
  empty: {
    flex: 1,
    padding: 32,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  heading: {
    color: "#fff4e9",
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    textAlign: "center",
    maxWidth: 420,
  },
  dim: {
    color: "#bfae9f",
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 420,
  },
  emptyRetryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: "#ffb36d",
    marginTop: 10,
  },
  emptyRetryText: {
    color: "#16110e",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    width: "100%",
    maxWidth: 540,
    alignSelf: "center",
    maxHeight: "82%",
    backgroundColor: "#19191d",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 20,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16,
  },
  modalTitle: {
    flex: 1,
    minWidth: 0,
    color: "#fff",
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
  },
  modalCloseBtn: {
    padding: 6,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.08)",
    flexShrink: 0,
  },
  categoriesGrid: {
    gap: 9,
  },
  categoryCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 16,
    backgroundColor: "#25252b",
  },
  categoryCardActive: {
    backgroundColor: "#ffb36d",
  },
  categoryCardTitle: {
    flex: 1,
    minWidth: 0,
    color: "#e2d6cd",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
  categoryCardTitleActive: {
    color: "#16110e",
    fontWeight: "700",
  },
  categoryCardMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  categoryCardCount: {
    color: "#9e9188",
    fontSize: 12,
  },
});
