import { AruMascot } from "@/components/aru-mascot";
import { TextR } from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import { releaseStartupSplash } from "@/features/onboarding/startup-splash";
import { useDecorativeMotion } from "@/hooks/use-motion-environment";
import { useLanguage } from "@/i18n/provider";
import { useAlarmPresentation } from "@/navigation/alarm-presentation";
import { getAlarmStartupState } from "@/services/alarm";
import { Sun } from "lucide-react-native";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  AppState,
  Easing,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import Reanimated, {
  cancelAnimation,
  Easing as ReanimatedEasing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

import {
  setStartupOverlayVisible,
  shouldSkipSplash,
  type SplashPolicyParams,
} from "./animated-splash-policy";
export { shouldSkipSplash, type SplashPolicyParams };

let splashSessionShown = false;

/** Exported for testing to allow simulating multiple cold launches */
export function resetSessionSplashForTesting() {
  splashSessionShown = false;
}

export interface AnimatedSplashScreenProps {
  duration?: number;
  onFinish?: () => void;
}

/**
 * AnimatedSplashScreen — Seamless, high-performance in-app startup animation
 * featuring the Aru streak celebration mascot, glowing golden aura, and smooth
 * fade-out transition. Automatically yields immediately to active alarms.
 */
const APP_TITLE_LETTERS = ["A", "A", "R", "A", "M", "B", "H"] as const;

function WaveLetter({
  letter,
  index,
  animated,
}: {
  letter: string;
  index: number;
  animated: boolean;
}) {
  const entrance = useSharedValue(animated ? 0 : 1);
  const wave = useSharedValue(0);

  useEffect(() => {
    if (!animated) {
      cancelAnimation(entrance);
      cancelAnimation(wave);
      entrance.value = 1;
      wave.value = 0;
      return;
    }

    const delayMs = 90 + index * 45;
    entrance.value = 0;
    wave.value = 0;

    entrance.value = withDelay(
      delayMs,
      withTiming(1, {
        duration: 320,
        easing: ReanimatedEasing.out(ReanimatedEasing.cubic),
      }),
    );

    wave.value = withDelay(
      delayMs + 180,
      withRepeat(
        withSequence(
          withTiming(1, {
            duration: 1100,
            easing: ReanimatedEasing.inOut(ReanimatedEasing.sin),
          }),
          withTiming(-1, {
            duration: 1100,
            easing: ReanimatedEasing.inOut(ReanimatedEasing.sin),
          }),
        ),
        -1,
        true,
      ),
    );

    return () => {
      cancelAnimation(entrance);
      cancelAnimation(wave);
    };
  }, [animated, entrance, index, wave]);

  const animStyle = useAnimatedStyle(() => {
    const enterY = (1 - entrance.value) * 10;
    const floatY = wave.value * -4;
    const scale = 0.96 + entrance.value * 0.04 + Math.max(0, wave.value) * 0.03;
    return {
      opacity: entrance.value,
      transform: [{ translateY: enterY + floatY }, { scale }],
    };
  });

  return (
    <Reanimated.View style={animStyle}>
      <TextR serif style={styles.appNameLetter}>
        {letter}
      </TextR>
    </Reanimated.View>
  );
}

function DawnAuraRipple({
  size,
  delayMs,
  animated,
}: {
  size: number;
  delayMs: number;
  animated: boolean;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!animated) {
      cancelAnimation(progress);
      progress.value = 0.35;
      return;
    }

    progress.value = 0;
    progress.value = withDelay(
      delayMs,
      withRepeat(
        withTiming(1, {
          duration: 2800,
          easing: ReanimatedEasing.out(ReanimatedEasing.quad),
        }),
        -1,
        false,
      ),
    );

    return () => {
      cancelAnimation(progress);
    };
  }, [animated, delayMs, progress]);

  const rippleStyle = useAnimatedStyle(() => {
    const scale = 0.68 + progress.value * 0.6;
    const opacity = animated ? (1 - progress.value) * 0.42 : 0.16;
    return {
      opacity,
      transform: [{ scale }],
    };
  });

  return (
    <Reanimated.View
      pointerEvents="none"
      style={[
        styles.auraRipple,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
        rippleStyle,
      ]}
    />
  );
}

