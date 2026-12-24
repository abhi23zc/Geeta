import { analyticsAttemptId, track, trackControl } from "@/analytics/events";
import { TextR } from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import {
  BreathingAru,
  LivingDawnSky,
} from "@/features/breathing/sanctuary-visuals";
import { OnboardingButton } from "@/features/onboarding/button";
import { useDecorativeMotion } from "@/hooks/use-motion-environment";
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
  BREATHING_ROUND_SECONDS,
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
  Flower2,
  Leaf,
  Pause,
  PauseCircle,
  Play,
  SkipForward,
  Timer,
  Wind,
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
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
} from "react-native-svg";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ── Pranayama Configuration ───────────────────────────────────────────────────
const phases = [
  {
    key: "inhale",
    label: "Inhale",
    seconds: BREATHING_PHASE_SECONDS[0],
    prompt:
      "Inhale deeply & gently through nostrils, filling abdomen and chest.",
    Icon: Wind,
    accentColor: "#E56B27",
    accentDark: "#A8470C",
    softBg: "rgba(255, 237, 220, 0.72)",
    ringStart: "#F6BE65",
    ringMid: "#E56B27",
    ringEnd: "#C94E18",
  },
  {
    key: "hold",
    label: "Hold",
    seconds: BREATHING_PHASE_SECONDS[1],
    prompt:
      "Gently retain the breath at the crest, resting in absolute tranquility.",
    Icon: PauseCircle,
    accentColor: "#C87A1E",
    accentDark: "#8F540F",
    softBg: "rgba(253, 241, 214, 0.78)",
    ringStart: "#F7D27A",
    ringMid: "#D48824",
    ringEnd: "#A96314",
  },
  {
    key: "exhale",
    label: "Exhale",
    seconds: BREATHING_PHASE_SECONDS[2],
    prompt: "Slowly release breath through nose, relaxing mind and shoulders.",
    Icon: Leaf,
    accentColor: "#BE5F43",
    accentDark: "#893D28",
    softBg: "rgba(248, 228, 218, 0.76)",
    ringStart: "#EDA68A",
    ringMid: "#C96A4D",
    ringEnd: "#9D452D",
  },
] as const;

type BreathingLifecycle = "preparing" | "active" | "complete";

// ─── Clean 3D Tactile Round Button (Matches app-wide bevel recipe) ────────────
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
        translateY: withSpring(pressed.value ? 1.5 : 0, {
          damping: 16,
          stiffness: 260,
        }),
      },
      {
        scale: withSpring(pressed.value ? 0.94 : 1, {
          damping: 16,
          stiffness: 260,
        }),
      },
    ],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={translateText(accessibilityLabel)}
      hitSlop={6}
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
      {children}
    </AnimatedPressable>
  );
}

