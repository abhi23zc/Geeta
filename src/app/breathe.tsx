import { analyticsAttemptId, track, trackControl } from "@/analytics/events";
import { TextR } from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import {
  BreathPhaseTrack,
  BreathingAru,
  breathingAmplitude,
  BreathWaveCurve,
  LivingDawnSky,
  LotusMandala,
  SessionProgress,
  phaseAccentColor,
} from "@/features/breathing/sanctuary-visuals";
import { OnboardingButton } from "@/features/onboarding/button";
import {
  TourHelpButton,
  TourTarget,
  useScreenTour,
} from "@/features/screen-tour";
import { useLanguage } from "@/i18n/provider";
import { replaceAppRoute } from "@/navigation/route-actions";
import {
  canSkipAlarmBreathing,
  completeRewardStage,
  getAlarmPresentationState,
  getRewardOccurrence,
  getRitualCheckpoint,
  hasInvalidRitualCheckpoint,
  saveRitualCheckpoint,
  setAlarmRitualStage,
  skipAlarmBreathing,
} from "@/services/alarm";
import {
  BREATHING_PHASE_SECONDS,
  BREATHING_PREPARATION_SECONDS as PREPARATION_SECONDS,
  BREATHING_ROUND_SECONDS as ROUND_SECONDS,
  BREATHING_ROUNDS as TOTAL_ROUNDS,
  BREATHING_SESSION_SECONDS as TOTAL_SESSION_SEC,
  breathingFrame,
} from "@/services/breathing";
import {
  breathingEntryState,
  type BreathingCheckpoint,
} from "@/services/ritual-checkpoint";
import { useGitaProgress } from "@/state/gita-store";
import * as Haptics from "expo-haptics";
import {
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
} from "expo-router";
import {
  CheckCircle2,
  ChevronLeft,
  Pause,
  Play,
  SkipForward,
  Timer,
} from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  useDerivedValue,
  ReduceMotion,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// ── Pranayama Configuration ───────────────────────────────────────────────────
const phases = [
  {
    key: "inhale",
    label: "Inhale",
    seconds: BREATHING_PHASE_SECONDS[0],
    prompt:
      "Inhale deeply & gently through nostrils, filling abdomen and chest.",
    accentColor: C.saffron,
  },
  {
    key: "hold",
    label: "Hold",
    seconds: BREATHING_PHASE_SECONDS[1],
    prompt:
      "Gently retain the breath at the crest, resting in absolute tranquility.",
    accentColor: "#D98A36",
  },
  {
    key: "exhale",
    label: "Exhale",
    seconds: BREATHING_PHASE_SECONDS[2],
    prompt: "Slowly release breath through nose, relaxing mind and shoulders.",
    accentColor: "#C96452",
  },
] as const;

type BreathingLifecycle = "preparing" | "active" | "complete";

// ─── 3D Tactile Round Button ──────────────────────────────────────────────────
function TactileRoundButton({
  onPress,
  children,
  size = 42,
  style,
  accessibilityLabel,
}: {
  onPress: () => void;
  children: React.ReactNode;
  size?: number;
  style?: any;
  accessibilityLabel?: string;
}) {
  const { text: translateText } = useLanguage();
  const pressed = useSharedValue(0);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: withSpring(pressed.value ? 2.5 : 0, {
          damping: 14,
          stiffness: 240,
        }),
      },
      {
        scale: withSpring(pressed.value ? 0.94 : 1, {
          damping: 14,
          stiffness: 240,
        }),
      },
    ],
    shadowOffset: {
      width: 0,
      height: withSpring(pressed.value ? 1.5 : 4, {
        damping: 14,
        stiffness: 240,
      }),
    },
    shadowOpacity: withSpring(pressed.value ? 0.08 : 0.14, {
      damping: 14,
      stiffness: 240,
    }),
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={translateText(accessibilityLabel)}
      onPress={onPress}
      onPressIn={() => {
        pressed.value = 1;
      }}
      onPressOut={() => {
        pressed.value = 0;
      }}
      style={[
        s.tactileBtnBase,
        { width: size, height: size, borderRadius: size / 2 },
        animStyle,
        style,
      ]}
    >
      <View style={s.btnGlossHighlight} />
      {children}
      <View style={s.btnBottomBevel} />
    </AnimatedPressable>
  );
}