function DawnWavesBackdrop({ animated }: { animated: boolean }) {
  const backDrift = useSharedValue(0);
  const frontDrift = useSharedValue(0);

  useEffect(() => {
    if (!animated) {
      cancelAnimation(backDrift);
      cancelAnimation(frontDrift);
      backDrift.value = 0;
      frontDrift.value = 0;
      return;
    }

    backDrift.value = withRepeat(
      withTiming(1, {
        duration: 4600,
        easing: ReanimatedEasing.inOut(ReanimatedEasing.sin),
      }),
      -1,
      true,
    );
    frontDrift.value = withRepeat(
      withTiming(1, {
        duration: 3600,
        easing: ReanimatedEasing.inOut(ReanimatedEasing.sin),
      }),
      -1,
      true,
    );

    return () => {
      cancelAnimation(backDrift);
      cancelAnimation(frontDrift);
    };
  }, [animated, backDrift, frontDrift]);

  const backStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -36 + backDrift.value * 36 },
      { translateY: Math.sin(backDrift.value * Math.PI) * -5 },
    ],
  }));

  const frontStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -frontDrift.value * 40 },
      { translateY: Math.cos(frontDrift.value * Math.PI) * 4 },
    ],
  }));

  return (
    <View style={styles.wavesContainer} pointerEvents="none">
      <Reanimated.View style={[styles.waveLayer, backStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 460 150" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="dawnWaveBack" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#F4B942" stopOpacity="0.16" />
              <Stop offset="100%" stopColor="#FFF9F5" stopOpacity="0.02" />
            </LinearGradient>
          </Defs>
          <Path
            d="M0 58 C 70 22, 145 92, 230 56 C 315 20, 390 88, 460 52 L 460 150 L 0 150 Z"
            fill="url(#dawnWaveBack)"
          />
        </Svg>
      </Reanimated.View>

      <Reanimated.View style={[styles.waveLayer, frontStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 460 130" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="dawnWaveFront" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#E56B27" stopOpacity="0.13" />
              <Stop offset="100%" stopColor="#FFF9F5" stopOpacity="0.03" />
            </LinearGradient>
          </Defs>
          <Path
            d="M0 56 C 85 90, 165 24, 250 56 C 335 88, 405 32, 460 56 L 460 130 L 0 130 Z"
            fill="url(#dawnWaveFront)"
          />
        </Svg>
      </Reanimated.View>
    </View>
  );
}

export function AnimatedSplashScreen({
  duration = 2600,
  onFinish,
}: AnimatedSplashScreenProps) {
  const alarm = useAlarmPresentation();
  const { t } = useLanguage();
  const decorativeMotion = useDecorativeMotion();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  // If an alarm is ringing or preparing, bypass animated splash immediately to never block wake
  const shouldSkip = shouldSkipSplash({
    alarmActive: alarm.active,
    alarmLoading: alarm.loading,
    startupAlarmActive: getAlarmStartupState().active,
    sessionShown: splashSessionShown,
  });

  const [mounted, setMounted] = useState(!shouldSkip);
  useLayoutEffect(() => {
    setStartupOverlayVisible(mounted && !shouldSkip);
  }, [mounted, shouldSkip]);
  const [fadeAnim] = useState(() => new Animated.Value(1));
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const [textAnim] = useState(() => new Animated.Value(0));
  const dismissed = useRef(false);

  const dismiss = useCallback(() => {
    if (dismissed.current) return;
    dismissed.current = true;
    splashSessionShown = true;

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1.04,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setMounted(false);
      onFinish?.();
    });
  }, [fadeAnim, scaleAnim, onFinish]);

  // Release native OS splash screen as soon as this component lays out
  const handleLayout = useCallback(() => {
    releaseStartupSplash();
  }, []);

  useEffect(() => {
    if (shouldSkip) {
      releaseStartupSplash();
      return;
    }

    // Smooth entrance of text elements
    Animated.timing(textAnim, {
      toValue: 1,
      duration: 520,
      delay: 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();

    // Auto-dismiss after duration
    const timer = setTimeout(() => {
      if (AppState.currentState === "active") {
        dismiss();
      }
    }, duration);

    // Handle backgrounding during splash
    let resumeTimer: ReturnType<typeof setTimeout> | null = null;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && !dismissed.current) {
        if (resumeTimer) clearTimeout(resumeTimer);
        resumeTimer = setTimeout(dismiss, 250);
      }
    });

    return () => {
      clearTimeout(timer);
      if (resumeTimer) clearTimeout(resumeTimer);
      subscription.remove();
    };
  }, [shouldSkip, duration, dismiss, textAnim]);

  if (!mounted || shouldSkip) {
    return null;
  }

  const isCompact = height < 740;
  const mascotSize = Math.min(
    270,
    Math.max(185, Math.round(height * (isCompact ? 0.25 : 0.3))),
  );

  return (
    <Animated.View
      onLayout={handleLayout}
      accessibilityRole="none"
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: Math.max(insets.bottom, 24),
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <DawnWavesBackdrop animated={decorativeMotion} />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Continue")}
        style={styles.touchArea}
        onPress={dismiss}
      >
        <View style={styles.centerContent}>
          {/* Aru Mascot Stage with Expanding Dawn Aura Ripples */}
          <View style={[styles.mascotStage, { height: mascotSize + 24 }]}>
            <DawnAuraRipple
              size={mascotSize + 44}
              delayMs={0}
              animated={decorativeMotion}
            />
            <DawnAuraRipple
              size={mascotSize + 44}
              delayMs={1400}
              animated={decorativeMotion}
            />
            <AruMascot
              clip="streak_celebration"
              size={mascotSize}
              glow="day"
              animated
              interactive={false}
            />
          </View>

          {/* Devotional Branding */}
          <Animated.View
            style={[
              styles.brandingGroup,
              {
                opacity: textAnim,
                transform: [
                  {
                    translateY: textAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [14, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.kickerPill}>
              <Sun size={12} color={C.saffron} />
              <TextR style={styles.kickerText}>{t("Wake with purpose")}</TextR>
            </View>

            <View
              accessible
              accessibilityRole="header"
              accessibilityLabel="Aarambh"
              style={styles.appNameRow}
            >
              {APP_TITLE_LETTERS.map((letter, index) => (
                <WaveLetter
                  key={`${letter}-${index}`}
                  letter={letter}
                  index={index}
                  animated={decorativeMotion}
                />
              ))}
            </View>

            <TextR style={styles.tagline}>
              {t("A calmer morning, a little wisdom every day.")}
            </TextR>
          </Animated.View>
        </View>

        {/* Discreet Tap to Begin Hint */}
        <Animated.View
          style={[
            styles.footerHint,
            {
              opacity: textAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 0.7],
              }),
            },
          ]}
        >
          <TextR style={styles.hintText}>{t("Tap anywhere to begin")}</TextR>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFF9F5",
    zIndex: 99999,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  wavesContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 170,
    overflow: "hidden",
  },
  waveLayer: {
    position: "absolute",
    left: 0,
    right: -60,
    bottom: 0,
    height: 150,
  },
  auraRipple: {
    position: "absolute",
    borderWidth: 1.5,
    borderColor: "rgba(229, 107, 39, 0.24)",
    backgroundColor: "rgba(244, 185, 66, 0.06)",
  },
  touchArea: {
    flex: 1,
    width: "100%",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  centerContent: {
    flex: 1,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  mascotStage: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  brandingGroup: {
    alignItems: "center",
    gap: 8,
    width: "100%",
    maxWidth: 380,
  },
  kickerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: "rgba(229, 107, 39, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.2)",
  },
  kickerText: {
    fontSize: 11,
    fontWeight: "800",
    color: C.primary,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  appNameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
    paddingVertical: 4,
  },
  appNameLetter: {
    fontSize: 34,
    fontWeight: "800",
    color: "#2C221A",
    letterSpacing: 3.5,
  },
  tagline: {
    fontSize: 14,
    lineHeight: 20,
    color: "#7A6658",
    textAlign: "center",
    fontWeight: "500",
    maxWidth: 290,
  },
  footerHint: {
    paddingVertical: 12,
    alignItems: "center",
  },
  hintText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#998070",
    letterSpacing: 0.3,
  },
});