export default function Breathe() {
  const { language, t: translate, text: translateText } = useLanguage();
  const isHindi = language === "hi";
  const motion = useDecorativeMotion();
  const navigation = useNavigation("/");
  const { width, height, fontScale } = useWindowDimensions();
  const isSmall = width < 360;
  const isTablet = width >= 768;
  const isCompact = height < 740;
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
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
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
    pausedRef.current = false;
    setPaused(false);
    preparationEpoch.current += 1;
    setPreparationCycle(preparationEpoch.current);
    elapsed.current = 0;
    preparationRemaining.current = PREPARATION_SECONDS;
    setElapsedTotalSeconds(0);
    setPreparationSecondsLeft(PREPARATION_SECONDS);
    setLifecycle("preparing");
    void persist(breathingEntryState(null)).catch(() =>
      setCheckpointError("Could not save ritual progress. Please retry."),
    );
  }, [persist]);

  const preparing = lifecycle === "preparing";
  const active =
    lifecycle === "active" &&
    focused &&
    foreground &&
    !showSkipDialog &&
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

  // Derive the phase from one clock so every round stays exactly 4–4–6.
  const { phaseIndex, secondsLeft, currentRound } =
    breathingFrame(elapsedTotalSeconds);
  const phase = phases[phaseIndex];
  const remainingPhaseSeconds = useRef(secondsLeft);
  useEffect(() => {
    remainingPhaseSeconds.current = secondsLeft;
  }, [secondsLeft]);

  // Responsive ring & stage sizing for balanced, spacious single-viewport UI
  const ringSize = Math.round(
    isSmall
      ? 200
      : isCompact
        ? 220
        : isTablet
          ? 316
          : isTall
            ? 276
            : 248,
  );
  const rInner = Math.round(ringSize * 0.405);
  const rOuterHalo = Math.round(ringSize * 0.56);
  const auraSize = Math.round(ringSize * 1.18);
  const circlePerimeter = 2 * Math.PI * rInner;
  const mascotHeight = Math.round(ringSize * 0.72);
  const mascotWidth = Math.round(mascotHeight * (220 / 308));
  const orbStageHeight = Math.round(ringSize * 1.06);
  const ringCenter = ringSize / 2;
  const tipSize = isSmall ? 12 : isTablet ? 16 : 14;
  const tipHalf = tipSize / 2;

  // 60 FPS Reanimated Shared Values
  const orbScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.6);
  const progressVal = useSharedValue(0);
  const mascotProgress = useSharedValue(0);
  const phaseFill = useSharedValue(0);
  const sessionFill = useSharedValue(elapsedTotalSeconds / TOTAL_SESSION_SEC);
  const celebrateScale = useSharedValue(0.75);

  useEffect(() => {
    sessionFill.value = withTiming(
      Math.min(1, elapsedTotalSeconds / TOTAL_SESSION_SEC),
      { duration: motion ? 650 : 0, easing: Easing.out(Easing.cubic) },
    );
  }, [elapsedTotalSeconds, motion, sessionFill]);

  // Smooth Ring Sweep: Inhale -> 0.5, Hold -> pause at 0.5 with soft pulse, Exhale -> 1.0
  useEffect(() => {
    if (!active) {
      cancelAnimation(progressVal);
      cancelAnimation(mascotProgress);
      cancelAnimation(phaseFill);
      cancelAnimation(orbScale);
      cancelAnimation(glowOpacity);
      if (preparing) {
        progressVal.value = 0;
        mascotProgress.value = 0;
        phaseFill.value = 0;
        orbScale.value = 1;
        glowOpacity.value = 0.52;
      } else if (paused) {
        glowOpacity.value = withTiming(0.35, { duration: motion ? 240 : 0 });
      }
      return;
    }

    const remMs = Math.max(0, remainingPhaseSeconds.current * 1000);
    const doneFrac = Math.max(
      0,
      Math.min(1, 1 - remainingPhaseSeconds.current / phase.seconds),
    );
    phaseFill.value = doneFrac;
    phaseFill.value = withTiming(1, {
      duration: remMs,
      easing: Easing.linear,
    });

    const inhaleEnd = BREATHING_PHASE_SECONDS[0] / BREATHING_ROUND_SECONDS;
    const holdEnd =
      (BREATHING_PHASE_SECONDS[0] + BREATHING_PHASE_SECONDS[1]) /
      BREATHING_ROUND_SECONDS;
    const phaseStart =
      phase.key === "inhale" ? 0 : phase.key === "hold" ? inhaleEnd : holdEnd;
    const phaseEnd =
      phase.key === "inhale" ? inhaleEnd : phase.key === "hold" ? holdEnd : 1;
    mascotProgress.value = phaseStart + (phaseEnd - phaseStart) * doneFrac;
    mascotProgress.value = withTiming(phaseEnd, {
      duration: remMs,
      easing: Easing.linear,
    });

    if (phase.key === "inhale") {
      progressVal.value = 0.5 * doneFrac;
      progressVal.value = withTiming(0.5, {
        duration: remMs,
        easing: Easing.linear,
      });

      if (motion) {
        orbScale.value = withTiming(1.09, {
          duration: remMs,
          easing: Easing.inOut(Easing.sin),
        });
        glowOpacity.value = withTiming(0.95, {
          duration: remMs,
          easing: Easing.inOut(Easing.sin),
        });
      }
    } else if (phase.key === "hold") {
      progressVal.value = 0.5;

      if (motion) {
        orbScale.value = withRepeat(
          withSequence(
            withTiming(1.115, {
              duration: 1300,
              easing: Easing.inOut(Easing.sin),
            }),
            withTiming(1.075, {
              duration: 1300,
              easing: Easing.inOut(Easing.sin),
            }),
          ),
          -1,
          true,
        );
        glowOpacity.value = withRepeat(
          withSequence(
            withTiming(1, {
              duration: 1300,
              easing: Easing.inOut(Easing.sin),
            }),
            withTiming(0.76, {
              duration: 1300,
              easing: Easing.inOut(Easing.sin),
            }),
          ),
          -1,
          true,
        );
      }
    } else if (phase.key === "exhale") {
      progressVal.value = 0.5 + 0.5 * doneFrac;
      progressVal.value = withTiming(1.0, {
        duration: remMs,
        easing: Easing.linear,
      });

      if (motion) {
        orbScale.value = withTiming(0.95, {
          duration: remMs,
          easing: Easing.inOut(Easing.sin),
        });
        glowOpacity.value = withTiming(0.45, {
          duration: remMs,
          easing: Easing.inOut(Easing.sin),
        });
      }
    }

    return () => {
      cancelAnimation(progressVal);
      cancelAnimation(mascotProgress);
      cancelAnimation(phaseFill);
      cancelAnimation(orbScale);
      cancelAnimation(glowOpacity);
    };
  }, [
    active,
    paused,
    preparing,
    motion,
    glowOpacity,
    mascotProgress,
    orbScale,
    phase.key,
    phase.seconds,
    phaseIndex,
    phaseFill,
    progressVal,
  ]);

  // Practice time advances only while visible, active, and unpaused.
  useEffect(() => {
    if (!active) return;

    const id = setInterval(() => {
      if (
        appState.current !== "active" ||
        !focusedRef.current ||
        skipDialog.current ||
        pausedRef.current ||
        lifecycleRef.current !== "active"
      )
        return;
      elapsed.current = Math.min(elapsed.current + 1, TOTAL_SESSION_SEC);
      setElapsedTotalSeconds(elapsed.current);
      if (elapsed.current === TOTAL_SESSION_SEC) {
        lifecycleRef.current = "complete";
        setLifecycle("complete");
      }
    }, 1000);

    return () => clearInterval(id);
  }, [active]);

  // Preparation seconds countdown with gentle tactile pulses.
  useEffect(() => {
    if (!preparing || !focused || !foreground || showSkipDialog)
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

  // Distinct Sensory Tactile Haptics on Breath Phase Transitions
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
        } else if (phase.key === "exhale") {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      } catch {}
    }
  }, [active, phase.key]);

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
      withTiming(1.08, { duration: 360, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 280, easing: Easing.inOut(Easing.cubic) }),
    );
  }, [
    complete,
    completeBreathing,
    celebrateScale,
    analyticsEntry,
    analyticsId,
  ]);

  const togglePause = useCallback(() => {
    if (preparing || complete || continuing.current) return;
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    setPaused((prev) => {
      const next = !prev;
      pausedRef.current = next;
      return next;
    });
  }, [preparing, complete]);

  // Animated circle dash offset
  const animatedCircleProps = useAnimatedProps(() => {
    const strokeDashoffset =
      circlePerimeter - circlePerimeter * progressVal.value;
    return { strokeDashoffset };
  });

  // Roaming Gold Tip Orb centered cleanly on the stroke
  const animatedRoamingOrbStyle = useAnimatedStyle(() => {
    const angleRad = -Math.PI / 2 + progressVal.value * (2 * Math.PI);
    const cx = ringCenter + rInner * Math.cos(angleRad);
    const cy = ringCenter + rInner * Math.sin(angleRad);

    return {
      opacity: preparing ? 0 : 1,
      transform: [{ translateX: cx - tipHalf }, { translateY: cy - tipHalf }],
    };
  });

  const animatedOrbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: motion ? orbScale.value : 1 }],
  }));

  const animatedGlowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    transform: [{ scale: motion ? orbScale.value * 1.04 : 1 }],
  }));

  const animatedPhaseFillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(1, phaseFill.value)) * 100}%` as const,
  }));

  const animatedSessionFillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(1, sessionFill.value)) * 100}%` as const,
  }));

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

  const canSkip =
    !complete && (entry !== "alarm" || (Boolean(sessionId) && canSkipAlarmBreathing));
  const headerBtnSize = isSmall ? 38 : isTablet ? 46 : 42;
  const headerIconSize = isSmall ? 18 : isTablet ? 22 : 20;
  const horizontalPad = isSmall ? 14 : isTablet ? 28 : 18;
  const enableScroll =
    height < 720 || fontScale > 1.15 || (isSmall && height < 760);

  const phaseLabelText = preparing
    ? translate("PREPARE YOUR BREATH")
    : isHindi
      ? translateText(phase.label)
      : translateText(phase.label).toUpperCase();

  const body = (
    <View
      style={[
        s.viewport,
        { maxWidth: isTablet ? 560 : 500 },
        enableScroll && s.viewportScroll,
      ]}
    >
      {/* ─── 1. Uncrowded Header Row ─────────────────────────────────────── */}
      <View style={s.topHeaderRow}>
        <TactileRoundButton
          onPress={exitToHome}
          accessibilityLabel={translate("Back to Home")}
          size={headerBtnSize}
        >
          <ChevronLeft size={headerIconSize} color={C.ink} strokeWidth={2.3} />
        </TactileRoundButton>

        <View style={s.headerRightGroup}>
          <View
            style={[
              s.beadTrackerPill,
              isSmall && { paddingHorizontal: 10, paddingVertical: 6, gap: 6 },
            ]}
          >
            <TextR
              numberOfLines={1}
              textBreakStrategy="simple"
              style={[
                s.beadTrackerText,
                isSmall && { fontSize: 11, lineHeight: 16 },
                { letterSpacing: isHindi ? 0 : 0.6 },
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
          <TextR
            accessibilityRole="alert"
            textBreakStrategy="simple"
            style={s.checkpointErrorText}
          >
            {translateText(checkpointError)}
          </TextR>
        </Pressable>
      ) : null}

      {/* ─── 2. Meditative Centerpiece (Soft Radial Glow + Circular Ring) ── */}
      <View style={s.sanctumCenter}>
        <View style={[s.orbStage, { height: orbStageHeight }]}>
          {/* Soft multi-stop radial ambient dawn aura (replaces hard flat circles) */}
          <Animated.View
            pointerEvents="none"
            style={[
              s.ambientAura,
              { width: auraSize, height: auraSize },
              animatedGlowStyle,
            ]}
          >
            <Svg width={auraSize} height={auraSize} viewBox="0 0 280 280">
              <Defs>
                <RadialGradient id="breatheAuraGrad" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor="#FFF7DC" stopOpacity={0.95} />
                  <Stop offset="42%" stopColor="#FFD9B0" stopOpacity={0.62} />
                  <Stop offset="72%" stopColor="#F8BE8C" stopOpacity={0.22} />
                  <Stop offset="100%" stopColor="#F8BE8C" stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={140} cy={140} r={140} fill="url(#breatheAuraGrad)" />
            </Svg>
          </Animated.View>

          {/* Subtle breathing inner halo */}
          <Animated.View
            pointerEvents="none"
            style={[
              s.innerAura,
              {
                width: rOuterHalo * 2,
                height: rOuterHalo * 2,
                borderRadius: rOuterHalo,
              },
              animatedOrbStyle,
            ]}
          />

          {/* SVG Progress Ring + Aru */}
          <Animated.View
            style={[
              s.ringWrapper,
              { width: ringSize, height: ringSize },
              animatedOrbStyle,
            ]}
          >
            <Svg width={ringSize} height={ringSize} style={s.progressRing}>
              <Defs>
                <LinearGradient
                  id="breatheRingGrad"
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="1"
                >
                  <Stop offset="0%" stopColor={phase.ringStart} />
                  <Stop offset="50%" stopColor={phase.ringMid} />
                  <Stop offset="100%" stopColor={phase.ringEnd} />
                </LinearGradient>
              </Defs>
              {/* Soft outer delicate guide ring */}
              <Circle
                cx={ringCenter}
                cy={ringCenter}
                r={rInner + (isSmall ? 10 : 12)}
                stroke="rgba(224, 174, 132, 0.24)"
                strokeWidth={1}
                fill="none"
              />
              {/* Dotted breath track */}
              <Circle
                cx={ringCenter}
                cy={ringCenter}
                r={rInner}
                stroke="rgba(228, 190, 158, 0.65)"
                strokeWidth={isSmall ? 4 : isTablet ? 5.5 : 4.5}
                strokeDasharray="3 8"
                fill="none"
              />
              {/* Active phase-tinted arc */}
              <AnimatedCircle
                cx={ringCenter}
                cy={ringCenter}
                r={rInner}
                stroke="url(#breatheRingGrad)"
                strokeWidth={isSmall ? 6.5 : isTablet ? 9 : 7.5}
                strokeDasharray={circlePerimeter}
                animatedProps={animatedCircleProps}
                strokeLinecap="round"
                fill="none"
                rotation="-90"
                origin={`${ringCenter},${ringCenter}`}
              />
            </Svg>

            {/* Glowing tip orb traveling cleanly along the ring perimeter */}
            <Animated.View
              style={[
                s.roamingOrbTip,
                {
                  width: tipSize,
                  height: tipSize,
                  borderRadius: tipHalf,
                  borderColor: "#FFFFFF",
                  backgroundColor: paused ? "#E0B998" : "#F6C24A",
                  shadowColor: phase.accentColor,
                },
                animatedRoamingOrbStyle,
              ]}
              pointerEvents="none"
            />

            {/* Aru meditating OR big serene countdown numeral while preparing */}
            <View style={s.aruInOrb}>
              {preparing ? (
                <Animated.View
                  key={`prep-stage-${preparationSecondsLeft}`}
                  entering={FadeIn.duration(240)}
                  style={[
                    s.countdownHeroStage,
                    { maxWidth: Math.round(rInner * 1.7) },
                  ]}
                >
                  <TextR
                    serif
                    maxFontSizeMultiplier={1.25}
                    style={[
                      s.countdownBigNumber,
                      isSmall && { fontSize: 56, lineHeight: 62 },
                      isTablet && { fontSize: 94, lineHeight: 102 },
                      isTall && { fontSize: 80, lineHeight: 88 },
                    ]}
                  >
                    {preparationSecondsLeft}
                  </TextR>
                  <TextR
                    numberOfLines={1}
                    textBreakStrategy="simple"
                    style={[
                      s.countdownBigSub,
                      { letterSpacing: isHindi ? 0 : 2 },
                      isSmall && { fontSize: 10.5, lineHeight: 16 },
                      isTall && { fontSize: 12.5, lineHeight: 18 },
                    ]}
                  >
                    {translate("GET READY")}
                  </TextR>
                </Animated.View>
              ) : (
                <Animated.View
                  entering={FadeIn.duration(360)}
                  style={paused ? { opacity: 0.8 } : undefined}
                >
                  <BreathingAru
                    width={mascotWidth}
                    roundProgress={mascotProgress}
                    reduceMotion={!motion}
                  />
                </Animated.View>
              )}
            </View>
          </Animated.View>
        </View>

        {/* Balanced Phase + Tabular Countdown Pill */}
        <View
          style={[
            s.phaseBadge,
            isSmall && { paddingHorizontal: 14, paddingVertical: 6 },
            isTablet && { paddingHorizontal: 22, paddingVertical: 9 },
          ]}
          accessibilityLiveRegion="polite"
        >
          <View
            style={[
              s.phaseDot,
              {
                backgroundColor: paused
                  ? "#B59C89"
                  : preparing
                    ? C.saffron
                    : phase.accentColor,
              },
            ]}
          />
          <TextR
            numberOfLines={1}
            textBreakStrategy="simple"
            style={[
              s.phaseText,
              {
                color: paused
                  ? "#8B7260"
                  : preparing
                    ? C.saffron
                    : phase.accentColor,
                letterSpacing: isHindi ? 0 : 1.1,
                fontSize: isSmall ? 12.5 : isTablet ? 15.5 : 14,
                lineHeight: isSmall ? 18 : isTablet ? 22 : 20,
              },
            ]}
          >
            {phaseLabelText}
          </TextR>
          {!preparing && (
            <View style={s.phaseCountRow}>
              <TextR style={s.phaseBadgeSep}>·</TextR>
              <TextR
                style={[
                  s.phaseBadgeSec,
                  {
                    color: paused ? "#7D6452" : phase.accentDark,
                    fontSize: isSmall ? 18 : isTablet ? 23 : 20,
                    lineHeight: isSmall ? 22 : isTablet ? 27 : 24,
                  },
                ]}
              >
                {String(secondsLeft).padStart(2, "0")}
              </TextR>
              <TextR
                style={[
                  s.phaseBadgeUnit,
                  isSmall && { fontSize: 12 },
                  isTablet && { fontSize: 14 },
                ]}
              >
                s
              </TextR>
            </View>
          )}
        </View>

        {/* Smooth-transitioning Guided Instruction Pill */}
        <Animated.View
          key={preparing ? "prep-prompt" : `phase-prompt-${phase.key}`}
          entering={FadeIn.duration(280)}
          style={[
            s.prompt,
            isSmall && { paddingHorizontal: 14, paddingVertical: 8 },
            isTablet && { paddingHorizontal: 22, paddingVertical: 12 },
          ]}
        >
          <TextR
            textBreakStrategy="simple"
            style={[
              s.promptText,
              isSmall && { fontSize: 12.5, lineHeight: 19 },
              isTablet && { fontSize: 15, lineHeight: 23 },
            ]}
          >
            {preparing
              ? translate(
                  "Sit comfortably. Follow Aru: inhale 4, hold 4, exhale 6.",
                )
              : translateText(phase.prompt)}
          </TextR>
        </Animated.View>
      </View>

      {/* ─── 3. Connected 3-Phase Flow Ribbon & Bottom Action Row ────────── */}
      <View style={s.bottomSection}>
        <View
          style={[s.flowRibbonCard, isSmall && { padding: 10, borderRadius: 20 }]}
        >
          <View style={[s.flowStepsRow, isSmall && { gap: 2 }]}>
            {phases.map((item, index) => {
              const isActive = !preparing && index === phaseIndex;
              const isDone = !preparing && index < phaseIndex;
              return (
                <React.Fragment key={item.key}>
                  <View
                    style={[
                      s.flowStepItem,
                      isSmall && {
                        paddingVertical: 8,
                        paddingHorizontal: 4,
                        borderRadius: 14,
                      },
                      isActive
                        ? [
                            s.flowStepItemActive,
                            {
                              backgroundColor: item.accentColor,
                              borderBottomColor: item.accentDark,
                              shadowColor: item.accentColor,
                            },
                          ]
                        : [
                            s.flowStepItemIdle,
                            isDone && { backgroundColor: item.softBg },
                          ],
                    ]}
                  >
                    <item.Icon
                      size={isSmall ? 14 : isTablet ? 18 : 16}
                      color={
                        isActive
                          ? C.white
                          : isDone
                            ? item.accentDark
                            : "#7E5942"
                      }
                      strokeWidth={2.1}
                    />
                    <TextR
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.76}
                      textBreakStrategy="simple"
                      style={[
                        s.flowStepTitle,
                        isSmall && { fontSize: 11.5, lineHeight: 16 },
                        isTablet && { fontSize: 14.5, lineHeight: 20 },
                        isDone && { color: item.accentDark },
                        isActive && s.flowStepTitleActive,
                      ]}
                    >
                      {translateText(item.label)}
                    </TextR>
                    <TextR
                      style={[
                        s.flowStepSec,
                        isSmall && { fontSize: 10.5, lineHeight: 15 },
                        isTablet && { fontSize: 12.5, lineHeight: 17 },
                        isActive && s.flowStepSecActive,
                      ]}
                    >
                      {item.seconds}s
                    </TextR>
                    {/* Live phase progress track inside each tile */}
                    <View
                      style={[
                        s.phaseMiniTrack,
                        isActive && s.phaseMiniTrackActive,
                      ]}
                    >
                      {isActive ? (
                        <Animated.View
                          style={[
                            s.phaseMiniFill,
                            { backgroundColor: "#FFFFFF" },
                            animatedPhaseFillStyle,
                          ]}
                        />
                      ) : isDone ? (
                        <View
                          style={[
                            s.phaseMiniFill,
                            {
                              width: "100%",
                              backgroundColor: item.accentColor,
                              opacity: 0.65,
                            },
                          ]}
                        />
                      ) : null}
                    </View>
                  </View>

                  {index < phases.length - 1 && (
                    <View style={[s.flowConnector, isSmall && { width: 6 }]}>
                      <View
                        style={[
                          s.flowConnectorLine,
                          !preparing &&
                            index < phaseIndex && {
                              backgroundColor: item.accentColor,
                            },
                        ]}
                      />
                    </View>
                  )}
                </React.Fragment>
              );
            })}
          </View>

          {/* Integrated Footer with Session Progress Track */}
          <View
            style={[s.flowFooterRow, isSmall && { marginTop: 9, paddingTop: 7 }]}
          >
            <View style={s.flowFooterItem}>
              <Timer
                size={isSmall ? 12 : 13.5}
                color="#8E4315"
                strokeWidth={2.2}
              />
              <TextR
                style={[
                  s.flowFooterText,
                  isSmall && { fontSize: 11, lineHeight: 16 },
                  isTablet && { fontSize: 13, lineHeight: 18 },
                ]}
              >
                {formatMinSec(elapsedTotalSeconds)} /{" "}
                {formatMinSec(TOTAL_SESSION_SEC)}
              </TextR>
            </View>

            <View style={s.sessionTrack}>
              <Animated.View
                style={[
                  s.sessionTrackFill,
                  { backgroundColor: phase.accentColor },
                  animatedSessionFillStyle,
                ]}
              />
            </View>

            <View style={s.flowPatternBadge}>
              <Flower2
                size={isSmall ? 12 : 13}
                color="#B84B18"
                strokeWidth={2}
              />
              <TextR
                numberOfLines={1}
                textBreakStrategy="simple"
                style={[
                  s.flowPatternKicker,
                  { letterSpacing: isHindi ? 0 : 0.7 },
                  isSmall && { fontSize: 10.5, lineHeight: 15 },
                  isTablet && { fontSize: 12, lineHeight: 17 },
                ]}
              >
                {translate("4 · 4 · 6 PRANAYAMA")}
              </TextR>
            </View>
          </View>
        </View>

        {/* Clean Bottom Action Controls (Pause/Resume + Clear Skip Pill) */}
        {!complete && (
          <View style={s.bottomActionRow}>
            {!preparing && (
              <TactileRoundButton
                onPress={togglePause}
                size={isSmall ? 44 : 48}
                accessibilityLabel={translate(paused ? "Resume" : "Pause")}
                style={s.pauseRoundBtn}
              >
                {paused ? (
                  <Play
                    size={isSmall ? 18 : 20}
                    color={C.primary}
                    fill={C.primary}
                    strokeWidth={2}
                    style={{ marginLeft: 2 }}
                  />
                ) : (
                  <Pause
                    size={isSmall ? 18 : 20}
                    color={C.inkSoft}
                    strokeWidth={2.2}
                  />
                )}
              </TactileRoundButton>
            )}

            {canSkip && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={translate("Skip breathing")}
                onPress={offerSkip}
                style={({ pressed }) => [
                  s.skipPillBtn,
                  isSmall && { minHeight: 44, paddingHorizontal: 16 },
                  pressed && s.skipPillPressed,
                ]}
              >
                <TextR
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  textBreakStrategy="simple"
                  style={[
                    s.skipPillText,
                    isSmall && { fontSize: 13, lineHeight: 18 },
                  ]}
                >
                  {translate("Skip breathing")}
                </TextR>
                <SkipForward
                  size={isSmall ? 14 : 15}
                  color="#8C4315"
                  strokeWidth={2.2}
                />
              </Pressable>
            )}
          </View>
        )}
      </View>

      {/* ─── Skip Confirmation Modal ─────────────────────────────────────── */}
      <Modal
        visible={showSkipDialog}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={dismissSkip}
      >
        <View style={[s.modalBackdrop, isSmall && s.modalBackdropCompact]}>
          <View
            style={[s.celebrationCard, { maxHeight: Math.round(height * 0.85) }]}
            accessibilityViewIsModal
          >
            <ScrollView
              contentContainerStyle={s.skipCard}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <TextR
                accessibilityRole="header"
                textBreakStrategy="simple"
                style={s.skipTitle}
              >
                {translate("Skip breathing?")}
              </TextR>
              <TextR textBreakStrategy="simple" style={s.skipBody}>
                {translate(
                  entry === "alarm"
                    ? "You can continue to Gita. Skipping this step means you won’t earn the full ritual reward."
                    : "Take a moment to breathe first, or continue to Gita.",
                )}
              </TextR>
              {skipError && (
                <TextR
                  accessibilityRole="alert"
                  textBreakStrategy="simple"
                  style={s.skipErrorText}
                >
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

      {/* ─── Session Complete Modal ──────────────────────────────────────── */}
      <Modal
        visible={complete}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={exitToHome}
      >
        <View style={[s.modalBackdrop, isSmall && s.modalBackdropCompact]}>
          <Animated.View
            entering={FadeIn.duration(340)}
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
                  textBreakStrategy="simple"
                  style={[
                    s.celebrationTitle,
                    isSmall && { fontSize: 19, lineHeight: 26 },
                    isTablet && { fontSize: 25, lineHeight: 33 },
                  ]}
                >
                  {translate("Prana Awakened")}
                </TextR>
                <TextR
                  textBreakStrategy="simple"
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
      {/* Full-bleed dawn backdrop eliminates any sharp seam under the status bar */}
      <LivingDawnSky />
      <SafeAreaView
        style={s.safe}
        edges={["top", "bottom", "left", "right"]}
      >
        {enableScroll ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              s.scrollContent,
              {
                paddingHorizontal: horizontalPad,
                paddingTop: isCompact ? 6 : 10,
                paddingBottom: isCompact ? 14 : 20,
              },
            ]}
          >
            {body}
          </ScrollView>
        ) : (
          <View
            style={[
              s.fixedContent,
              {
                paddingHorizontal: horizontalPad,
                paddingTop: isCompact ? 6 : isTablet ? 14 : 10,
                paddingBottom: isCompact ? 10 : isTablet ? 20 : 14,
              },
            ]}
          >
            {body}
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFF5EA",
  },
  safe: {
    flex: 1,
  },
  fixedContent: {
    flex: 1,
    alignItems: "center",
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
  },
  viewport: {
    flex: 1,
    width: "100%",
    justifyContent: "space-between",
    alignSelf: "center",
  },
  viewportScroll: {
    flex: undefined,
    gap: 18,
  },

  // ─── Header & Round Bead Tracker ────────────────────────────────────────────
  topHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerRightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  tactileBtnBase: {
    backgroundColor: "#FFFDF9",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#F2E0CE",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "#D9B99F",
    borderBottomWidth: 3,
    shadowColor: "#5C2B0B",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    flexShrink: 0,
  },
  beadTrackerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#FFFDF9",
    borderWidth: 1.2,
    borderColor: "#F1D8C2",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "#DEBEA2",
    borderBottomWidth: 2,
    shadowColor: "#7D4018",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  beadTrackerText: {
    color: "#933C0C",
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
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
    backgroundColor: "rgba(216, 144, 64, 0.22)",
    borderWidth: 1,
    borderColor: "rgba(216, 144, 64, 0.36)",
    alignItems: "center",
    justifyContent: "center",
  },
  beadDotCompleted: {
    backgroundColor: C.saffron,
    borderColor: "#C85A17",
  },
  beadDotCurrent: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: "#FEEEDC",
    borderColor: C.saffron,
    borderWidth: 1.5,
  },
  beadSpark: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: "#FFFFFF",
  },
  beadActiveCore: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
    backgroundColor: C.saffron,
  },

  checkpointNotice: {
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: "#FBE3DF",
    borderWidth: 1,
    borderColor: "rgba(156, 47, 32, 0.18)",
  },
  checkpointErrorText: {
    color: "#9C2F20",
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "600",
    textAlign: "center",
  },

  // ─── Meditative Centerpiece ─────────────────────────────────────────────────
  sanctumCenter: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  orbStage: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginBottom: 8,
  },
  ambientAura: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  innerAura: {
    position: "absolute",
    backgroundColor: "rgba(255, 246, 234, 0.55)",
    borderWidth: 1,
    borderColor: "rgba(235, 190, 146, 0.25)",
  },
  ringWrapper: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  progressRing: {
    position: "absolute",
  },
  roamingOrbTip: {
    position: "absolute",
    top: 0,
    left: 0,
    borderWidth: 2,
    shadowOpacity: 0.75,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 5,
    zIndex: 4,
  },
  aruInOrb: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  countdownHeroStage: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  countdownBigNumber: {
    fontSize: 72,
    lineHeight: 78,
    fontWeight: "400",
    color: C.saffron,
    letterSpacing: -1.5,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  countdownBigSub: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
    color: "#9A3C08",
    textAlign: "center",
    marginTop: 2,
  },

  // ─── Phase Badge & Instruction Prompt ───────────────────────────────────────
  phaseBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#FFFDF9",
    marginBottom: 10,
    borderWidth: 1.2,
    borderColor: "#F2DAC4",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "#E1C0A3",
    borderBottomWidth: 2,
    alignSelf: "center",
    shadowColor: "#8C4010",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  phaseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  phaseText: {
    fontWeight: "700",
    textAlign: "center",
  },
  phaseCountRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  phaseBadgeSep: {
    fontSize: 15,
    color: "#C4A792",
    fontWeight: "600",
    marginRight: 2,
  },
  phaseBadgeSec: {
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  phaseBadgeUnit: {
    fontSize: 13,
    lineHeight: 17,
    color: C.muted,
    fontWeight: "600",
  },
  prompt: {
    maxWidth: 360,
    width: "92%",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: "rgba(255, 245, 234, 0.86)",
    borderWidth: 1,
    borderColor: "rgba(229, 144, 80, 0.22)",
    alignItems: "center",
  },
  promptText: {
    fontSize: 13.5,
    lineHeight: 21,
    color: "#573624",
    textAlign: "center",
    fontWeight: "500",
  },

  // ─── Bottom Section: Phase Ribbon Card + Action Controls ────────────────────
  bottomSection: {
    width: "100%",
    gap: 10,
  },
  flowRibbonCard: {
    backgroundColor: "#FFFDF9",
    borderRadius: 24,
    padding: 13,
    borderWidth: 1.5,
    borderColor: "#F3DFCC",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "#DFBE9F",
    borderBottomWidth: 3,
    shadowColor: "#7D4018",
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  flowStepsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  flowStepItem: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 16,
  },
  flowStepItemActive: {
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.55)",
    borderTopColor: "rgba(255, 255, 255, 0.8)",
    borderBottomWidth: 2.5,
    shadowOpacity: 0.26,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  flowStepItemIdle: {
    backgroundColor: "rgba(253, 240, 227, 0.65)",
    borderWidth: 1,
    borderColor: "rgba(235, 210, 186, 0.55)",
  },
  flowStepTitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    color: "#6C442E",
    marginTop: 4,
    textAlign: "center",
    width: "100%",
  },
  flowStepTitleActive: {
    color: C.white,
    fontWeight: "700",
  },
  flowStepSec: {
    fontSize: 11.5,
    lineHeight: 16,
    color: C.muted,
    marginTop: 1,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  flowStepSecActive: {
    color: "rgba(255, 255, 255, 0.92)",
  },
  phaseMiniTrack: {
    width: "62%",
    height: 2.5,
    borderRadius: 2,
    backgroundColor: "rgba(180, 130, 90, 0.16)",
    overflow: "hidden",
    marginTop: 6,
  },
  phaseMiniTrackActive: {
    backgroundColor: "rgba(255, 255, 255, 0.34)",
  },
  phaseMiniFill: {
    height: "100%",
    borderRadius: 2,
  },
  flowConnector: {
    width: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  flowConnectorLine: {
    width: "100%",
    height: 2,
    borderRadius: 1,
    backgroundColor: "rgba(216, 144, 64, 0.25)",
  },
  flowFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 11,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: "rgba(220, 168, 122, 0.2)",
    paddingHorizontal: 2,
  },
  flowFooterItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexShrink: 0,
  },
  flowFooterText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
    color: "#724324",
    fontVariant: ["tabular-nums"],
  },
  sessionTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(224, 190, 158, 0.4)",
    overflow: "hidden",
    minWidth: 32,
  },
  sessionTrackFill: {
    height: "100%",
    borderRadius: 2,
  },
  flowPatternBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
  },
  flowPatternKicker: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "700",
    color: "#B44516",
  },

  // ─── Bottom Action Row (Pause + Skip) ───────────────────────────────────────
  bottomActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  pauseRoundBtn: {
    borderColor: "#EED5BD",
    borderBottomColor: "#D4AF90",
  },
  skipPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    minHeight: 48,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#FFF6EC",
    borderWidth: 1.5,
    borderColor: "#EDD3BA",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "#D6B292",
    borderBottomWidth: 2.5,
    shadowColor: "#7D4018",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
    flexShrink: 1,
  },
  skipPillPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.975 }, { translateY: 1 }],
  },
  skipPillText: {
    color: "#7C3B14",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    textAlign: "center",
  },

  // ─── Modals ─────────────────────────────────────────────────────────────────
  skipCard: { padding: 22, gap: 14 },
  skipTitle: { color: C.ink, fontSize: 21, lineHeight: 28, fontWeight: "700" },
  skipBody: { color: C.muted, fontSize: 14.5, lineHeight: 22 },
  skipErrorText: {
    color: "#9C2F20",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(44, 34, 26, 0.52)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 26,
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
    borderColor: "#F3E1CE",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "#DEC0A4",
    borderBottomWidth: 3,
    shadowColor: "#5C2B0B",
    shadowOpacity: 0.2,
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
    borderColor: "rgba(255, 255, 255, 0.65)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: C.greenDark,
    borderBottomWidth: 3,
    shadowColor: C.green,
    shadowOpacity: 0.32,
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
    minHeight: 54,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: C.saffron,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.48)",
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
    opacity: 0.9,
    transform: [{ scale: 0.985 }, { translateY: 1.5 }],
  },
});