export default function Breathe() {
  const { t: translate, text: translateText, language } = useLanguage();
  const navigation = useNavigation("/");
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const reduceMotion = !!useReducedMotion();
  const isSmall = width < 360;
  const isTablet = width >= 768;
  const isCompact = height < 750;
  const isTall = height >= 820;

  const { completeBreathing } = useGitaProgress();
  const { entry } = useLocalSearchParams<{ entry?: "alarm" | "manual" }>();
  const rewardOccurrence = useRef(getRewardOccurrence());
  const [sessionId] = useState(() =>
    entry === "alarm" ? getAlarmPresentationState().sessionId : null,
  );
  const [restored] = useState(() => {
    const c = getRitualCheckpoint("breathe");
    return entry === "alarm" && c?.stage === "breathe" ? c : null;
  });
  const [checkpointError, setCheckpointError] = useState(() =>
    hasInvalidRitualCheckpoint("breathe")
      ? "Saved practice could not be restored. This phase has restarted."
      : "",
  );
  const [initial] = useState(() => breathingEntryState(restored));
  const [lifecycle, setLifecycle] = useState<BreathingLifecycle>(
    initial.lifecycle,
  );
  const lifecycleRef = useRef<BreathingLifecycle>(initial.lifecycle);
  const [preparationSecondsLeft, setPreparationSecondsLeft] = useState(
    initial.preparation,
  );
  const preparationRemaining = useRef(initial.preparation);
  const preparationEpoch = useRef(0);
  const [preparationCycle, setPreparationCycle] = useState(0);
  const [elapsedTotalSeconds, setElapsedTotalSeconds] = useState(
    initial.elapsed,
  );
  const elapsed = useRef(initial.elapsed);
  const elapsedMs = useRef(initial.elapsed * 1000);
  const [paused, setPaused] = useState(false);
  const continuing = useRef(false);
  const skipDialog = useRef(false);
  const [showSkipDialog, setShowSkipDialog] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [skipError, setSkipError] = useState(false);
  const dismissSkip = useCallback(() => {
    if (continuing.current) return;
    skipDialog.current = false;
    setShowSkipDialog(false);
    setSkipError(false);
  }, []);
  const checkpoint = useRef<BreathingCheckpoint | null>(null);
  const persist = useCallback(
    async (override?: Partial<BreathingCheckpoint>) => {
      const value = checkpoint.current;
      if (!value) return;
      await saveRitualCheckpoint({
        ...value,
        elapsed: elapsed.current,
        preparation: preparationRemaining.current,
        ...override,
      });
    },
    [],
  );
  useEffect(() => {
    checkpoint.current = sessionId
      ? {
          version: 1,
          sessionId,
          stage: "breathe",
          elapsed: elapsedTotalSeconds,
          preparation: preparationRemaining.current,
          lifecycle,
        }
      : null;
    if (sessionId && (elapsedTotalSeconds % 5 === 0 || lifecycle !== "active"))
      void persist()
        .then(() =>
          setCheckpointError((error) =>
            error === "Could not save ritual progress. Please retry."
              ? ""
              : error,
          ),
        )
        .catch(() =>
          setCheckpointError("Could not save ritual progress. Please retry."),
        );
  }, [elapsedTotalSeconds, lifecycle, persist, sessionId]);
  useEffect(
    () => () => {
      void persist(
        elapsed.current === TOTAL_SESSION_SEC
          ? { lifecycle: "complete" }
          : breathingEntryState(null),
      ).catch(() => undefined);
    },
    [persist],
  );
  const [focused, setFocused] = useState(false);
  const focusedRef = useRef(false);
  const [foreground, setForeground] = useState(
    AppState.currentState === "active",
  );
  const completionHandled = useRef(false);
  const appState = useRef(AppState.currentState);
  const resetPreparation = useCallback(() => {
    if (elapsed.current === TOTAL_SESSION_SEC) return;
    lifecycleRef.current = "preparing";
    preparationEpoch.current += 1;
    setPreparationCycle(preparationEpoch.current);
    elapsed.current = 0;
    elapsedMs.current = 0;
    setPaused(false);
    preparationRemaining.current = PREPARATION_SECONDS;
    setElapsedTotalSeconds(0);
    setPreparationSecondsLeft(PREPARATION_SECONDS);
    setLifecycle("preparing");
    void persist(breathingEntryState(null)).catch(() =>
      setCheckpointError("Could not save ritual progress. Please retry."),
    );
  }, [persist]);

  const preparing = lifecycle === "preparing";
  const tour = useScreenTour("breathe", {
    enabled: entry !== "alarm" && lifecycle !== "complete",
  });
  const active =
    lifecycle === "active" &&
    focused &&
    foreground &&
    !showSkipDialog &&
    !tour.active &&
    !paused;
  const complete = lifecycle === "complete";
  const [analyticsId] = useState(analyticsAttemptId);
  const startedAnalytics = useRef(false);
  const analyticsEntry = entry === "alarm" ? "alarm" : "manual";
  useEffect(() => {
    if (!active || startedAnalytics.current) return;
    startedAnalytics.current = true;
    track("breathing_started", {
      attempt_id: analyticsId,
      entry_point: analyticsEntry,
    });
  }, [active, analyticsEntry, analyticsId]);

  // Single clock driving exact 4–4–6 pranayama phases.
  const { phaseIndex, secondsLeft, currentRound } =
    breathingFrame(elapsedTotalSeconds);
  const phase = phases[phaseIndex];
  // The same clock drives the mascot, infinity pearl, phase meters and session timer.
  const stageSize = Math.min(
    width - 34,
    isTablet ? 392 : isCompact ? 276 : isTall ? 344 : 316,
  );
  const mascotWidth = Math.round(stageSize * 0.53);
  const sessionProgress = useSharedValue(initial.elapsed);
  const roundProgress = useDerivedValue(() =>
    sessionProgress.value >= TOTAL_SESSION_SEC
      ? 1
      : (sessionProgress.value % ROUND_SECONDS) / ROUND_SECONDS,
  );
  const breathAmp = useDerivedValue(() =>
    breathingAmplitude(roundProgress.value),
  );
  const celebrateScale = useSharedValue(0.75);

  useEffect(() => {
    if (preparing) sessionProgress.value = 0;
    else if (complete) sessionProgress.value = TOTAL_SESSION_SEC;
    if (!active) return;

    const base = elapsedMs.current;
    const started = performance.now();
    sessionProgress.value = base / 1000;
    sessionProgress.value = withTiming(TOTAL_SESSION_SEC, {
      duration: TOTAL_SESSION_SEC * 1000 - base,
      easing: Easing.linear,
      reduceMotion: ReduceMotion.Never,
    });

    const tick = () => {
      if (
        appState.current !== "active" ||
        !focusedRef.current ||
        skipDialog.current ||
        lifecycleRef.current !== "active"
      )
        return;
      elapsedMs.current = Math.min(
        TOTAL_SESSION_SEC * 1000,
        base + performance.now() - started,
      );
      const seconds = Math.floor(elapsedMs.current / 1000);
      if (seconds === elapsed.current) return;
      elapsed.current = seconds;
      setElapsedTotalSeconds(seconds);
      if (seconds === TOTAL_SESSION_SEC) {
        lifecycleRef.current = "complete";
        setLifecycle("complete");
      }
    };
    const timer = setInterval(tick, 50);
    return () => {
      clearInterval(timer);
      cancelAnimation(sessionProgress);
      if (
        lifecycleRef.current === "active" &&
        focusedRef.current &&
        appState.current === "active"
      ) {
        elapsedMs.current = Math.min(
          TOTAL_SESSION_SEC * 1000 - 1,
          base + performance.now() - started,
        );
        elapsed.current = Math.floor(elapsedMs.current / 1000);
        setElapsedTotalSeconds(elapsed.current);
        sessionProgress.value = elapsedMs.current / 1000;
      }
    };
  }, [active, preparing, complete, sessionProgress]);

  // Preparation seconds countdown with tactile pulses.
  useEffect(() => {
    if (
      !preparing ||
      !focused ||
      !foreground ||
      showSkipDialog ||
      tour.active ||
      paused
    )
      return;
    const epoch = preparationEpoch.current;
    let remaining = preparationRemaining.current;
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}

    const timer = setInterval(() => {
      if (
        appState.current !== "active" ||
        !focusedRef.current ||
        skipDialog.current ||
        lifecycleRef.current !== "preparing" ||
        epoch !== preparationEpoch.current
      )
        return;
      remaining -= 1;
      preparationRemaining.current = remaining;
      if (remaining === 0) {
        clearInterval(timer);
        try {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } catch {}
        lifecycleRef.current = "active";
        setLifecycle("active");
      } else {
        try {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch {}
        setPreparationSecondsLeft(remaining);
      }
    }, 1_000);
    return () => clearInterval(timer);
  }, [
    focused,
    foreground,
    preparationCycle,
    preparing,
    showSkipDialog,
    tour.active,
    paused,
  ]);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      setFocused(true);
      return () => {
        focusedRef.current = false;
        setFocused(false);
        dismissSkip();
        resetPreparation();
      };
    }, [dismissSkip, resetPreparation]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      appState.current = nextState;
      setForeground(nextState === "active");
      if (nextState !== "active") {
        dismissSkip();
        resetPreparation();
      }
    });
    return () => subscription.remove();
  }, [dismissSkip, resetPreparation]);

  // Rhythmic phase haptics for eyes-closed pacing
  const prevPhaseKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!active) {
      prevPhaseKeyRef.current = null;
      return;
    }

    if (prevPhaseKeyRef.current !== phase.key) {
      prevPhaseKeyRef.current = phase.key;
      try {
        if (phase.key === "inhale") {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } else if (phase.key === "hold") {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
        } else {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      } catch {}
    } else if (
      phase.key !== "hold" &&
      secondsLeft > 0 &&
      secondsLeft < phase.seconds &&
      secondsLeft % 2 === 0
    ) {
      // Gentle mid-phase cadence pulse for eyes-closed pacing
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
      } catch {}
    }
  }, [active, phase.key, phase.seconds, secondsLeft]);

  // Completion handler
  useEffect(() => {
    if (!complete || completionHandled.current) return;
    completionHandled.current = true;

    try {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}

    completeBreathing();
    track("breathing_completed", {
      entry_point: analyticsEntry,
      attempt_id: analyticsId,
      duration_seconds: TOTAL_SESSION_SEC,
      round_count: TOTAL_ROUNDS,
    });

    celebrateScale.value = withSequence(
      withTiming(1.06, { duration: 360, easing: Easing.out(Easing.ease) }),
      withTiming(1, { duration: 280, easing: Easing.inOut(Easing.ease) }),
    );
  }, [
    complete,
    completeBreathing,
    celebrateScale,
    analyticsEntry,
    analyticsId,
  ]);

  const animatedCelebrateStyle = useAnimatedStyle(() => ({
    transform: [{ scale: celebrateScale.value }],
  }));

  const handleContinueToGita = useCallback(() => {
    if (
      elapsed.current < TOTAL_SESSION_SEC ||
      continuing.current ||
      !navigation.isFocused()
    )
      return;
    if (
      sessionId &&
      (getAlarmPresentationState().sessionId !== sessionId ||
        getAlarmPresentationState().stage !== "breathe")
    )
      return;
    continuing.current = true;
    const occurrence = rewardOccurrence.current;
    const save = persist({
      elapsed: TOTAL_SESSION_SEC,
      preparation: 0,
      lifecycle: "complete",
    }).then(() =>
      entry === "alarm" && occurrence?.id && !occurrence.test
        ? completeRewardStage(occurrence.id, "breathe")
        : true,
    );
    void save
      .then((ok) => {
        if (!ok)
          throw new Error(
            translate("Could not save ritual progress. Please retry."),
          );
        if (sessionId) return setAlarmRitualStage("gita", sessionId);
      })
      .then(() => {
        if (!navigation.isFocused()) return;
        replaceAppRoute(navigation, "/gita", {
          entry: entry === "alarm" ? "alarm" : "manual",
        });
      })
      .catch(() => {
        setLifecycle("complete");
        Alert.alert(
          translate("Progress"),
          translate("Could not save ritual progress. Please retry."),
        );
      })
      .finally(() => {
        continuing.current = false;
      });
  }, [entry, navigation, persist, sessionId, translate]);

  const offerSkip = useCallback(() => {
    if (
      continuing.current ||
      elapsed.current >= TOTAL_SESSION_SEC ||
      !focusedRef.current ||
      appState.current !== "active"
    )
      return;
    trackControl("breathing", "offer_skip");
    skipDialog.current = true;
    setShowSkipDialog(true);
  }, []);

  const confirmSkip = useCallback(async () => {
    if (
      !skipDialog.current ||
      continuing.current ||
      !focusedRef.current ||
      appState.current !== "active"
    )
      return;
    if (entry === "alarm" && !sessionId) return;
    continuing.current = true;
    setSkipping(true);
    setSkipError(false);
    try {
      if (sessionId) await skipAlarmBreathing(sessionId);
      track("breathing_skipped", {
        entry_point: analyticsEntry,
        attempt_id: analyticsId,
        duration_seconds: elapsed.current,
      });
      if (navigation.isFocused())
        replaceAppRoute(navigation, "/gita", {
          entry: entry === "alarm" ? "alarm" : "manual",
        });
      skipDialog.current = false;
      setShowSkipDialog(false);
    } catch {
      setSkipError(true);
    } finally {
      continuing.current = false;
      setSkipping(false);
    }
  }, [analyticsEntry, analyticsId, entry, navigation, sessionId]);

  const exitToHome = useCallback(() => {
    if (startedAnalytics.current && elapsed.current < TOTAL_SESSION_SEC) {
      track("breathing_exited", {
        entry_point: analyticsEntry,
        attempt_id: analyticsId,
        duration_seconds: elapsed.current,
      });
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    replaceAppRoute(navigation, "/");
  }, [analyticsEntry, analyticsId, navigation]);

  const formatMinSec = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${m}:${String(sec).padStart(2, "0")}`;
  };

  const headerBtnSize = isSmall ? 36 : isTablet ? 46 : isCompact ? 38 : 42;
  const headerIconSize = isSmall ? 16 : isTablet ? 20 : 18;
  const enableScroll = height < 840 || fontScale > 1.15 || isSmall;
  const currentAccent = preparing ? C.saffron : phaseAccentColor(phaseIndex);

  const mainBody = (
    <View
      style={[
        s.singleViewportContainer,
        { paddingBottom: Math.max(insets.bottom + 14, 20) },
        enableScroll && { flex: undefined, gap: 18 },
      ]}
    >
      {/* ─── 1. Top Header Row with Glowing 3-Bead Mala Tracker ────────────── */}
      <View style={s.topHeaderRow}>
        <TactileRoundButton
          onPress={exitToHome}
          accessibilityLabel={translate("Back to Home")}
          size={headerBtnSize}
          style={{ flexShrink: 0 }}
        >
          <ChevronLeft size={headerIconSize} color={C.ink} />
        </TactileRoundButton>

        <View style={s.headerRightGroup}>
          <View
            style={[
              s.beadTrackerPill,
              isSmall && {
                paddingHorizontal: 10,
                paddingVertical: 5,
                gap: 6,
              },
            ]}
          >
            <TextR
              textBreakStrategy="simple"
              style={[
                s.beadTrackerText,
                isSmall && { fontSize: 10.5, lineHeight: 15 },
              ]}
            >
              {translate("Round")} {currentRound}/{TOTAL_ROUNDS}
            </TextR>
            <View style={s.beadsRow}>
              {Array.from({ length: TOTAL_ROUNDS }).map((_, i) => {
                const isCompleted = i + 1 < currentRound || complete;
                const isCurrent = i + 1 === currentRound && !complete;
                return (
                  <View
                    key={i}
                    style={[
                      s.beadDot,
                      isCompleted && s.beadDotCompleted,
                      isCurrent && s.beadDotCurrent,
                    ]}
                  >
                    {isCompleted && <View style={s.beadSpark} />}
                    {isCurrent && <View style={s.beadActiveCore} />}
                  </View>
                );
              })}
            </View>
          </View>
          {entry !== "alarm" && (
            <TourHelpButton screenId="breathe" size={headerBtnSize} />
          )}
        </View>
      </View>

      {checkpointError ? (
        <Pressable
          accessibilityRole="button"
          style={s.checkpointNotice}
          onPress={() => {
            void persist()
              .then(() => setCheckpointError(""))
              .catch(() =>
                setCheckpointError(
                  "Could not save ritual progress. Please retry.",
                ),
              );
          }}
        >
          <TextR accessibilityRole="alert" style={s.checkpointErrorText}>
            {translateText(checkpointError)}
          </TextR>
        </Pressable>
      ) : null}

      {/* ─── 2. Lotus mandala and breathing companion ───────────────────── */}
      <TourTarget
        id="breathe.orb"
        style={[s.sanctumCenter, enableScroll && { flex: 0 }]}
      >
        <View
          style={[
            s.orbStage,
            { width: stageSize, height: (stageSize * 316) / 344 },
          ]}
        >
          <LotusMandala
            size={stageSize}
            breathAmp={breathAmp}
            reduceMotion={reduceMotion}
          />
          {/* Center Aru Mascot OR Serene Countdown */}
          <View style={s.aruInOrb} pointerEvents="none">
            <View
              style={{
                opacity: preparing ? 0 : 1,
                marginTop: stageSize * 0.05,
              }}
            >
              <BreathingAru
                width={mascotWidth}
                roundProgress={roundProgress}
                breathAmp={breathAmp}
                reduceMotion={reduceMotion}
              />
            </View>
            {preparing && (
              <Animated.View
                key={`prep-stage-${preparationSecondsLeft}`}
                entering={FadeIn.duration(220)}
                style={[
                  s.countdownHeroStage,
                  {
                    maxWidth: Math.round(stageSize * 0.72),
                    position: "absolute",
                  },
                ]}
              >
                <TextR
                  serif
                  maxFontSizeMultiplier={1.3}
                  style={[
                    s.countdownBigNumber,
                    isSmall && { fontSize: 56, lineHeight: 62 },
                    isTablet && { fontSize: 92, lineHeight: 98 },
                    isTall && { fontSize: 80, lineHeight: 88 },
                  ]}
                >
                  {preparationSecondsLeft}
                </TextR>
                <TextR
                  textBreakStrategy="simple"
                  style={[
                    s.countdownBigSub,
                    isSmall && { fontSize: 10.5, lineHeight: 15 },
                    isTall && { fontSize: 13, lineHeight: 18 },
                  ]}
                >
                  {translate("GET READY")}
                </TextR>
              </Animated.View>
            )}
          </View>
        </View>

        {/* ── Floating Borderless Phase Typography (Zero Stacked Boxes) ────── */}
        <View style={s.floatingPhaseBlock} accessibilityLiveRegion="polite">
          <View style={s.floatingTitleRow}>
            <TextR
              textBreakStrategy="simple"
              style={[
                s.floatingPhaseTitle,
                isSmall && { fontSize: 20, lineHeight: 28 },
                isTablet && { fontSize: 28, lineHeight: 38 },
              ]}
            >
              {preparing
                ? translate("PREPARE YOUR BREATH")
                : translateText(phase.label)}
            </TextR>
            {!preparing && (
              <View style={s.floatingCountWrap}>
                <TextR
                  style={[
                    s.floatingPhaseCount,
                    isSmall && { fontSize: 24, lineHeight: 28 },
                    isTablet && { fontSize: 34, lineHeight: 38 },
                    { color: currentAccent },
                  ]}
                >
                  {String(secondsLeft).padStart(2, "0")}
                </TextR>
                <TextR style={s.floatingPhaseUnit}>s</TextR>
              </View>
            )}
          </View>

          <TextR
            textBreakStrategy="simple"
            style={[
              s.floatingPrompt,
              isSmall && { fontSize: 12, lineHeight: 18 },
              isTablet && { fontSize: 15, lineHeight: 23 },
            ]}
          >
            {preparing
              ? translate(
                  "Sit comfortably. Follow Aru: inhale 4, hold 4, exhale 6.",
                )
              : translateText(phase.prompt)}
          </TextR>
        </View>
      </TourTarget>

      {/* ─── 3. Live 4 · 4 · 6 Breath Wave Card & Skip Pill ────────────────── */}
      <View style={s.bottomSection}>
        <TourTarget
          id="breathe.ribbon"
          style={[s.waveCardShell, isSmall && { borderRadius: 22 }]}
        >
          <View
            style={[
              s.waveGlassCard,
              isSmall && {
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: 21,
              },
            ]}
          >
            <View style={s.cardHeader}>
              <TextR style={s.cardTitle}>{translate("Breath flow")}</TextR>
              <TextR style={s.flowPatternKicker}>4 · 4 · 6</TextR>
            </View>
            <BreathWaveCurve
              roundProgress={roundProgress}
              breathAmp={breathAmp}
              reduceMotion={reduceMotion}
            />
            <BreathPhaseTrack
              labels={phases.map((item) => translate(item.label))}
              phaseIndex={phaseIndex}
              preparing={preparing}
              roundProgress={roundProgress}
              reduceMotion={reduceMotion}
            />

            {/* Integrated Footer */}
            <View
              style={[
                s.flowFooterRow,
                isSmall && { marginTop: 6, paddingTop: 6 },
              ]}
            >
              <View style={s.flowFooterItem}>
                <Timer
                  size={isSmall ? 11 : 13}
                  color="#9A3C08"
                  style={s.noShrink}
                />
                <TextR
                  style={[
                    s.flowFooterText,
                    isSmall && { fontSize: 10.5, lineHeight: 16 },
                    isTablet && { fontSize: 13, lineHeight: 18 },
                  ]}
                >
                  {formatMinSec(elapsedTotalSeconds)} /{" "}
                  {formatMinSec(TOTAL_SESSION_SEC)}
                </TextR>
              </View>
              <SessionProgress
                progress={sessionProgress}
                total={TOTAL_SESSION_SEC}
              />
              <TextR style={s.flowFooterText}>
                {currentRound}/{TOTAL_ROUNDS} {translate("Round")}
              </TextR>
            </View>
          </View>
        </TourTarget>

        <View style={s.actionRow}>
          {!complete && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={translate(
                paused ? "Resume practice" : "Pause practice",
              )}
              onPress={() => setPaused((value) => !value)}
              style={({ pressed }) => [s.pauseButton, pressed && s.pressed]}
            >
              {paused ? (
                <Play size={19} color="#9E4E29" fill="#9E4E29" />
              ) : (
                <Pause size={19} color="#9E4E29" fill="#9E4E29" />
              )}
            </Pressable>
          )}
          {!complete &&
            (entry !== "alarm" || (sessionId && canSkipAlarmBreathing)) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={translate("Skip breathing")}
                onPress={offerSkip}
                style={({ pressed }) => [
                  s.skipLink,
                  isSmall && s.skipLinkSmall,
                  pressed && s.skipLinkPressed,
                ]}
              >
                <TextR
                  textBreakStrategy="simple"
                  style={[s.skipLinkText, isSmall && s.skipLinkTextSmall]}
                  numberOfLines={1}
                >
                  {translate("Skip breathing")}
                </TextR>
                <SkipForward
                  size={isSmall ? 14 : 16}
                  color="#9A3F08"
                  strokeWidth={2.4}
                  style={s.noShrink}
                />
              </Pressable>
            )}
        </View>
      </View>

      {/* Skip Dialog */}
      <Modal
        visible={showSkipDialog}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={dismissSkip}
      >
        <View style={[s.modalBackdrop, isSmall && s.modalBackdropCompact]}>
          <View
            style={[
              s.celebrationCard,
              { maxHeight: Math.round(height * 0.85) },
            ]}
            accessibilityViewIsModal
          >
            <ScrollView
              contentContainerStyle={s.skipCard}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <TextR accessibilityRole="header" style={s.skipTitle}>
                {translate("Skip breathing?")}
              </TextR>
              <TextR style={s.skipBody}>
                {translate(
                  entry === "alarm"
                    ? "You can continue to Gita. Skipping this step means you won’t earn the full ritual reward."
                    : "Take a moment to breathe first, or continue to Gita.",
                )}
              </TextR>
              {skipError && (
                <TextR accessibilityRole="alert" style={s.skipErrorText}>
                  {translate("Could not skip breathing. Please try again.")}
                </TextR>
              )}
              <OnboardingButton
                label={translate("Keep breathing")}
                onPress={dismissSkip}
                disabled={skipping}
              />
              <OnboardingButton
                label={translate("Skip and go to Gita")}
                onPress={() => {
                  void confirmSkip();
                }}
                disabled={skipping}
                secondary
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Session Complete Celebration Modal */}
      <Modal
        visible={complete}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={exitToHome}
      >
        <View style={[s.modalBackdrop, isSmall && s.modalBackdropCompact]}>
          <Animated.View
            entering={FadeIn.duration(350)}
            style={[
              s.celebrationCard,
              { maxHeight: Math.round(height * 0.88) },
              isSmall && { borderRadius: 22 },
              isTablet && { borderRadius: 32 },
            ]}
          >
            <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
              <Animated.View
                style={[
                  s.celebrationInner,
                  isSmall && s.celebrationInnerCompact,
                  animatedCelebrateStyle,
                ]}
              >
                <View
                  style={[
                    s.celebrationIconWrap,
                    isSmall && { width: 54, height: 54, borderRadius: 27 },
                  ]}
                >
                  <CheckCircle2
                    size={isSmall ? 30 : 36}
                    color={C.white}
                    strokeWidth={2.5}
                  />
                </View>
                <TextR
                  serif={language !== "hi"}
                  style={[
                    s.celebrationTitle,
                    isSmall && { fontSize: 19, lineHeight: 26 },
                    isTablet && { fontSize: 25, lineHeight: 33 },
                  ]}
                >
                  {translate("Prana Awakened")}
                </TextR>
                <TextR
                  style={[
                    s.celebrationSub,
                    isSmall && {
                      fontSize: 12.5,
                      lineHeight: 19,
                      marginBottom: 16,
                    },
                    isTablet && { fontSize: 15.5, lineHeight: 23 },
                  ]}
                >
                  {TOTAL_ROUNDS} {translate("rounds completed ·")}{" "}
                  {formatMinSec(TOTAL_SESSION_SEC)}{" "}
                  {translate("of mindful breathing")}
                </TextR>

                <Pressable
                  onPress={handleContinueToGita}
                  style={({ pressed }) => [
                    s.continueButton,
                    isSmall && { minHeight: 48 },
                    isTablet && { minHeight: 56 },
                    pressed && s.pressed,
                  ]}
                >
                  <TextR
                    textBreakStrategy="simple"
                    style={[
                      s.continueText,
                      isSmall && { fontSize: 14.5, lineHeight: 20 },
                      isTablet && { fontSize: 17, lineHeight: 23 },
                    ]}
                  >
                    {translate("Continue to Gita")}
                  </TextR>
                </Pressable>
              </Animated.View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );

  return (
    <View style={s.root}>
      {/* Warm dawn background */}
      <LivingDawnSky />

      <SafeAreaView style={s.safe} edges={["top", "left", "right"]}>
        {enableScroll ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.scrollContent}
          >
            {mainBody}
          </ScrollView>
        ) : (
          mainBody
        )}
      </SafeAreaView>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFAF3",
  },
  safe: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  singleViewportContainer: {
    flex: 1,
    justifyContent: "space-between",
    width: "100%",
    maxWidth: 540,
    alignSelf: "center",
    paddingHorizontal: 17,
    paddingTop: 16,
  },

  // ─── Header & Mala Bead Tracker ─────────────────────────────────────────────
  noShrink: {
    flexShrink: 0,
  },
  topHeaderRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    rowGap: 8,
    columnGap: 8,
    marginBottom: 4,
  },
  headerRightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
    justifyContent: "space-between",
    maxWidth: "100%",
  },
  beadTrackerPill: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    minWidth: 0,
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginHorizontal: "auto",
    borderRadius: 999,
    backgroundColor: "#FFFAF3",
    borderWidth: 1.2,
    borderColor: "#F9DEC6",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(206, 150, 114, 0.34)",
    borderBottomWidth: 1,
    shadowColor: "#8C4010",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  beadTrackerText: {
    color: "#9A3C08",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "800",
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  beadsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexShrink: 0,
  },
  beadDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: "rgba(216, 144, 92, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(216, 144, 92, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  beadDotCompleted: {
    backgroundColor: C.saffron,
    borderColor: "#C85818",
    shadowColor: C.saffron,
    shadowOpacity: 0.45,
    shadowRadius: 5,
    elevation: 2,
  },
  beadDotCurrent: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: "#FFF4EB",
    borderColor: C.saffron,
    borderWidth: 1.6,
  },
  beadSpark: {
    width: 3.5,
    height: 3.5,
    borderRadius: 1.75,
    backgroundColor: "#FFFFFF",
  },
  beadActiveCore: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
    backgroundColor: C.saffron,
  },

  // ─── Tactile Round Buttons ──────────────────────────────────────────────────
  tactileBtnBase: {
    backgroundColor: "rgba(255, 250, 246, 0.94)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.96)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(190, 145, 118, 0.36)",
    borderBottomWidth: 1,
    shadowColor: "#7D4018",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  btnGlossHighlight: {
    position: "absolute",
    top: 0,
    left: 4,
    right: 4,
    height: 11,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.55)",
  },
  btnBottomBevel: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: "transparent",
  },

  // ─── Sanctum Center ─────────────────────────────────────────────────────────
  sanctumCenter: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    paddingVertical: 4,
  },
  orbStage: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  aruInOrb: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  countdownHeroStage: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  countdownBigNumber: {
    fontSize: 78,
    lineHeight: 84,
    fontWeight: "500",
    color: "#D95C1E",
    letterSpacing: -2,
    textAlign: "center",
  },
  countdownBigSub: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "800",
    letterSpacing: 1.8,
    color: "#9A3C08",
    textAlign: "center",
    marginTop: -2,
  },

  // ─── Floating Borderless Phase Typography ───────────────────────────────────
  floatingPhaseBlock: {
    alignItems: "center",
    marginTop: 0,
    paddingHorizontal: 10,
    maxWidth: "100%",
  },
  floatingTitleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  floatingPhaseTitle: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "700",
    color: "#512E1F",
    textAlign: "center",
    includeFontPadding: true,
  },
  floatingCountWrap: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 3,
    marginLeft: 2,
  },
  floatingPhaseCount: {
    fontSize: 44,
    lineHeight: 48,
    fontWeight: "300",
    fontVariant: ["tabular-nums"],
  },
  floatingPhaseUnit: {
    fontSize: 14,
    fontWeight: "700",
    color: "#8C6D5A",
  },
  floatingPrompt: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 22,
    color: "#855C47",
    textAlign: "center",
    fontWeight: "500",
    maxWidth: 320,
    includeFontPadding: true,
  },

  // ─── Bottom Wave Card & Skip Pill ───────────────────────────────────────────
  bottomSection: {
    width: "100%",
    gap: 16,
  },
  waveCardShell: {
    borderRadius: 26,
    backgroundColor: "#E8D2BA",
    padding: 1,
    shadowColor: "#B46D2B",
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 7 },
    elevation: 2,
  },
  waveGlassCard: {
    backgroundColor: "#FFFCF7",
    borderRadius: 25,
    paddingHorizontal: 14,
    paddingTop: 15,
    paddingBottom: 13,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.98)",
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: { color: "#63412E", fontSize: 13, fontWeight: "600" },
  flowFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 5,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(230, 201, 182, 0.48)",
    paddingHorizontal: 2,
  },
  flowFooterItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  flowFooterText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "800",
    color: "#7D4A26",
    fontVariant: ["tabular-nums"],
  },
  flowPatternKicker: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "800",
    color: "#A4663C",
    letterSpacing: 1,
    includeFontPadding: true,
  },

  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 11,
  },
  pauseButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF9F1",
    borderWidth: 1,
    borderColor: "#EDDAC4",
  },
  skipLink: {
    alignSelf: "center",
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 24,
    backgroundColor: "rgba(255, 248, 241, 0.92)",
    borderWidth: 1.2,
    borderColor: "rgba(216, 123, 68, 0.28)",
    borderTopColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E7C8A8",
    shadowColor: "#8C4010",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 0,
  },
  skipLinkSmall: {
    minHeight: 44,
    paddingHorizontal: 18,
    paddingVertical: 9,
    gap: 6,
  },
  skipLinkPressed: {
    backgroundColor: "#FCEAD6",
    borderBottomWidth: 1.5,
    transform: [{ scale: 0.97 }],
    elevation: 1,
  },
  skipLinkText: {
    color: "#9A3F08",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
    letterSpacing: 0.2,
    textAlign: "center",
  },
  skipLinkTextSmall: {
    fontSize: 12.5,
    lineHeight: 18,
  },

  checkpointNotice: {
    marginVertical: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "#FBE3DF",
  },
  checkpointErrorText: {
    color: "#9C2F20",
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "600",
    textAlign: "center",
  },

  // ─── Modals ─────────────────────────────────────────────────────────────────
  skipCard: { padding: 20, gap: 14 },
  skipTitle: { color: C.ink, fontSize: 21, lineHeight: 28, fontWeight: "700" },
  skipBody: { color: C.muted, fontSize: 14, lineHeight: 21 },
  skipErrorText: {
    color: "#9C2F20",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(44, 34, 26, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  modalBackdropCompact: {
    paddingHorizontal: 18,
  },
  celebrationCard: {
    maxWidth: 440,
    width: "100%",
    backgroundColor: "#FFFDF9",
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(216, 144, 92, 0.25)",
    borderBottomWidth: 2.5,
    shadowColor: "#8C4010",
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
    overflow: "hidden",
  },
  celebrationInner: {
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 24,
  },
  celebrationInnerCompact: {
    paddingVertical: 22,
    paddingHorizontal: 18,
  },
  celebrationIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: C.green,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.6)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: C.greenDark,
    borderBottomWidth: 3,
    shadowColor: C.green,
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  celebrationTitle: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "800",
    color: C.ink,
    marginBottom: 6,
    textAlign: "center",
  },
  celebrationSub: {
    fontSize: 14,
    lineHeight: 21,
    color: C.inkSoft,
    textAlign: "center",
    marginBottom: 22,
  },
  continueButton: {
    width: "100%",
    minHeight: 52,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: C.saffron,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.5)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "#A8470C",
    borderBottomWidth: 3,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: C.saffron,
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
    marginBottom: 8,
  },
  continueText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    color: C.white,
    flexShrink: 1,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
});
