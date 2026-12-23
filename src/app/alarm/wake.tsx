import { track } from "@/analytics/events";
import { localDateKey } from "@/data/gita-verses";
import { useDecorativeMotion } from "@/hooks/use-motion-environment";
import { useLanguage } from "@/i18n/provider";
import { prepareAlarmImage } from "@/services/content-cache";
import { Image } from "expo-image";
import { useNavigation } from "expo-router";
import { Leaf, Sun } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  AppState,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { AruMascot } from "@/components/aru-mascot";
import { TextR } from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import {
  formatWakeClock,
  showScheduledAlarm,
  wakeMood,
} from "@/features/alarm/wake-presentation";
import {
  AwakeningAura,
  LivingTimeSky,
  SwipeUpSnoozePill,
  WAKE_PALETTES,
} from "@/features/alarm/wake-visuals";
import { replaceAppRoute } from "@/navigation/route-actions";
import {
  addAlarmStoppedListener,
  addAlarmTriggeredListener,
  getAlarmPlaybackState,
  getAlarmPresentationState,
  notifyWakeScreenReady,
  snoozeAlarm,
  startMyDay,
  type AlarmPlaybackState,
} from "@/services/alarm";
import { useContent } from "@/state/content-store";
import * as Haptics from "expo-haptics";

const HOLD_DURATION_MS = 1500;

