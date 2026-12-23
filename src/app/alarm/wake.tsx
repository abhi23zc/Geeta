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
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { TextR } from "@/components/ritual-ui";
import {
  SUNRISE_INITIAL_PROGRESS,
  sunriseDuringHold,
} from "@/features/alarm/sunrise-motion";
import {
  formatWakeClock,
  showScheduledAlarm,
} from "@/features/alarm/wake-presentation";
import {
  AwakeningTransition,
  SnoozeSlider,
  SUNRISE_PALETTE,
  SunriseHero,
  SunriseScene,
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
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function Wake() {
  const { language, t: translate } = useLanguage();
  const motion = useDecorativeMotion();
  const navigation = useNavigation("/");
  const { width, height, fontScale } = useWindowDimensions();
  const isSmall = width < 360;
  const isTablet = width >= 768;
  const isCompact = height < 720;
  const isHindi = language === "hi";
  const horizontalPad = isSmall ? 14 : isTablet ? 28 : 18;
  const verticalPad = isCompact ? 10 : isTablet ? 24 : 14;
  const containerMaxWidth = isTablet ? 560 : 500;
  const buttonHeight = isSmall ? 52 : isTablet ? 62 : 56;
  const buttonRadius = buttonHeight / 2;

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
  const ambientSunrise = useSharedValue(SUNRISE_INITIAL_PROGRESS);
  const holdSunriseOrigin = useSharedValue(SUNRISE_INITIAL_PROGRESS);
  const sunriseHolding = useSharedValue(false);
  const sunrise = useDerivedValue(() =>
    sunriseHolding.value
      ? sunriseDuringHold(holdSunriseOrigin.value, holdProgress.value)
      : ambientSunrise.value,
  );

  // A continuous sunrise stops at the current light level whenever a hold is cancelled.
  const preserveSunrise = useCallback(() => {
    if (!sunriseHolding.get()) return;
    const current = sunrise.get();
    ambientSunrise.set(current);
    sunriseHolding.set(false);
  }, [ambientSunrise, sunrise, sunriseHolding]);

  const resumeAmbientSunrise = useCallback(() => {
    const from = ambientSunrise.get();
    const cycleRiseMs = 56_000;
    const cycleHoldMs = 2_000;
    const cycleResetMs = 2_000;
    const remaining = Math.max(
      0,
      ((1 - from) / (1 - SUNRISE_INITIAL_PROGRESS)) * cycleRiseMs,
    );
    const repeatCycle = withRepeat(
      withSequence(
        withTiming(1, { duration: cycleRiseMs, easing: Easing.linear }),
        withDelay(
          cycleHoldMs,
          withTiming(SUNRISE_INITIAL_PROGRESS, {
            duration: cycleResetMs,
            easing: Easing.inOut(Easing.cubic),
          }),
        ),
      ),
      -1,
      false,
    );
    ambientSunrise.set(
      from >= 1
        ? withSequence(
            withDelay(
              cycleHoldMs,
              withTiming(SUNRISE_INITIAL_PROGRESS, {
                duration: cycleResetMs,
                easing: Easing.inOut(Easing.cubic),
              }),
            ),
            repeatCycle,
          )
        : withSequence(
            withTiming(1, { duration: remaining, easing: Easing.linear }),
            withDelay(
              cycleHoldMs,
              withTiming(SUNRISE_INITIAL_PROGRESS, {
                duration: cycleResetMs,
                easing: Easing.inOut(Easing.cubic),
              }),
            ),
            repeatCycle,
          ),
    );
  }, [ambientSunrise]);

  useEffect(() => {
    if (!motion || isHolding || started) return;
    resumeAmbientSunrise();
    return () => cancelAnimation(ambientSunrise);
  }, [ambientSunrise, resumeAmbientSunrise, motion, isHolding, started]);

  const session = useRef(getAlarmPresentationState().sessionId);
  const clearHoldTimers = useCallback(() => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = null;
    hapticPulseTimersRef.current.forEach(clearTimeout);
    hapticPulseTimersRef.current = [];
  }, []);
  const cancelHold = useCallback(() => {
    clearHoldTimers();
    preserveSunrise();
    cancelAnimation(holdProgress);
    cancelAnimation(transitionProgress);
    holdProgress.set(0);
    transitionProgress.set(0);
    if (mounted.current) {
      setIsHolding(false);
      setAwakening(false);
    }
  }, [clearHoldTimers, holdProgress, preserveSunrise, transitionProgress]);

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
    cancelAnimation(ambientSunrise);
    ambientSunrise.set(1);
    sunriseHolding.set(false);
    cancelAnimation(holdProgress);
    holdProgress.set(1);
    if (motion) {
      transitionProgress.set(
        withTiming(1, {
          duration: 650,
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
    cancelAnimation(ambientSunrise);
    holdSunriseOrigin.set(ambientSunrise.get());
    sunriseHolding.set(true);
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
    preserveSunrise();
    setIsHolding(false);
    if (motion) resumeAmbientSunrise();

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

  const palette = SUNRISE_PALETTE;
  const formatted = formatWakeClock(now);
  const scheduledClock = showScheduledAlarm(now.getTime(), playback.scheduledAt)
    ? formatWakeClock(new Date(playback.scheduledAt))
    : null;
  const scheduledLabel = scheduledClock
    ? scheduledClock.time + " " + scheduledClock.meridiem
    : null;

  const timeFontSize = isTablet ? 90 : isSmall ? 58 : isCompact ? 64 : 74;
  const timeLineHeight = Math.round(timeFontSize * 1.1);
  const meridiemFontSize = isTablet ? 26 : isSmall ? 17 : isCompact ? 19 : 21;
  const meridiemLineHeight = Math.round(meridiemFontSize * 1.2);

  const stageSize = Math.round(
    Math.max(
      176,
      Math.min(
        isTablet ? 350 : 292,
        height * (isCompact ? 0.28 : 0.33),
        width * (isTablet ? 0.56 : 0.72),
      ) - (fontScale > 1.15 ? 20 : 0),
    ),
  );
  const stageWidth = Math.min(width - horizontalPad * 2, isTablet ? 504 : 464);
  const mascotWidth = Math.round((stageSize * 180) / 285);
  const mascotHeight = Math.round((mascotWidth * 335) / 234);

  const animatedFillStyle = useAnimatedStyle(() => ({
    width: buttonWidth * Math.min(1, Math.max(0, holdProgress.value)),
  }));

  const animatedScaleStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: withTiming(isHolding && motion ? 1.5 : 0, {
          duration: motion ? 140 : 0,
        }),
      },
      {
        scale: withTiming(isHolding && motion ? 0.985 : 1, {
          duration: motion ? 140 : 0,
        }),
      },
    ],
  }));

  const sunStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: (motion ? holdProgress.value * 65 : 0) + "deg" }],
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
      <View
        style={[
          s.topContainer,
          { marginTop: isCompact ? 4 : isTablet ? 16 : 10 },
        ]}
      >
        <View style={s.timeRow}>
          <TextR
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[
              s.time,
              {
                color: palette.ink,
                fontSize: timeFontSize,
                lineHeight: timeLineHeight,
                letterSpacing: isSmall ? -1.6 : isTablet ? -2.6 : -2.2,
              },
            ]}
          >
            {formatted.time}
          </TextR>
          <TextR
            style={[
              s.meridiem,
              {
                color: palette.meridiem,
                fontSize: meridiemFontSize,
                lineHeight: meridiemLineHeight,
                marginLeft: isSmall ? 6 : isTablet ? 10 : 8,
              },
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
                marginTop: isCompact ? 8 : 10,
                paddingHorizontal: isSmall ? 11 : 14,
              },
            ]}
          >
            <AlarmClock size={14} color={palette.meridiem} strokeWidth={2} />
            <TextR
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={[s.scheduledSubtitle, { color: palette.chipFg }]}
            >
              {awakening
                ? translate("Good Morning")
                : scheduledLabel
                  ? translate("Alarm set for {time}", { time: scheduledLabel })
                  : translate("Alarm ringing")}
            </TextR>
          </View>
        )}
      </View>

      {/* ─── 2. Hero Aru Mascot inside Living Awakening Aura ─────────────── */}
      <View
        style={[
          s.mascotHero,
          {
            minHeight: stageSize,
            marginVertical: isCompact ? 2 : 6,
          },
        ]}
      >
        <SunriseHero
          width={stageWidth}
          height={stageSize}
          sunrise={sunrise}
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
        </SunriseHero>
      </View>

      {/* ─── 3. Unified Sankalpa Wisdom Card (Complete 2-line Shloka) ─────── */}
      <View
        style={[
          s.sankalpaCard,
          {
            borderColor: palette.cardBorder,
            borderRadius: isSmall ? 22 : isTablet ? 28 : 25,
            marginBottom: isCompact ? 10 : 12,
            shadowColor: palette.cardShadow,
            shadowOpacity: 0.15,
          },
        ]}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient
                id="sunriseCard"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <Stop stopColor="#5A3B2B" stopOpacity={0.875} />
                <Stop offset="100%" stopColor="#38271F" stopOpacity={0.863} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#sunriseCard)" />
          </Svg>
        </View>

        <View
          style={[
            s.sankalpaInner,
            {
              paddingHorizontal: isSmall ? 14 : isTablet ? 24 : 18,
              paddingTop: isCompact ? 13 : isTablet ? 20 : 16,
              paddingBottom: isCompact ? 13 : isTablet ? 20 : 16,
            },
          ]}
        >
          <TextR
            style={[
              s.gitaRefText,
              {
                color: palette.refColor,
                fontSize: isSmall ? 11.5 : isTablet ? 13.5 : 12.5,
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
              {
                color: palette.verseColor,
                fontSize: isSmall ? 14.5 : isTablet ? 18 : 16,
                lineHeight: isSmall ? 23 : isTablet ? 31 : 27,
              },
            ]}
          >
            {currentVerse.sanskrit.trim()}
          </TextR>

          {/* Ornamental diamond divider (matches Daily Gita) */}
          <View style={[s.ornamentRow, { marginVertical: isCompact ? 8 : 10 }]}>
            <View
              style={[s.ornamentLine, { backgroundColor: palette.dividerLine }]}
            />
            <View
              style={[
                s.ornamentDiamond,
                { backgroundColor: palette.dividerDot },
              ]}
            />
            <View
              style={[s.ornamentLine, { backgroundColor: palette.dividerLine }]}
            />
          </View>

          <TextR
            style={[
              s.intentionLabel,
              {
                color: palette.refColor,
                fontSize: isSmall ? 11 : isTablet ? 12.5 : 11.5,
              },
            ]}
          >
            {translate("Today's affirmation")}
          </TextR>
          <TextR
            style={[
              s.takeawayText,
              {
                color: palette.takeawayColor,
                fontSize: isSmall ? 12.5 : isTablet ? 15 : 13.5,
                lineHeight: isSmall ? 20 : isTablet ? 25 : 22,
              },
            ]}
          >
            “{currentVerse.takeaway}”
          </TextR>
        </View>
      </View>
    </View>
  );

  const actions = (
    <View
      style={[
        s.actions,
        {
          gap: isCompact ? 10 : isTablet ? 14 : 12,
          paddingTop: isCompact ? 2 : 4,
        },
      ]}
    >
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={translate(
          screenReaderEnabled
            ? "Start my day"
            : "Hold for 1.5 seconds to start morning ritual",
        )}
        disabled={started}
        accessibilityState={{ disabled: started, busy: started }}
        onLayout={(event) => {
          const width = Math.max(0, event.nativeEvent.layout.width - 3);
          setButtonWidth(width);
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
            backgroundColor: palette.btnSurface,
            borderColor: palette.btnFaceBorder,
            borderTopColor: palette.btnHighlight,
            borderBottomColor: palette.btnBevelBottom,
            borderBottomWidth: isHolding ? 1.5 : 3,
            shadowColor: palette.btnShadow,
            minHeight: buttonHeight,
            borderRadius: buttonRadius,
          },
          animatedScaleStyle,
        ]}
      >
        {/* Warm saffron wash grows across the ivory surface. */}
        <View
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: buttonRadius, overflow: "hidden" },
          ]}
          pointerEvents="none"
        >
          <Animated.View
            style={[
              s.holdFillProgress,
              { backgroundColor: palette.btnStart },
              animatedFillStyle,
            ]}
          >
            {buttonWidth > 0 && (
              <Svg width={buttonWidth} height="100%" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient
                    id="wakeIvoryFillGrad"
                    x1="0%"
                    y1="35%"
                    x2="100%"
                    y2="65%"
                  >
                    <Stop offset="0%" stopColor={palette.btnStart} />
                    <Stop offset="100%" stopColor={palette.btnEnd} />
                  </LinearGradient>
                </Defs>
                <Rect
                  width="100%"
                  height="100%"
                  fill="url(#wakeIvoryFillGrad)"
                />
              </Svg>
            )}
          </Animated.View>
        </View>

        {/* Clean tactile label and sunrise icon matching other screens */}
        <View
          style={[
            s.buttonContent,
            {
              paddingHorizontal: isSmall ? 14 : 20,
              paddingVertical: isSmall ? 11 : 13,
            },
          ]}
        >
          <Animated.View style={[s.sunIcon, sunStyle]}>
            <Sun
              size={isSmall ? 20 : isTablet ? 25 : 23}
              color={palette.btnInk}
              strokeWidth={2}
            />
          </Animated.View>
          <TextR
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            textBreakStrategy="simple"
            style={[
              s.primaryText,
              {
                color: palette.btnInk,
                fontSize: isSmall ? 14 : isTablet ? 16.5 : 15,
                lineHeight: isSmall ? 20 : isTablet ? 24 : 22,
                letterSpacing: isHindi ? 0 : 0.25,
              },
            ]}
          >
            {holdLabel}
          </TextR>
        </View>
      </AnimatedPressable>

      {playback.snoozeAvailable && (
        <SnoozeSlider
          label={translate("Snooze for 5 minutes")}
          releaseLabel={translate("Release to snooze")}
          swipeHint={translate("Slide right to snooze")}
          disabled={started}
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
      <SunriseScene sunrise={sunrise} motion={motion} />
      <SafeAreaView
        style={s.safeArea}
        edges={["top", "bottom", "left", "right"]}
      >
        <View
          style={[
            s.singleViewportContainer,
            {
              maxWidth: containerMaxWidth,
              paddingHorizontal: horizontalPad,
              paddingTop: verticalPad,
              paddingBottom: verticalPad,
            },
          ]}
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
        label={translate(
          getAlarmPresentationState().stage === "gita"
            ? "Awakening your day…"
            : "PREPARE YOUR BREATH",
        )}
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
    alignSelf: "center",
  },

  // ─── Header & Living Time ───────────────────────────────────────────────────
  topContainer: {
    alignItems: "center",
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
    flexShrink: 1,
    fontWeight: "400",
    fontVariant: ["tabular-nums"],
  },
  meridiem: {
    flexShrink: 0,
    fontWeight: "600",
    letterSpacing: 0.6,
  },
  alarmPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 20,
    maxWidth: "100%",
  },
  scheduledSubtitle: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    fontWeight: "600",
  },

  // ─── Mascot Hero ────────────────────────────────────────────────────────────
  mascotHero: {
    flexGrow: 1,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 176,
    overflow: "visible",
  },

  // ─── Unified Sankalpa Card ──────────────────────────────────────────────────
  sankalpaCard: {
    width: "100%",
    borderWidth: 1,
    overflow: "hidden",
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  sankalpaInner: {
    alignItems: "center",
  },
  gitaRefText: {
    lineHeight: 18,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  sanskritFull: {
    fontWeight: "500",
    textAlign: "center",
  },
  ornamentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    width: "100%",
  },
  ornamentLine: {
    flex: 1,
    maxWidth: 43,
    height: StyleSheet.hairlineWidth + 0.5,
  },
  ornamentDiamond: {
    width: 6.5,
    height: 6.5,
    borderRadius: 1,
    transform: [{ rotate: "45deg" }],
  },
  intentionLabel: {
    lineHeight: 17,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 4,
  },
  takeawayText: {
    textAlign: "center",
    fontWeight: "500",
  },

  // ─── Hero Hold Button & Quiet Snooze ────────────────────────────────────────
  actions: {
    width: "100%",
    alignItems: "center",
    flexShrink: 0,
  },
  primaryButton: {
    width: "100%",
    borderWidth: 1.5,
    position: "relative",
    justifyContent: "center",
    shadowRadius: 12,
    shadowOpacity: 0.24,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  holdFillProgress: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    overflow: "hidden",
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
    gap: 8,
  },
  primaryText: {
    flexShrink: 1,
    paddingHorizontal: 4,
    fontWeight: "700",
    textAlign: "center",
  },
});
