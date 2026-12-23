import { track } from "@/analytics/events";
import { localDateKey } from "@/data/gita-verses";
import { useDecorativeMotion } from "@/hooks/use-motion-environment";
import { useLanguage } from "@/i18n/provider";
import { prepareAlarmImage } from "@/services/content-cache";
import { Image } from "expo-image";
import { useNavigation } from "expo-router";
import { AlarmClock, Sun } from "lucide-react-native";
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
  ReduceMotion,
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

import { TextR } from "@/components/ritual-ui";
import {
  formatWakeClock,
  showScheduledAlarm,
  wakeMood,
} from "@/features/alarm/wake-presentation";
import {
  AwakeningAura,
  AwakeningTransition,
  LivingTimeSky,
  SwipeUpSnoozePill,
  WAKE_PALETTES,
  WakeCompanion,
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
  const [awakening, setAwakening] = useState(false);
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

  // One shared progress value coordinates the sun, button, aura and sky.
  const holdProgress = useSharedValue(0);
  const transitionProgress = useSharedValue(0);
  const session = useRef(getAlarmPresentationState().sessionId);
  const clearHoldTimers = useCallback(() => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = null;
    hapticPulseTimersRef.current.forEach(clearTimeout);
    hapticPulseTimersRef.current = [];
  }, []);
  const cancelHold = useCallback(() => {
    clearHoldTimers();
    cancelAnimation(holdProgress);
    cancelAnimation(transitionProgress);
    holdProgress.set(0);
    transitionProgress.set(0);
    if (mounted.current) {
      setIsHolding(false);
      setAwakening(false);
    }
  }, [clearHoldTimers, holdProgress, transitionProgress]);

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
      // Native dismissal during a successful hold must not reset its final bloom.
      if (event.reason !== "start-my-day" || !dismissing.current) cancelHold();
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
    const blur = navigation.addListener("blur", () => {
      if (dismissing.current) clearHoldTimers();
      else cancelHold();
    });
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
  }, [cancelHold, clearHoldTimers, navigation]);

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
    ) {
      cancelHold();
      return;
    }

    dismissing.current = true;
    clearHoldTimers();
    setStarted(true);
    setAwakening(true);
    setIsHolding(false);
    cancelAnimation(holdProgress);
    holdProgress.set(1);
    if (motion) {
      transitionProgress.set(
        withTiming(1, {
          duration: 320,
          easing: Easing.inOut(Easing.ease),
        }),
      );
    }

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
      cancelHold();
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
    if (started || dismissing.current || screenReaderEnabled) return;
    cancelHold();
    setIsHolding(true);

    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}

    holdProgress.set(
      withTiming(1, {
        duration: HOLD_DURATION_MS,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.Never,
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
    if (started || dismissing.current || screenReaderEnabled) return;
    setIsHolding(false);

    clearHoldTimers();

    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    } catch {}

    cancelAnimation(holdProgress);
    holdProgress.set(
      motion
        ? withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) })
        : 0,
    );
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
  const scheduledClock = showScheduledAlarm(now.getTime(), playback.scheduledAt)
    ? formatWakeClock(new Date(playback.scheduledAt))
    : null;
  const scheduledLabel = scheduledClock
    ? scheduledClock.time + " " + scheduledClock.meridiem
    : null;

  const stageSize =
    Math.min(
      width - 36,
      isTablet
        ? 360
        : height < 680
          ? 220
          : isCompact
            ? 252
            : height < 840
              ? 288
              : 318,
    ) -
    (playback.snoozeAvailable && !isTablet ? 16 : 0) -
    (fontScale > 1.15 ? 18 : 0);
  const mascotHeight = Math.round(stageSize * 0.84);
  const mascotWidth = Math.round((mascotHeight * 234) / 335);
  const effectiveVolume = Number.isFinite(playback.volumeProgress)
    ? playback.volumeProgress
    : 0;

  const animatedFillStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, holdProgress.value));
    if (buttonWidth > 0) {
      return { width: p * buttonWidth };
    }
    return { width: `${p * 100}%` };
  });

  const animatedEdgeStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, holdProgress.value));
    return {
      left: buttonWidth > 0 ? p * buttonWidth : `${p * 100}%`,
      opacity: p > 0.01 && p < 0.995 ? 1 : 0,
    };
  });

  const animatedFaceStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: withSpring(isHolding && motion ? 1.5 : 0, {
          damping: 16,
          stiffness: 280,
        }),
      },
    ],
  }));

  const animatedScaleStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: withSpring(isHolding && motion ? 0.985 : 1, {
          damping: 15,
          stiffness: 240,
        }),
      },
    ],
  }));

  const sunStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: (motion ? holdProgress.value * 115 : 0) + "deg" },
      { scale: 1 + (motion ? holdProgress.value * 0.13 : 0) },
    ],
  }));

  const holdLabel = awakening
    ? translate("Awakening your day…")
    : isHolding
      ? translate("Keep holding to awaken…")
      : translate(
          screenReaderEnabled ? "Start my day" : "Hold to start my day",
        );

  const content = (
    <View style={s.ritualContent}>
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

        {(scheduledLabel || playback.ringing) && (
          <View
            style={[
              s.alarmPill,
              {
                backgroundColor: palette.chipBg,
                borderColor: palette.chipBorder,
              },
            ]}
          >
            <AlarmClock size={14} color={palette.meridiem} strokeWidth={2} />
            <TextR style={[s.scheduledSubtitle, { color: palette.chipFg }]}>
              {scheduledLabel
                ? translate("Alarm set for {time}", { time: scheduledLabel })
                : translate("Alarm ringing")}
            </TextR>
          </View>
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
      <View style={[s.mascotHero, { minHeight: stageSize }]}>
        <AwakeningAura
          size={stageSize}
          palette={palette}
          ringing={playback.ringing && !awakening}
          volumeProgress={effectiveVolume}
          holdProgress={holdProgress}
          motion={motion}
        >
          {alarmImage && !imageFailed ? (
            <Image
              source={{ uri: alarmImage }}
              style={{ width: stageSize * 0.9, height: stageSize * 0.9 }}
              contentFit="contain"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <WakeCompanion
              width={mascotWidth}
              height={mascotHeight}
              motion={motion && !awakening}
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
            shadowOpacity: palette.isDark ? 0.18 : 0.065,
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
                  stopOpacity={palette.isDark ? 0.17 : 0.3}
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

          <TextR style={[s.intentionLabel, { color: palette.refColor }]}>
            {translate("Today's affirmation")}
          </TextR>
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
    </View>
  );

  const actions = (
    <View style={s.actions}>
      <Animated.View style={[s.holdOuterWrap, animatedScaleStyle]}>
        {/* Outer sculpted 3D shell: wraps smoothly around the rounded corners */}
        <View
          style={[
            s.holdShell3D,
            {
              backgroundColor: palette.btnLip,
              shadowColor: palette.btnShadow,
              shadowOpacity: palette.isDark ? 0.36 : 0.18,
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
              {/* Rich saffron action gradient */}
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

              {/* High-contrast label and shared sun animation */}
              <View style={s.buttonContent}>
                <Animated.View style={[s.sunIcon, sunStyle]}>
                  <Sun
                    size={isSmall ? 21 : 24}
                    color={palette.btnInk}
                    strokeWidth={2}
                  />
                </Animated.View>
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

              {/* Golden charge with a matching, high-contrast foreground */}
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
                      style={[s.buttonContentOverlay, { width: buttonWidth }]}
                    >
                      <Animated.View style={[s.sunIcon, sunStyle]}>
                        <Sun
                          size={isSmall ? 21 : 24}
                          color="#4D2714"
                          strokeWidth={2}
                        />
                      </Animated.View>
                      <TextR
                        textBreakStrategy="simple"
                        style={[
                          s.primaryText,
                          {
                            color: "#4D2714",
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
                style={[s.holdLeadingGlow, animatedEdgeStyle]}
                pointerEvents="none"
              >
                <Svg width="22" height="100%" preserveAspectRatio="none">
                  <Defs>
                    <LinearGradient
                      id="wakeLeadingGlow"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="0%"
                    >
                      <Stop stopColor="#FFF3C9" stopOpacity={0} />
                      <Stop
                        offset="65%"
                        stopColor="#FFF3C9"
                        stopOpacity={0.85}
                      />
                      <Stop offset="100%" stopColor="#FFF3C9" stopOpacity={0} />
                    </LinearGradient>
                  </Defs>
                  <Rect width="22" height="100%" fill="url(#wakeLeadingGlow)" />
                </Svg>
              </Animated.View>
            </Pressable>
          </Animated.View>
        </View>
      </Animated.View>

      {/* Quiet Micro-Instruction */}
      <View style={s.footerInfo}>
        <TextR
          style={[
            s.strictNote,
            { color: palette.muted },
            isSmall && { fontSize: 10.5, lineHeight: 15 },
          ]}
        >
          {translate(
            screenReaderEnabled ? "Tap to start" : "Hold for 1.5 seconds",
          )}
        </TextR>
      </View>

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
        <View
          style={s.singleViewportContainer}
          onLayout={() => {
            if (reportedReady.current) return;
            reportedReady.current = true;
            void notifyWakeScreenReady().catch(() => undefined);
          }}
        >
          <ScrollView
            style={s.scrollBody}
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {content}
          </ScrollView>
          {actions}
        </View>
      </SafeAreaView>
      <AwakeningTransition
        progress={transitionProgress}
        holdProgress={holdProgress}
        motion={motion}
        label={translate("Awakening your day…")}
      />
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
  scrollBody: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  ritualContent: {
    flexGrow: 1,
    flexShrink: 0,
  },
  singleViewportContainer: {
    flex: 1,
    justifyContent: "space-between",
    width: "100%",
    maxWidth: 500,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 14,
  },

  // ─── Header & Living Time ───────────────────────────────────────────────────
  topContainer: {
    alignItems: "center",
    marginTop: 10,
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
    fontSize: 78,
    lineHeight: 86,
    fontWeight: "300",
    letterSpacing: -2.2,
    fontVariant: ["tabular-nums"],
  },
  meridiem: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "600",
    letterSpacing: 0.6,
    marginLeft: 8,
  },
  alarmPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderRadius: 20,
    maxWidth: "100%",
  },
  scheduledSubtitle: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    fontWeight: "600",
  },
  subtitle: {
    marginTop: 7,
    paddingHorizontal: 10,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
    fontWeight: "500",
  },

  // ─── Mascot Hero ────────────────────────────────────────────────────────────
  mascotHero: {
    flexGrow: 1,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 200,
    overflow: "visible",
  },

  // ─── Unified Sankalpa Card ──────────────────────────────────────────────────
  sankalpaCard: {
    borderRadius: 26,
    borderWidth: 1,
    overflow: "hidden",
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
    marginBottom: 14,
  },
  sankalpaInner: {
    paddingHorizontal: 18,
    paddingVertical: 15,
    alignItems: "center",
  },
  gitaRefText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  sanskritFull: {
    fontSize: 17,
    lineHeight: 28,
    fontWeight: "500",
    textAlign: "center",
  },
  ornamentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    width: "100%",
    marginVertical: 9,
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
  intentionLabel: {
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 5,
  },
  takeawayText: {
    fontSize: 14.5,
    lineHeight: 23,
    textAlign: "center",
    fontWeight: "500",
  },

  // ─── Hero Hold Button, Quiet Snooze & Micro-Hint ────────────────────────────
  actions: {
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
    paddingTop: 4,
  },
  holdOuterWrap: {
    width: "100%",
  },
  holdShell3D: {
    width: "100%",
    borderRadius: 30,
    padding: 1,
    shadowRadius: 19,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  holdFaceWrap: {
    width: "100%",
  },
  primaryButton: {
    width: "100%",
    minHeight: 58,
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
  holdLeadingGlow: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 22,
    marginLeft: -11,
    zIndex: 3,
  },
  sunIcon: {
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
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
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "700",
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
    textAlign: "center",
  },
});