export default function Wake() {
  const { language, t: translate, formatDate } = useLanguage();
  const motion = useDecorativeMotion();
  const navigation = useNavigation("/");
  const { width, height, fontScale } = useWindowDimensions();
  const isSmall = width < 360;
  const isTablet = width >= 768;
  const isCompact = height < 750;
  const isHindi = language === "hi";
  const needsScroll = fontScale > 1.15 || height < 680;

  const { practice, ready: contentReady } = useContent();
  // Pin the first cache-ready teaching for this screen's lifetime.
  const [capturedVerse, setCapturedVerse] = useState<typeof practice | null>(
    () => (contentReady ? practice : null),
  );
  if (contentReady && capturedVerse === null) setCapturedVerse(practice);
  const currentVerse = capturedVerse ?? practice;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    const refresh = () => setNow(new Date());
    const start = () => {
      stop();
      if (AppState.currentState !== "active" || !navigation.isFocused()) return;
      refresh();
      timer = setInterval(refresh, 1_000);
    };
    start();
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") start();
      else stop();
    });
    const focus = navigation.addListener("focus", start);
    const blur = navigation.addListener("blur", stop);
    return () => {
      stop();
      appState.remove();
      focus();
      blur();
    };
  }, [navigation]);

  const [alarmImage, setAlarmImage] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    let release: (() => void) | undefined;
    // Resolve once from local storage. Content sync never changes this session's image.
    const imageSession = getAlarmPresentationState().sessionId;
    const occurrence = Number(imageSession?.split(":")[0]);
    const date =
      Number.isFinite(occurrence) && occurrence > 0
        ? new Date(occurrence)
        : new Date();
    void prepareAlarmImage(localDateKey(date), imageSession)
      .then((image) => {
        if (!alive) {
          image?.release();
          return;
        }
        release = image?.release;
        setAlarmImage(image?.uri ?? null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      release?.();
    };
  }, []);

  const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isScreenReaderEnabled()
      .then((enabled) => {
        if (alive) setScreenReaderEnabled(enabled);
      })
      .catch(() => undefined);
    const listener = AccessibilityInfo.addEventListener(
      "screenReaderChanged",
      setScreenReaderEnabled,
    );
    return () => {
      alive = false;
      listener.remove();
    };
  }, []);

  const [started, setStarted] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [buttonWidth, setButtonWidth] = useState(0);
  const reportedReady = useRef(false);
  const mounted = useRef(true);
  const dismissing = useRef(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hapticPulseTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const [playback, setPlayback] = useState<AlarmPlaybackState>({
    ringing: true,
    triggeredAt: 0,
    scheduledAt: 0,
    volumeProgress: 0,
  });

  // Animated Hold Progress (0 to 1) — drives button sweep, Aru's halo arc, and sky bloom
  const holdProgress = useSharedValue(0);
  const session = useRef(getAlarmPresentationState().sessionId);
  const cancelHold = useCallback(() => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = null;
    hapticPulseTimersRef.current.forEach(clearTimeout);
    hapticPulseTimersRef.current = [];
    cancelAnimation(holdProgress);
    holdProgress.set(0);
    if (mounted.current) setIsHolding(false);
  }, [holdProgress]);

  useEffect(() => {
    mounted.current = true;
    const refresh = () =>
      getAlarmPlaybackState()
        .then(setPlayback)
        .catch(() => undefined);
    refresh();
    const timer = setInterval(refresh, 1_000);
    const triggered = addAlarmTriggeredListener(setPlayback);
    const stopped = addAlarmStoppedListener((event) => {
      if (event.sessionId && event.sessionId !== session.current) return;
      cancelHold();
      setPlayback((state) => ({ ...state, ringing: false }));
      if (
        event.reason === "notification-stop" ||
        event.reason === "timeout" ||
        event.reason === "snoozed"
      ) {
        if (navigation.isFocused()) replaceAppRoute(navigation, "/");
      }
    });
    const foreground = AppState.addEventListener("change", (state) => {
      if (state !== "active") cancelHold();
    });
    const blur = navigation.addListener("blur", cancelHold);
    const back = BackHandler.addEventListener(
      "hardwareBackPress",
      () => getAlarmPresentationState().active,
    );
    return () => {
      clearInterval(timer);
      mounted.current = false;
      cancelHold();
      triggered?.remove();
      stopped?.remove();
      back.remove();
      foreground.remove();
      blur();
      hapticPulseTimersRef.current.forEach(clearTimeout);
    };
  }, [cancelHold, navigation]);

  const handleStartDay = async () => {
    if (dismissing.current) return;
    const expectedSession = session.current;
    const state = getAlarmPresentationState();
    if (
      !expectedSession ||
      !mounted.current ||
      !navigation.isFocused() ||
      AppState.currentState !== "active" ||
      !state.active ||
      !["wake", "breathe", "gita"].includes(state.stage ?? "") ||
      state.sessionId !== expectedSession
    )
      return;

    dismissing.current = true;
    setStarted(true);

    try {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}

    try {
      const result = await startMyDay(expectedSession);
      const latest = getAlarmPresentationState();
      if (
        !mounted.current ||
        !navigation.isFocused() ||
        AppState.currentState !== "active" ||
        !latest.active ||
        latest.sessionId !== expectedSession
      )
        return;
      if (
        !replaceAppRoute(
          navigation,
          result.stage === "gita" ? "/gita" : "/breathe",
          { entry: "alarm" },
        )
      ) {
        throw new Error(
          translate("The breathing screen is not ready. Please try again."),
        );
      }
      track("alarm_wake_action", { action: "start_day", outcome: "succeeded" });
    } catch (error) {
      track("alarm_wake_action", { action: "start_day", outcome: "failed" });
      if (!mounted.current) return;
      dismissing.current = false;
      setStarted(false);
      const latest = getAlarmPresentationState();
      if (
        !navigation.isFocused() ||
        AppState.currentState !== "active" ||
        !latest.active ||
        latest.sessionId !== expectedSession
      )
        return;
      Alert.alert(
        translate("Could not continue the ritual. Please retry."),
        error instanceof Error &&
          error.message === "Update the Android app to restore ritual progress."
          ? translate("Update the Android app to restore ritual progress.")
          : translate("Your progress is preserved. Try again to continue."),
      );
    }
  };

  const onPressIn = () => {
    if (started || dismissing.current) return;
    cancelHold();
    setIsHolding(true);

    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}

    holdProgress.set(
      withTiming(1, {
        duration: HOLD_DURATION_MS,
        easing: Easing.linear,
      }),
    );

    // Rhythmic charging haptic pulses at 500ms and 1000ms
    hapticPulseTimersRef.current.forEach(clearTimeout);
    hapticPulseTimersRef.current = [
      setTimeout(() => {
        try {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch {}
      }, 500),
      setTimeout(() => {
        try {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } catch {}
      }, 1000),
    ];

    holdTimerRef.current = setTimeout(() => {
      handleStartDay();
    }, HOLD_DURATION_MS);
  };

  const onPressOut = () => {
    if (started || dismissing.current) return;
    setIsHolding(false);

    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    hapticPulseTimersRef.current.forEach(clearTimeout);
    hapticPulseTimersRef.current = [];

    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    } catch {}

    cancelAnimation(holdProgress);
    holdProgress.set(withSpring(0, { damping: 15, stiffness: 220 }));
  };

  const mood = wakeMood(now);
  const palette = WAKE_PALETTES[mood];
  const formatted = formatWakeClock(now);
  // Explicit zone keeps the shared formatter cache correct after timezone changes.
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dateLabel = formatDate(now, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  });
  const scheduledLabel = showScheduledAlarm(now.getTime(), playback.scheduledAt)
    ? formatDate(new Date(playback.scheduledAt), {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone,
      })
    : null;

  // Responsive stage & mascot sizing: aru_start_my_day_wake.webp is 300×533 portrait
  // with transparent padding around Aru (~72% visible height), so mascotSize is
  // intentionally larger than stageSize to match the bold HTML preview hero ratio.
  const stageSize =
    isSmall || height < 680 ? 236 : isCompact ? 264 : isTablet ? 336 : 292;
  const mascotSize =
    isSmall || height < 680 ? 246 : isCompact ? 280 : isTablet ? 364 : 318;
  const effectiveVolume =
    playback.volumeProgress > 0 ? playback.volumeProgress : 0.72;

  const animatedFillStyle = useAnimatedStyle(() => {
    const p = holdProgress.value;
    if (buttonWidth > 0) {
      return { width: p * buttonWidth };
    }
    return { width: `${p * 100}%` };
  });

  const animatedEdgeStyle = useAnimatedStyle(() => {
    const p = holdProgress.value;
    return {
      left: buttonWidth > 0 ? p * buttonWidth : `${p * 100}%`,
      opacity: p > 0.01 && p < 0.995 ? 1 : 0,
    };
  });

  const animatedFaceStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: withSpring(isHolding ? 2.2 : 0, {
          damping: 16,
          stiffness: 280,
        }),
      },
    ],
  }));

  const animatedScaleStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: withSpring(isHolding ? 0.985 : 1, {
          damping: 15,
          stiffness: 240,
        }),
      },
    ],
  }));

  const holdLabel = started
    ? translate("Awakening your day…")
    : isHolding
      ? translate("Keep holding to awaken…")
      : translate("Hold to start my day");

  const content = (
    <View
      style={[
        s.singleViewportContainer,
        needsScroll && { flex: undefined, gap: 18, paddingBottom: 16 },
      ]}
      onLayout={() => {
        if (reportedReady.current) return;
        reportedReady.current = true;
        void notifyWakeScreenReady().catch(() => undefined);
      }}
    >
      {/* ─── 1. Header: Clean Enlarged Responsive Clock ──────────────────── */}
      <View style={[s.topContainer, isCompact && { marginTop: 4 }]}>
        <View style={s.timeRow}>
          <TextR
            serif
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            style={[
              s.time,
              { color: palette.ink },
              isSmall && { fontSize: 60, lineHeight: 66, letterSpacing: -1.6 },
              !isSmall && isCompact && { fontSize: 66, lineHeight: 72 },
              isTablet && { fontSize: 92, lineHeight: 98, letterSpacing: -2.6 },
            ]}
          >
            {formatted.time}
          </TextR>
          <TextR
            style={[
              s.meridiem,
              { color: palette.meridiem },
              isSmall && { fontSize: 18, lineHeight: 22, marginLeft: 6 },
              !isSmall && isCompact && { fontSize: 20, lineHeight: 24 },
              isTablet && { fontSize: 26, lineHeight: 32, marginLeft: 10 },
            ]}
          >
            {formatted.meridiem}
          </TextR>
        </View>

        {scheduledLabel && (
          <TextR style={[s.scheduledSubtitle, { color: palette.muted }]}>
            {translate("Alarm set for {time}", { time: scheduledLabel })}
          </TextR>
        )}
        <TextR
          style={[
            s.subtitle,
            { color: palette.muted },
            isSmall && { fontSize: 12.5, lineHeight: 18 },
          ]}
        >
          {dateLabel} · {translate("Awaken with Dharma")}
        </TextR>
      </View>

      {/* ─── 2. Hero Aru Mascot inside Living Awakening Aura ─────────────── */}
      <View style={s.mascotHero}>
        <AwakeningAura
          size={stageSize}
          palette={palette}
          ringing={playback.ringing}
          volumeProgress={effectiveVolume}
          holdProgress={holdProgress}
          motion={motion}
        >
          {alarmImage && !imageFailed ? (
            <Image
              source={{ uri: alarmImage }}
              style={{ width: mascotSize, height: mascotSize }}
              contentFit="contain"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <AruMascot
              clip="start_my_day_wake"
              size={mascotSize}
              loop
              muted
              glow={false}
              interactive
            />
          )}
        </AwakeningAura>
      </View>

      {/* ─── 3. Unified Sankalpa Wisdom Card (Complete 2-line Shloka) ─────── */}
      <View
        style={[
          s.sankalpaCard,
          {
            backgroundColor: palette.cardBg,
            borderColor: palette.cardBorder,
            borderTopColor: palette.cardTopBevel,
            borderBottomColor: palette.cardBottomLip,
            shadowColor: palette.cardShadow,
            shadowOpacity: palette.isDark ? 0.42 : 0.1,
          },
        ]}
      >
        {/* Subtle inner radial warmth wash */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 360 180"
            preserveAspectRatio="none"
          >
            <Defs>
              <RadialGradient
                id="wakeCardGlow"
                cx="50%"
                cy="0%"
                rx="78%"
                ry="70%"
              >
                <Stop
                  offset="0%"
                  stopColor={palette.cardGlow}
                  stopOpacity={palette.isDark ? 0.14 : 0.44}
                />
                <Stop
                  offset="100%"
                  stopColor={palette.cardGlow}
                  stopOpacity="0"
                />
              </RadialGradient>
            </Defs>
            <Rect width="360" height="180" fill="url(#wakeCardGlow)" />
          </Svg>
        </View>

        <View style={s.sankalpaInner}>
          <TextR
            style={[
              s.gitaRefText,
              {
                color: palette.refColor,
                letterSpacing: isHindi ? 0 : 0.7,
              },
            ]}
          >
            {translate("chapterVerse", {
              chapter: currentVerse.chapter,
              verse: currentVerse.verse,
            })}
          </TextR>

          <TextR
            serif
            style={[
              s.sanskritFull,
              { color: palette.verseColor },
              isSmall && { fontSize: 15, lineHeight: 23 },
            ]}
          >
            {currentVerse.sanskrit.trim()}
          </TextR>

          {/* Ornamental diamond divider (matches Daily Gita) */}
          <View style={s.ornamentRow}>
            <View
              style={[s.ornamentLine, { backgroundColor: palette.dividerLine }]}
            />
            <View
              style={[s.ornamentDot, { backgroundColor: palette.dividerLine }]}
            />
            <View
              style={[
                s.ornamentDiamond,
                { backgroundColor: palette.dividerDot },
              ]}
            />
            <View
              style={[s.ornamentDot, { backgroundColor: palette.dividerLine }]}
            />
            <View
              style={[s.ornamentLine, { backgroundColor: palette.dividerLine }]}
            />
          </View>

          <TextR
            style={[
              s.takeawayText,
              { color: palette.takeawayColor },
              isSmall && { fontSize: 13.5, lineHeight: 20 },
            ]}
          >
            “{currentVerse.takeaway}”
          </TextR>
        </View>
      </View>

      {/* ─── 4. Tactile Hold-to-Awaken Hero Action + Quiet Snooze Below ───── */}
      <View style={s.actions}>
        <Animated.View style={[s.holdOuterWrap, animatedScaleStyle]}>
          {/* Outer sculpted 3D shell: wraps smoothly around the rounded corners */}
          <View
            style={[
              s.holdShell3D,
              {
                backgroundColor: palette.btnLip,
                shadowColor: palette.btnShadow,
                shadowOpacity: palette.isDark ? 0.45 : 0.16,
              },
              isSmall && { borderRadius: 27 },
            ]}
          >
            <Animated.View style={[s.holdFaceWrap, animatedFaceStyle]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={translate(
                  screenReaderEnabled
                    ? "Start my day"
                    : "Hold for 1.5 seconds to start morning ritual",
                )}
                disabled={started}
                accessibilityState={{ disabled: started, busy: started }}
                onLayout={(event) => {
                  const nextWidth = Math.round(event.nativeEvent.layout.width);
                  if (nextWidth > 0 && nextWidth !== buttonWidth) {
                    setButtonWidth(nextWidth);
                  }
                }}
                onPress={() => {
                  if (screenReaderEnabled) {
                    cancelHold();
                    void handleStartDay();
                  }
                }}
                accessibilityActions={[
                  { name: "activate", label: translate("Start my day") },
                ]}
                onAccessibilityAction={(event) => {
                  if (event.nativeEvent.actionName === "activate") {
                    cancelHold();
                    void handleStartDay();
                  }
                }}
                {...{
                  onKeyDown: (event: {
                    key?: string;
                    repeat?: boolean;
                    nativeEvent?: { key: string; repeat?: boolean };
                    preventDefault(): void;
                  }) => {
                    // SDK 57's RN keyboard events expose nativeEvent; web exposes key directly.
                    const key = event.nativeEvent?.key ?? event.key;
                    if (
                      (key === "Enter" || key === " ") &&
                      !(event.nativeEvent?.repeat ?? event.repeat)
                    ) {
                      event.preventDefault();
                      cancelHold();
                      void handleStartDay();
                    }
                  },
                }}
                onPressIn={onPressIn}
                onPressOut={onPressOut}
                style={[
                  s.primaryButton,
                  {
                    backgroundColor: palette.btnSurfaceBottom,
                    borderColor: palette.btnFaceBorder,
                  },
                  isSmall && { minHeight: 52, borderRadius: 26 },
                ]}
              >
                {/* Soft light app-theme surface gradient at rest */}
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Svg width="100%" height="100%" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient
                        id="wakeHoldSurfaceGrad"
                        x1="0%"
                        y1="0%"
                        x2="0%"
                        y2="100%"
                      >
                        <Stop offset="0%" stopColor={palette.btnSurfaceTop} />
                        <Stop
                          offset="100%"
                          stopColor={palette.btnSurfaceBottom}
                        />
                      </LinearGradient>
                    </Defs>
                    <Rect
                      width="100%"
                      height="100%"
                      fill="url(#wakeHoldSurfaceGrad)"
                    />
                  </Svg>
                </View>

                {/* Base content (deep warm ink on light 3D pill) */}
                <View style={s.buttonContent}>
                  <Sun
                    size={isSmall ? 19 : 22}
                    color={palette.btnInk}
                    strokeWidth={2.3}
                    style={{ flexShrink: 0 }}
                  />
                  <TextR
                    textBreakStrategy="simple"
                    style={[
                      s.primaryText,
                      {
                        color: palette.btnInk,
                        letterSpacing: isHindi ? 0 : 0.25,
                      },
                      isSmall && { fontSize: 14.5, lineHeight: 20 },
                    ]}
                  >
                    {holdLabel}
                  </TextR>
                </View>

                {/* Darker rich saffron progress sweep with dual-layer white text wipe */}
                <Animated.View
                  style={[
                    s.holdFillProgress,
                    { backgroundColor: palette.btnStart },
                    animatedFillStyle,
                  ]}
                  pointerEvents="none"
                >
                  {buttonWidth > 0 && (
                    <View
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        bottom: 0,
                        width: buttonWidth,
                      }}
                    >
                      <Svg
                        width={buttonWidth}
                        height="100%"
                        preserveAspectRatio="none"
                      >
                        <Defs>
                          <LinearGradient
                            id="wakeHoldFillGrad"
                            x1="0%"
                            y1="0%"
                            x2="100%"
                            y2="100%"
                          >
                            <Stop offset="0%" stopColor={palette.btnStart} />
                            <Stop offset="100%" stopColor={palette.btnEnd} />
                          </LinearGradient>
                        </Defs>
                        <Rect
                          width={buttonWidth}
                          height="100%"
                          fill="url(#wakeHoldFillGrad)"
                        />
                      </Svg>
                      <View
                        style={[
                          s.buttonContentOverlay,
                          { width: buttonWidth },
                        ]}
                      >
                        <Sun
                          size={isSmall ? 19 : 22}
                          color={C.white}
                          strokeWidth={2.3}
                          style={{ flexShrink: 0 }}
                        />
                        <TextR
                          textBreakStrategy="simple"
                          style={[
                            s.primaryText,
                            {
                              color: C.white,
                              letterSpacing: isHindi ? 0 : 0.25,
                            },
                            isSmall && { fontSize: 14.5, lineHeight: 20 },
                          ]}
                        >
                          {holdLabel}
                        </TextR>
                      </View>
                    </View>
                  )}
                </Animated.View>

                <Animated.View
                  style={[s.holdLeadingEdge, animatedEdgeStyle]}
                  pointerEvents="none"
                />
              </Pressable>
            </Animated.View>
          </View>
        </Animated.View>

        {playback.snoozeAvailable && (
          <SwipeUpSnoozePill
            palette={palette}
            label={translate("Snooze · 5 min")}
            releaseLabel={translate("Release to snooze 5 min")}
            swipeHint={translate("Swipe up to snooze")}
            disabled={started}
            compact={isSmall}
            motion={motion}
            onDragStart={cancelHold}
            onSnooze={async () => {
              const id = session.current;
              if (
                !id ||
                dismissing.current ||
                !navigation.isFocused() ||
                AppState.currentState !== "active"
              )
                return;
              try {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              dismissing.current = true;
              cancelHold();
              setStarted(true);
              try {
                await snoozeAlarm(id);
                track("alarm_wake_action", {
                  action: "snooze",
                  outcome: "succeeded",
                });
                if (
                  mounted.current &&
                  navigation.isFocused() &&
                  !getAlarmPresentationState().active
                )
                  replaceAppRoute(navigation, "/");
              } catch {
                track("alarm_wake_action", {
                  action: "snooze",
                  outcome: "failed",
                });
                const latest = getAlarmPresentationState();
                if (
                  mounted.current &&
                  navigation.isFocused() &&
                  latest.active &&
                  latest.sessionId === id
                ) {
                  setStarted(false);
                  Alert.alert(translate("Could not snooze. Please retry."));
                }
              } finally {
                dismissing.current = false;
              }
            }}
          />
        )}

        {/* Quiet Micro-Instruction */}
        <View style={s.footerInfo}>
          <Leaf
            size={12}
            color={palette.muted}
            strokeWidth={2}
            style={{ flexShrink: 0, opacity: 0.78 }}
          />
          <TextR
            style={[
              s.strictNote,
              { color: palette.muted },
              isSmall && { fontSize: 10.5, lineHeight: 15 },
            ]}
          >
            {translate("Keep holding for 1.5s to awaken mind & body")}
          </TextR>
        </View>
      </View>
    </View>
  );

  return (
    <View style={[s.root, { backgroundColor: palette.skyBottom }]}>
      <LivingTimeSky
        palette={palette}
        volumeProgress={effectiveVolume}
        holdProgress={holdProgress}
      />
      <SafeAreaView
        style={s.safeArea}
        edges={["top", "bottom", "left", "right"]}
      >
        {needsScroll ? (
          <ScrollView
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </SafeAreaView>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 18,
  },
  singleViewportContainer: {
    flex: 1,
    justifyContent: "space-between",
    width: "100%",
    maxWidth: 500,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },

  // ─── Header & Living Time ───────────────────────────────────────────────────
  topContainer: {
    alignItems: "center",
    marginTop: 14,
    width: "100%",
  },
  timeRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  time: {
    fontSize: 76,
    lineHeight: 82,
    fontWeight: "300",
    letterSpacing: -2.2,
    fontVariant: ["tabular-nums"],
  },
  meridiem: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "600",
    letterSpacing: 1.0,
    marginLeft: 8,
  },
  scheduledSubtitle: {
    marginTop: 4,
    paddingHorizontal: 10,
    fontSize: 12.5,
    lineHeight: 17,
    textAlign: "center",
    fontWeight: "500",
    opacity: 0.78,
  },
  subtitle: {
    marginTop: 3,
    paddingHorizontal: 10,
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: "center",
    fontWeight: "500",
  },

  // ─── Mascot Hero ────────────────────────────────────────────────────────────
  mascotHero: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 200,
    overflow: "visible",
  },

  // ─── Unified Sankalpa Card ──────────────────────────────────────────────────
  sankalpaCard: {
    borderRadius: 26,
    borderWidth: 1,
    borderBottomWidth: 2,
    overflow: "hidden",
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
    marginBottom: 16,
  },
  sankalpaInner: {
    paddingHorizontal: 20,
    paddingVertical: 17,
    alignItems: "center",
  },
  gitaRefText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 7,
  },
  sanskritFull: {
    fontSize: 16.5,
    lineHeight: 25,
    fontWeight: "600",
    textAlign: "center",
  },
  ornamentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    width: "100%",
    marginVertical: 11,
  },
  ornamentLine: {
    flex: 1,
    maxWidth: 56,
    height: StyleSheet.hairlineWidth + 0.5,
  },
  ornamentDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
  },
  ornamentDiamond: {
    width: 6.5,
    height: 6.5,
    borderRadius: 1,
    transform: [{ rotate: "45deg" }],
  },
  takeawayText: {
    fontSize: 14.5,
    lineHeight: 22,
    fontStyle: "italic",
    textAlign: "center",
    fontWeight: "500",
  },

  // ─── Hero Hold Button, Quiet Snooze & Micro-Hint ────────────────────────────
  actions: {
    alignItems: "center",
    gap: 11,
  },
  holdOuterWrap: {
    width: "100%",
  },
  holdShell3D: {
    width: "100%",
    borderRadius: 30,
    paddingTop: 1,
    paddingHorizontal: 1,
    paddingBottom: 3.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  holdFaceWrap: {
    width: "100%",
  },
  primaryButton: {
    width: "100%",
    minHeight: 56,
    borderRadius: 29,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
    justifyContent: "center",
  },
  holdFillProgress: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    overflow: "hidden",
    zIndex: 2,
  },
  holdLeadingEdge: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 4,
    marginLeft: -2,
    backgroundColor: "rgba(255, 255, 255, 0.55)",
    zIndex: 3,
  },
  buttonContent: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 20,
    paddingVertical: 13,
    zIndex: 1,
  },
  buttonContentOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  primaryText: {
    flexShrink: 1,
    paddingHorizontal: 6,
    fontSize: 15.5,
    lineHeight: 22,
    fontWeight: "600",
    textAlign: "center",
  },
  footerInfo: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
  },
  strictNote: {
    flexShrink: 1,
    paddingRight: 2,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "500",
    opacity: 0.82,
    textAlign: "center",
  },
});
