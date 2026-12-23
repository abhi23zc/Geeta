import { analyticsAttemptId, track, trackControl } from "@/analytics/events";
import { StorageRecoveryNotice } from "@/components/storage-recovery-notice";
import { offerStoreReview } from "@/features/reviews/coordinator";
import { useDecorativeMotion } from "@/hooks/use-motion-environment";
import { useLanguage } from "@/i18n/provider";
import { useAlarmPresentation } from "@/navigation/alarm-presentation";
import { serializedAudioMode } from "@/services/music/ownership";
import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import {
  Link,
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
} from "expo-router";
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  Flame,
  Flower2,
  Home,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sun,
  Sunrise,
} from "lucide-react-native";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  AppState,
  Pressable,
  Share,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Defs,
  RadialGradient,
  Rect,
  Stop,
  LinearGradient as SvgLinearGradient,
} from "react-native-svg";

import { AruMascot } from "@/components/aru-mascot";
import { MovingChakra } from "@/components/moving-chakra";
import { Screen, TextR } from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import {
  GitaNarrationSegment,
  GitaWord,
  localDateKey,
  type GitaVerse,
} from "@/data/gita-verses";
import { useProgress } from "@/features/progress/provider";
import { progressTransaction } from "@/features/progress/transactions";
import {
  TourHelpButton,
  TourTarget,
  useScreenTour,
} from "@/features/screen-tour";
import { useLocalDateKey } from "@/hooks/use-local-date-key";
import { replaceAppRoute } from "@/navigation/route-actions";
import {
  completeRewardStage,
  getAlarmPlaybackState,
  getAlarmPresentationState,
  getRewardOccurrence,
  getRitualCheckpoint,
  hasInvalidRitualCheckpoint,
  requestRitualUnlock,
  saveRitualCheckpoint,
  setAlarmRitualScreenAwake,
} from "@/services/alarm";
import {
  pinContent,
  preparePracticeRecording,
  saveTeaching,
} from "@/services/content-cache";
import { readWidgetShloka } from "@/services/daily-shloka-widget";
import {
  canCompleteGita,
  narrationBoundary,
  playableNarration,
  type GitaCheckpoint,
} from "@/services/ritual-checkpoint";
import { useContent } from "@/state/content-store";
import { useGitaProgress } from "@/state/gita-store";
import { useRitual } from "@/state/ritual-store";

import {
  alignedCues,
  createGitaPlayback,
  validPracticeCues,
  type PlaybackView,
} from "@/services/gita-playback";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const EMPTY_SEGMENTS: readonly GitaNarrationSegment[] = [];

/**
 * Converts academic Sanskrit IAST diacritics to clean, spoken phonetics.
 */
function toSimpleEnglish(text: string): string {
  if (!text) return "";
  return text
    .replace(/ā/g, "aa")
    .replace(/Ā/g, "Aa")
    .replace(/ī/g, "ee")
    .replace(/Ī/g, "Ee")
    .replace(/ū/g, "oo")
    .replace(/Ū/g, "Oo")
    .replace(/ṛ/g, "ri")
    .replace(/Ṛ/g, "Ri")
    .replace(/[śṣ]/g, "sh")
    .replace(/[ŚṢ]/g, "Sh")
    .replace(/ñ/g, "n")
    .replace(/ṅ/g, "n")
    .replace(/ṇ/g, "n")
    .replace(/ḍ/g, "d")
    .replace(/ṭ/g, "t")
    .replace(/ḥ/g, "h")
    .replace(/ṁ/g, "m")
    .replace(/’/g, "")
    .replace(/\bca\b/gi, "cha")
    .replace(/\bCa\b/g, "Cha")
    .replace(/\s*\|\s*/g, " · ")
    .replace(/\s*·(\s*·)+\s*/g, " · ")
    .replace(/(\s*·\s*)+$/gm, "")
    .replace(/^(\s*·\s*)+/gm, "")
    .trim();
}

function formatAlarmTime(value: string) {
  const [rawHour = "6", rawMinute = "30"] = value.split(":");
  const hour24 = Number(rawHour);
  const minute = Number(rawMinute);
  if (!Number.isFinite(hour24) || !Number.isFinite(minute)) return "6:30 AM";
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${hour24 >= 12 ? "PM" : "AM"}`;
}

// ─── 3D Tactile Round Button ──────────────────────────────────────────────────
function TactileRoundButton({
  onPress,
  children,
  size = 44,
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
    shadowOpacity: withSpring(pressed.value ? 0.08 : 0.16, {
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

// ─── Flowing Sacred Shloka Line (Fluid Golden Chanting Typography) ───────────
function SacredShlokaLine({
  segment,
  currentMs,
  isPlaying,
  transliteration,
  isSmall = false,
  isTablet = false,
  reduceMotion = false,
}: {
  segment: GitaNarrationSegment;
  currentMs: number;
  isPlaying: boolean;
  transliteration?: string;
  isSmall?: boolean;
  isTablet?: boolean;
  reduceMotion?: boolean;
}) {
  const active =
    isPlaying && currentMs >= segment.startMs && currentMs < segment.endMs;
  const complete = currentMs >= segment.endMs;

  const animStyle = useAnimatedStyle(() => {
    const targetOpacity = isPlaying ? (active ? 1 : complete ? 0.88 : 0.58) : 1;
    return {
      opacity: reduceMotion
        ? targetOpacity
        : withTiming(targetOpacity, { duration: 240 }),
    };
  });

  const sanskritDynamicStyle = isSmall
    ? { fontSize: 18, lineHeight: 27 }
    : isTablet
      ? { fontSize: 26, lineHeight: 38 }
      : undefined;

  const phoneticDynamicStyle = isSmall
    ? { fontSize: 12, lineHeight: 17 }
    : isTablet
      ? { fontSize: 16, lineHeight: 23 }
      : undefined;

  return (
    <Animated.View
      accessibilityState={{ selected: active }}
      style={[s.sacredLineWrap, active && s.cuePlateActive, animStyle]}
    >
      {/* Sacred Devanagari Verse Text */}
      <TextR
        serif
        style={[
          s.sacredLineSanskrit,
          sanskritDynamicStyle,
          !isPlaying && s.sacredLineSanskritResting,
          complete && s.sacredLineSanskritComplete,
          active && s.sacredLineSanskritActive,
        ]}
      >
        {segment.text}
      </TextR>

      {/* Phonetic Transliteration */}
      {transliteration ? (
        <TextR
          serif
          style={[
            s.sacredLinePhonetic,
            phoneticDynamicStyle,
            !isPlaying && s.sacredLinePhoneticResting,
            complete && s.sacredLinePhoneticComplete,
            active && s.sacredLinePhoneticActive,
          ]}
        >
          {transliteration}
        </TextR>
      ) : null}
    </Animated.View>
  );
}

// ─── Meaning Sentence Row ───────────────────────────────────────────────────
function MeaningSentenceRow({
  segment,
  currentMs,
  isPlaying,
  isSmall = false,
  isTablet = false,
  reduceMotion = false,
}: {
  segment: GitaNarrationSegment;
  currentMs: number;
  isPlaying: boolean;
  isSmall?: boolean;
  isTablet?: boolean;
  reduceMotion?: boolean;
}) {
  const active =
    isPlaying && currentMs >= segment.startMs && currentMs < segment.endMs;
  const complete = currentMs >= segment.endMs;

  const animStyle = useAnimatedStyle(() => {
    const targetOpacity = isPlaying ? (active ? 1 : complete ? 0.88 : 0.58) : 1;
    return {
      opacity: reduceMotion
        ? targetOpacity
        : withTiming(targetOpacity, { duration: 240 }),
    };
  });

  const meaningDynamicStyle = isSmall
    ? { fontSize: 14, lineHeight: 21 }
    : isTablet
      ? { fontSize: 20, lineHeight: 30 }
      : undefined;

  return (
    <Animated.View
      accessibilityState={{ selected: active }}
      style={[s.meaningRow, active && s.cuePlateActive, animStyle]}
    >
      <TextR
        style={[
          s.meaningSentenceText,
          meaningDynamicStyle,
          !isPlaying && s.meaningSentenceResting,
          complete && s.meaningSentenceComplete,
          active && s.meaningSentenceActive,
        ]}
      >
        {segment.text}
      </TextR>
    </Animated.View>
  );
}

// ─── #1 Drifting Golden Diya Motes ───────────────────────────────────────────
const MOTES_CONFIG = [
  {
    left: "16%" as const,
    bottom: "20%" as const,
    size: 6,
    dx: 10,
    dur: 5400,
    delay: 0,
  },
  {
    left: "26%" as const,
    bottom: "12%" as const,
    size: 4.5,
    dx: -8,
    dur: 6200,
    delay: 900,
  },
  {
    left: "40%" as const,
    bottom: "8%" as const,
    size: 5,
    dx: 9,
    dur: 5200,
    delay: 1800,
  },
  {
    right: "18%" as const,
    bottom: "24%" as const,
    size: 6.5,
    dx: -11,
    dur: 5800,
    delay: 400,
  },
  {
    right: "28%" as const,
    bottom: "10%" as const,
    size: 4,
    dx: 7,
    dur: 6500,
    delay: 1500,
  },
  {
    right: "13%" as const,
    bottom: "36%" as const,
    size: 5.5,
    dx: -8,
    dur: 6000,
    delay: 2300,
  },
  {
    left: "13%" as const,
    bottom: "38%" as const,
    size: 4,
    dx: 8,
    dur: 5600,
    delay: 2700,
  },
] as const;

function DriftingMote({
  config,
  motion,
}: {
  config: (typeof MOTES_CONFIG)[number];
  motion: boolean;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!motion) {
      progress.value = 0.35;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(
      config.delay,
      withRepeat(
        withTiming(1, {
          duration: config.dur,
          easing: Easing.inOut(Easing.ease),
        }),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(progress);
  }, [motion, progress, config.delay, config.dur]);

  const animStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity = p < 0.2 ? p / 0.2 : p > 0.78 ? (1 - p) / 0.22 : 0.85;
    const translateY = 12 - p * 74;
    const translateX = Math.sin(p * Math.PI * 2) * config.dx;
    const scale = 0.65 + Math.sin(p * Math.PI) * 0.45;
    return {
      opacity: motion ? opacity * 0.86 : 0.45,
      transform: [{ translateX }, { translateY }, { scale }],
    };
  });

  const posStyle =
    "left" in config
      ? { left: config.left, bottom: config.bottom }
      : { right: config.right, bottom: config.bottom };

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        s.ambientMote,
        posStyle,
        {
          width: config.size,
          height: config.size,
          borderRadius: config.size / 2,
          backgroundColor: "#F4B942",
        },
        animStyle,
      ]}
    />
  );
}

// ─── #4 Expanding Soundwave Halo Rings for Play Pill ─────────────────────────
function SoundwaveRings({
  active,
  motion,
}: {
  active: boolean;
  motion: boolean;
}) {
  const ring1 = useSharedValue(0);
  const ring2 = useSharedValue(0);

  useEffect(() => {
    if (!active || !motion) {
      cancelAnimation(ring1);
      cancelAnimation(ring2);
      ring1.value = 0;
      ring2.value = 0;
      return;
    }
    ring1.value = 0;
    ring2.value = 0;
    ring1.value = withRepeat(
      withTiming(1, { duration: 1900, easing: Easing.out(Easing.cubic) }),
      -1,
      false,
    );
    ring2.value = withDelay(
      950,
      withRepeat(
        withTiming(1, { duration: 1900, easing: Easing.out(Easing.cubic) }),
        -1,
        false,
      ),
    );
    return () => {
      cancelAnimation(ring1);
      cancelAnimation(ring2);
    };
  }, [active, motion, ring1, ring2]);

  const style1 = useAnimatedStyle(() => ({
    opacity: ring1.value === 0 ? 0 : (1 - ring1.value) * 0.62,
    transform: [{ scale: 0.96 + ring1.value * 0.56 }],
  }));
  const style2 = useAnimatedStyle(() => ({
    opacity: ring2.value === 0 ? 0 : (1 - ring2.value) * 0.62,
    transform: [{ scale: 0.96 + ring2.value * 0.56 }],
  }));

  if (!active || !motion) return null;

  return (
    <>
      <Animated.View pointerEvents="none" style={[s.soundwaveRing, style1]} />
      <Animated.View pointerEvents="none" style={[s.soundwaveRing, style2]} />
    </>
  );
}

// ─── Hero Meditative Dais & Ambient Sunrise Aura ─────────────────────────────
function MascotStage({
  onMascotPress,
  blessingMessage,
  isCompact = false,
  isSmall = false,
  isTablet = false,
  animated = true,
  isPlaying = false,
}: {
  onMascotPress: () => void;
  blessingMessage: string | null;
  isCompact?: boolean;
  isSmall?: boolean;
  isTablet?: boolean;
  animated?: boolean;
  isPlaying?: boolean;
}) {
  const { t: translate } = useLanguage();
  const motion = useDecorativeMotion() && animated;
  const { fontScale } = useWindowDimensions();
  const auraGlow = useSharedValue(0.58);

  useEffect(() => {
    if (!motion) {
      auraGlow.value = 0.62;
      return;
    }
    const halfDur = isPlaying ? 1550 : 2400;
    auraGlow.value = withRepeat(
      withSequence(
        withTiming(isPlaying ? 1 : 0.92, {
          duration: halfDur,
          easing: Easing.inOut(Easing.ease),
        }),
        withTiming(isPlaying ? 0.6 : 0.46, {
          duration: halfDur,
          easing: Easing.inOut(Easing.ease),
        }),
      ),
      -1,
      true,
    );
    return () => cancelAnimation(auraGlow);
  }, [motion, auraGlow, isPlaying]);

  const auraAnimStyle = useAnimatedStyle(() => ({
    opacity: auraGlow.value,
    transform: [{ scale: 0.95 + auraGlow.value * 0.1 }],
  }));

  const mascotSize = isSmall ? 172 : isCompact ? 196 : isTablet ? 268 : 228;
  const daisHeight = isSmall
    ? 178
    : isCompact || fontScale >= 1.25
      ? 202
      : isTablet
        ? 276
        : 236;

  return (
    <View
      style={[
        s.daisContainer,
        {
          height: daisHeight,
          marginTop: 0,
          marginBottom: isSmall || isCompact ? 2 : 6,
        },
      ]}
    >
      {/* Rich Concentric Golden Dawn Halo */}
      <Animated.View
        style={[s.daisAuraHalo, auraAnimStyle]}
        pointerEvents="none"
      >
        <Svg
          width="100%"
          height={daisHeight + 36}
          viewBox="0 0 360 250"
          preserveAspectRatio="xMidYMid meet"
        >
          <Defs>
            <RadialGradient
              id="softOrangeAura"
              cx="50%"
              cy="50%"
              rx="50%"
              ry="50%"
            >
              <Stop offset="0%" stopColor="#FDBA74" stopOpacity="0.68" />
              <Stop offset="34%" stopColor="#F4B942" stopOpacity="0.3" />
              <Stop offset="62%" stopColor="#FB923C" stopOpacity="0.11" />
              <Stop offset="100%" stopColor="#FFF9F5" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#softOrangeAura)" />
        </Svg>
      </Animated.View>

      {/* #1 Drifting Golden Diya Motes */}
      {!isSmall &&
        MOTES_CONFIG.map((cfg, idx) => (
          <DriftingMote key={idx} config={cfg} motion={motion} />
        ))}

      {/* Interactive Meditative Mascot */}
      <Pressable
        accessibilityHint={translate("Shows a short morning blessing")}
        accessibilityLabel={translate("Aru reading the Gita")}
        accessibilityRole="button"
        onPress={onMascotPress}
        style={s.mascotTouch}
      >
        <AruMascot
          clip="gita_reading"
          size={mascotSize}
          animated={animated}
          muted
          glow={false}
          interactive={false}
        />
      </Pressable>

      {/* Sacred Blessing Speech Bubble */}
      {blessingMessage && (
        <Animated.View
          entering={FadeInUp.duration(280)}
          exiting={FadeOut.duration(200)}
          style={[
            s.blessingBubble,
            isSmall && { paddingHorizontal: 10, paddingVertical: 5 },
          ]}
        >
          <Flower2
            size={isSmall ? 12 : 14}
            color="#D97706"
            style={s.noShrink}
          />
          <TextR
            style={[
              s.blessingText,
              isSmall && { fontSize: 10.5, lineHeight: 15 },
              isTablet && { fontSize: 13, lineHeight: 18 },
            ]}
          >
            {blessingMessage}
          </TextR>
        </Animated.View>
      )}
    </View>
  );
}

// ─── Word Meanings (Padartha) Tray ───────────────────────────────────────────
function WordMeaningsTray({
  words,
  onSelectWord,
  selectedWord,
  isSmall = false,
  isTablet = false,
}: {
  words: GitaWord[];
  onSelectWord: (word: GitaWord) => void;
  selectedWord: GitaWord | null;
  isSmall?: boolean;
  isTablet?: boolean;
}) {
  const { t: translate, text: translateText } = useLanguage();
  return (
    <View style={s.padarthaContainer}>
      <View style={s.padarthaHeaderRow}>
        <View style={s.padarthaBadge}>
          <Flower2
            size={isSmall ? 10 : 12}
            color="#9A3C08"
            style={s.noShrink}
          />
          <TextR
            style={[
              s.padarthaKicker,
              isSmall && { fontSize: 9.5, lineHeight: 15 },
            ]}
          >
            {translate("PADARTHA · SACRED ROOTS")}
          </TextR>
        </View>
        <TextR
          style={[
            s.padarthaSubtext,
            isSmall && { fontSize: 10, lineHeight: 15 },
          ]}
        >
          {translate("Tap to reveal depth")}
        </TextR>
      </View>

      <View style={s.padarthaChipsRow}>
        {words.map((item, i) => {
          const isSelected = selectedWord?.sanskrit === item.sanskrit;
          return (
            <Pressable
              accessibilityLabel={translateText(
                `${item.sanskrit}: ${item.meaning}`,
              )}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              key={i}
              onPress={() => onSelectWord(item)}
              style={({ pressed }) => [
                s.padarthaChip,
                isSmall && { paddingHorizontal: 9, paddingVertical: 6 },
                isSelected && s.padarthaChipActive,
                pressed && { opacity: 0.82, transform: [{ scale: 0.96 }] },
              ]}
            >
              <TextR
                serif
                numberOfLines={2}
                style={[
                  s.padarthaChipSanskrit,
                  isSmall && { fontSize: 13.5, lineHeight: 19 },
                  isTablet && { fontSize: 17, lineHeight: 24 },
                  isSelected && s.padarthaChipSanskritActive,
                ]}
              >
                {item.sanskrit}
              </TextR>
              <TextR
                numberOfLines={2}
                style={[
                  s.padarthaChipMeaning,
                  isSmall && { fontSize: 10.5, lineHeight: 15 },
                  isTablet && { fontSize: 13, lineHeight: 19 },
                  isSelected && s.padarthaChipMeaningActive,
                ]}
              >
                {item.meaning}
              </TextR>
            </Pressable>
          );
        })}
      </View>

      {selectedWord && (
        <Animated.View
          entering={FadeInDown.duration(200)}
          style={[s.padarthaDetailCard, isSmall && { padding: 10 }]}
        >
          <View style={s.padarthaDetailGlow} />
          <TextR
            serif
            style={[
              s.padarthaDetailWord,
              isSmall && { fontSize: 14.5, lineHeight: 20 },
            ]}
          >
            {selectedWord.sanskrit}
          </TextR>
          <TextR
            style={[
              s.padarthaDetailMeaning,
              isSmall && { fontSize: 12, lineHeight: 18 },
            ]}
          >
            “{selectedWord.meaning}”
          </TextR>
          <TextR
            style={[
              s.padarthaDetailHint,
              isSmall && { fontSize: 10.5, lineHeight: 16 },
            ]}
          >
            {translate("Reflect on how this applies to your actions today.")}
          </TextR>
        </Animated.View>
      )}
    </View>
  );
}

// ─── Main Gita Screen ────────────────────────────────────────────────────────
export default function Gita() {
  return <GitaReader />;
}

export function DailyShlokaReader() {
  const { teaching } = useLocalSearchParams<{ teaching?: string }>();
  return <GitaReader key={teaching} widgetKey={teaching ?? ""} />;
}

function GitaReader({ widgetKey }: { widgetKey?: string }) {
  const { t: translate } = useLanguage();
  const progressStore = useGitaProgress();
  const { ready } = progressStore;
  const { ready: contentReady } = useContent();
  const currentDate = useLocalDateKey();
  const [today] = useState(currentDate);
  const [widgetPractice, setWidgetPractice] = useState<GitaVerse | null>();
  useEffect(() => {
    if (widgetKey === undefined) return;
    let active = true;
    void readWidgetShloka(widgetKey)
      .catch(() => null)
      .then((practice) => {
        if (active) setWidgetPractice(practice);
      });
    return () => {
      active = false;
    };
  }, [widgetKey]);
  if (
    !ready ||
    !contentReady ||
    (widgetKey !== undefined && widgetPractice === undefined)
  ) {
    return (
      <Screen>
        <View style={s.loading}>
          <MovingChakra size={32} color={C.saffron} />
          <TextR style={s.loadingText}>
            {translate("Preparing today’s contemplation…")}
          </TextR>
          <StorageRecoveryNotice store={progressStore} />
        </View>
      </Screen>
    );
  }
  return (
    <>
      <StorageRecoveryNotice store={progressStore} />
      <GitaContent key={today} today={today} widgetPractice={widgetPractice} />
    </>
  );
}

function GitaContent({
  today,
  widgetPractice,
}: {
  today: string;
  widgetPractice?: GitaVerse | null;
}) {
  const { t: translate, text: translateText, language } = useLanguage();
  const navigation = useNavigation("/");
  const alarmPresentation = useAlarmPresentation();
  const fromWidget = widgetPractice !== undefined;
  const { entry: requestedEntry } = useLocalSearchParams<{
    entry?: "alarm" | "manual";
  }>();
  const entry = fromWidget ? undefined : requestedEntry;
  const rewardOccurrence = useRef(getRewardOccurrence());
  const completedAlarmForReview = useRef<string | null>(null);
  const [sessionId] = useState(() =>
    entry === "alarm" ? getAlarmPresentationState().sessionId : null,
  );
  const [restored] = useState(() => {
    const c = getRitualCheckpoint("gita");
    return entry === "alarm" && c?.stage === "gita" ? c : null;
  });
  const { progress: dailyProgress, refresh: refreshRewards } = useProgress();
  const completingReward = useRef(false);
  const { alarmTime: legacyAlarmTime } = useRitual();
  const occurrenceAt =
    alarmPresentation.sessionId === sessionId
      ? alarmPresentation.occurrenceAt
      : undefined;
  const alarmTime = occurrenceAt
    ? new Date(occurrenceAt).toTimeString().slice(0, 5)
    : legacyAlarmTime;
  const { width, height, fontScale } = useWindowDimensions();
  const isSmall = width < 375;
  const isTablet = width >= 768;
  const isCompact = height < 780;
  const wrapHeader = width < 340 || fontScale >= 1.25;
  const reduceMotion = useReducedMotion();

  const content = useContent();
  // Freeze this session's revision while the publisher or cache refreshes.
  const [verse] = useState(() => {
    const selected = restored?.verse ?? content.practice;
    if (fromWidget)
      return { ...(widgetPractice ?? content.practice), narration: undefined };
    return playableNarration(selected.narration)
      ? selected
      : { ...selected, narration: undefined };
  });
  useEffect(
    () =>
      verse.narration?.assetId
        ? pinContent(verse.narration.assetId)
        : undefined,
    [verse],
  );
  const [narration, setNarration] = useState(verse.narration);
  const narrationRef = useRef(narration);
  useEffect(() => {
    narrationRef.current = narration;
  }, [narration]);
  const insets = useSafeAreaInsets();
  const player = useAudioPlayer(verse.narration?.audioSource ?? null, {
    updateInterval: 80,
  });
  const progressStore = useGitaProgress();

  const [selectedWord, setSelectedWord] = useState<GitaWord | null>(null);
  const [blessingMessage, setBlessingMessage] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  useScreenTour("gita", {
    enabled: !fromWidget && entry !== "alarm" && !sessionComplete,
  });
  const [readingAvailable, setReadingAvailable] = useState(
    !narration || !!restored?.readingAvailable,
  );
  const [readingConfirmed] = useState(!!restored?.readingConfirmed);
  const [checkpointError, setCheckpointError] = useState(() =>
    hasInvalidRitualCheckpoint("gita")
      ? "Saved practice could not be restored. This phase has restarted."
      : "",
  );
  const [breathingSkipped] = useState(
    () =>
      entry === "alarm" &&
      getAlarmPresentationState().breathingSkipped === true,
  );
  const [pointsPending, setPointsPending] = useState(
    () =>
      !!restored?.complete &&
      entry === "alarm" &&
      !breathingSkipped &&
      !getRewardOccurrence()?.test,
  );
  useEffect(() => {
    if (
      restored?.complete &&
      entry === "alarm" &&
      !breathingSkipped &&
      !rewardOccurrence.current?.test
    )
      void refreshRewards().then((ok) => setPointsPending(!ok));
  }, [breathingSkipped, entry, refreshRewards, restored]);
  const controllerRef = useRef<ReturnType<typeof createGitaPlayback> | null>(
    null,
  );
  const checkpoint = useRef<GitaCheckpoint | null>(null);
  const latestPosition = useRef(restored?.positionMs ?? 0);
  const latestThrough = useRef(restored?.playedThroughMs ?? 0);
  const latestFinished = useRef(!!restored?.playbackFinished);
  const latestDuration = useRef(restored?.durationMs ?? 0);
  const legacyCompleted =
    !!restored?.complete && restored.playbackFinished === undefined;
  const persist = useCallback(
    async (override?: Partial<GitaCheckpoint>) => {
      if (checkpoint.current)
        await saveRitualCheckpoint({
          ...checkpoint.current,
          positionMs: latestPosition.current,
          playedThroughMs: latestThrough.current,
          playbackFinished:
            legacyCompleted && !latestFinished.current
              ? undefined
              : latestFinished.current,
          durationMs: latestDuration.current,
          ...override,
        });
    },
    [legacyCompleted],
  );
  const autoStartAttempted = useRef(false);
  const blessingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusedRef = useRef(false);
  useEffect(() => {
    checkpoint.current = sessionId
      ? {
          version: 1,
          sessionId,
          stage: "gita",
          verse: { ...verse, narration },
          positionMs: latestPosition.current,
          playedThroughMs: latestThrough.current,
          completionMs: narrationBoundary(narration),
          playbackFinished:
            legacyCompleted && !latestFinished.current
              ? undefined
              : latestFinished.current,
          durationMs: latestDuration.current,
          readingAvailable,
          readingConfirmed,
          complete: sessionComplete,
          paused: controllerRef.current?.getView().state !== "playing",
        }
      : null;
    if (sessionId)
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
  }, [
    narration,
    persist,
    readingAvailable,
    readingConfirmed,
    sessionComplete,
    sessionId,
    verse,
    legacyCompleted,
  ]);
  const [playback, setPlayback] = useState<PlaybackView>(() => ({
    state: narration ? "loading" : "unavailable",
    positionMs: restored?.positionMs ?? 0,
    throughMs: restored?.playedThroughMs ?? 0,
    playbackFinished: !!restored?.playbackFinished,
    durationMs: restored?.durationMs ?? 0,
    readingAvailable,
    preparing: false,
    reason: "",
  }));
  const diagnostics = useRef(0);
  const [timingsRejected, setTimingsRejected] = useState(false);
  useEffect(() => {
    if (fromWidget) return;
    // Native property getters stop working once Expo releases the shared object.
    // Keep diagnostics independent of the player during blur/unmount cleanup.
    const playerId = player.id;
    const controller = createGitaPlayback({
      narration: verse.narration,
      positionMs: restored?.positionMs ?? 0,
      throughMs: restored?.playedThroughMs ?? 0,
      playbackFinished: !!restored?.playbackFinished,
      durationMs: restored?.durationMs ?? 0,
      readingAvailable: !verse.narration || !!restored?.readingAvailable,
      player,
      initiallyPaused: !!restored,
      eligible: () =>
        focusedRef.current &&
        AppState.currentState === "active" &&
        (!sessionId ||
          (getAlarmPresentationState().sessionId === sessionId &&
            getAlarmPresentationState().stage === "gita")),
      prepare: () => preparePracticeRecording(verse),
      repaired: async (repaired) => {
        if (checkpoint.current) {
          const updated = {
            ...checkpoint.current,
            verse: { ...verse, narration: repaired },
            completionMs: narrationBoundary(repaired),
          };
          await saveRitualCheckpoint(updated);
          if (
            controllerRef.current === controller &&
            focusedRef.current &&
            AppState.currentState === "active"
          )
            checkpoint.current = updated;
        }
      },
      installed: (nextNarration) => {
        narrationRef.current = nextNarration;
        setNarration(nextNarration);
      },
      changed: (next) => {
        const justFinished = next.playbackFinished && !latestFinished.current;
        latestPosition.current = next.positionMs;
        latestThrough.current = next.throughMs;
        latestFinished.current = next.playbackFinished;
        latestDuration.current = next.durationMs;
        if (
          next.durationMs > 0 &&
          !validPracticeCues(narrationRef.current, next.durationMs, verse)
        )
          setTimingsRejected(true);
        if (next.readingAvailable) setReadingAvailable(true);
        setPlayback(next);
        if (justFinished && sessionId)
          void persist({ paused: true }).catch(() =>
            setCheckpointError("Could not save ritual progress. Please retry."),
          );
      },
      diagnostic: (event, generation, state) => {
        if (__DEV__ && diagnostics.current++ < 120)
          console.debug("[gita-playback]", {
            player: playerId,
            event,
            generation,
            state,
          });
      },
    });
    controllerRef.current = controller;
    if (__DEV__ && diagnostics.current++ < 120)
      console.debug("[gita-playback]", {
        player: playerId,
        event: "subscribe",
      });
    const subscription = player.addListener(
      "playbackStatusUpdate",
      controller.observe,
    );
    controller.observe(player.currentStatus);
    const timer = setInterval(() => controller.tick(), 1000);
    return () => {
      clearInterval(timer);
      if (controllerRef.current === controller) controllerRef.current = null;
      controller.dispose();
      try {
        subscription.remove();
      } catch {
        // Expo may have already released the native player during reload/unmount.
      }
    };
  }, [fromWidget, player, restored, sessionId, verse, persist]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (sessionId && focusedRef.current && AppState.currentState === "active")
        void persist({
          paused: controllerRef.current?.getView().state !== "playing",
        }).catch(() =>
          setCheckpointError("Could not save ritual progress. Please retry."),
        );
    }, 5000);
    return () => {
      clearInterval(timer);
      void persist({ paused: true }).catch(() => undefined);
    };
  }, [persist, sessionId]);

  useEffect(() => {
    if (focused && !fromWidget)
      void setAlarmRitualScreenAwake(!sessionComplete);
  }, [focused, fromWidget, sessionComplete]);

  const cuesValid = validPracticeCues(narration, playback.durationMs, verse);
  const synchronized = cuesValid && !timingsRejected;
  const segments = synchronized
    ? (narration?.segments ?? EMPTY_SEGMENTS)
    : EMPTY_SEGMENTS;
  const currentMs = playback.positionMs;
  const isPlaying = playback.state === "playing";
  const readerLabels = verse.readerLabels ?? {
    primary: translate("Shloka"),
    interpretation: translate("Meaning"),
    glossary: translate("Word meanings"),
  };
  const referenceLabel =
    verse.referenceLabel ??
    translate("chapterVerse", { chapter: verse.chapter, verse: verse.verse });

  const sanskrit = segments.filter((item) => item.kind === "sanskrit");
  const hindi = segments.filter((item) => item.kind === "meaning");
  const meaningStartMs = hindi[0]?.startMs;
  const totalDurationMs = playback.durationMs > 0 ? playback.durationMs : 0;
  const audioProgress = playback.playbackFinished
    ? 1
    : totalDurationMs > 0
      ? Math.min(1, Math.max(0, currentMs / totalDurationMs))
      : 0;
  // Use exact cue timestamps when synced; otherwise shift glow from Shloka -> Meaning at 40%.
  // When finished, return "none" so both Shloka and Meaning stay crisp and fully readable.
  const activeSection: "shloka" | "meaning" | "none" =
    isPlaying && totalDurationMs > 0
      ? synchronized && meaningStartMs !== undefined
        ? currentMs >= meaningStartMs
          ? "meaning"
          : "shloka"
        : audioProgress < 0.4
          ? "shloka"
          : "meaning"
      : "none";
  const isShlokaFocused = activeSection === "shloka";
  const isMeaningFocused = activeSection === "meaning";
  const canCompleteNow = canCompleteGita(
    playback.playbackFinished,
    readingAvailable && readingConfirmed,
  );
  const ctaFillPct = canCompleteNow
    ? 100
    : Math.min(100, Math.max(0, Math.round(audioProgress * 100)));
  const ctaUseLightInk = canCompleteNow || ctaFillPct >= 74;
  const ctaUseLightIcon = canCompleteNow || ctaFillPct >= 34;
  const isBookmarked = progressStore.bookmarks.has(verse.id);

  // Silky 60fps flowing progress bar (GPU translateX + continuous remaining-duration glide)
  const [ctaTrackWidth, setCtaTrackWidth] = useState(0);
  const smoothFill = useSharedValue(canCompleteNow ? 1 : audioProgress);
  const lastSyncMsRef = useRef(0);

  useEffect(() => {
    if (canCompleteNow) {
      cancelAnimation(smoothFill);
      smoothFill.value = reduceMotion
        ? 1
        : withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });
      return;
    }
    if (!isPlaying || totalDurationMs <= 0 || reduceMotion) {
      cancelAnimation(smoothFill);
      smoothFill.value = reduceMotion
        ? audioProgress
        : withTiming(audioProgress, {
            duration: 180,
            easing: Easing.out(Easing.cubic),
          });
      lastSyncMsRef.current = currentMs;
      return;
    }
    // Only re-target if playback jumped/scrubbed noticeably; otherwise let the linear glide flow uninterrupted.
    const driftMs = Math.abs(currentMs - lastSyncMsRef.current);
    const shouldStart =
      driftMs > 450 || smoothFill.value < 0.005 || currentMs < 150;
    lastSyncMsRef.current = currentMs;
    if (shouldStart) {
      smoothFill.value = audioProgress;
      const remainingMs = Math.max(120, totalDurationMs - currentMs);
      smoothFill.value = withTiming(1, {
        duration: remainingMs,
        easing: Easing.linear,
      });
    }
  }, [
    canCompleteNow,
    isPlaying,
    totalDurationMs,
    audioProgress,
    currentMs,
    reduceMotion,
    smoothFill,
  ]);

  const flowingFillStyle = useAnimatedStyle(() => {
    if (ctaTrackWidth <= 0) {
      return {
        width: `${Math.max(0, Math.min(100, smoothFill.value * 100))}%`,
      };
    }
    return {
      width: ctaTrackWidth,
      transform: [{ translateX: (smoothFill.value - 1) * ctaTrackWidth }],
      borderTopRightRadius: smoothFill.value >= 0.94 ? 26 : 16,
      borderBottomRightRadius: smoothFill.value >= 0.94 ? 26 : 16,
    };
  });

  // #1 + #3 Combo: Subtle Text Pulse + Soft Edge-to-Edge Golden Glow
  const textGlowPulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion || !focused) {
      cancelAnimation(textGlowPulse);
      textGlowPulse.value = 0;
      return;
    }
    const halfDur = isPlaying ? 1150 : 1550;
    textGlowPulse.value = 0;
    textGlowPulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: halfDur, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: halfDur, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    return () => cancelAnimation(textGlowPulse);
  }, [isPlaying, focused, reduceMotion, textGlowPulse]);

  const shlokaComboTextStyle = useAnimatedStyle(() => {
    if (isMeaningFocused) {
      return {
        color: "#4A2E1F",
        opacity: 1,
        textShadowColor: "rgba(244, 185, 66, 0)",
        textShadowRadius: 0,
      };
    }
    const p = textGlowPulse.value;
    return {
      color: interpolateColor(p, [0, 1], ["#3A2116", "#A8470C"]),
      opacity: 1,
      textShadowColor: interpolateColor(
        p,
        [0, 1],
        ["rgba(229, 107, 39, 0.06)", "rgba(229, 107, 39, 0.28)"],
      ),
      textShadowOffset: { width: 0, height: 0 },
      textShadowRadius: 1 + p * 4.5,
    };
  });

  const meaningComboTextStyle = useAnimatedStyle(() => {
    if (isShlokaFocused) {
      return {
        color: "#4A3528",
        opacity: 1,
        textShadowColor: "rgba(229, 107, 39, 0)",
        textShadowRadius: 0,
      };
    }
    if (!isMeaningFocused) {
      return {
        color: "#362318",
        opacity: 1,
        textShadowColor: "rgba(229, 107, 39, 0)",
        textShadowRadius: 0,
      };
    }
    const p = textGlowPulse.value;
    return {
      color: interpolateColor(p, [0, 1], ["#3A2116", "#A8470C"]),
      opacity: 1,
      textShadowColor: interpolateColor(
        p,
        [0, 1],
        ["rgba(229, 107, 39, 0.06)", "rgba(229, 107, 39, 0.28)"],
      ),
      textShadowOffset: { width: 0, height: 0 },
      textShadowRadius: 1 + p * 4.5,
    };
  });

  // Gentle single-layer dimming while playing only — never stacked and never faded when finished.
  const shlokaBlockDimStyle = useAnimatedStyle(() => ({
    opacity: withTiming(isPlaying && isMeaningFocused ? 0.78 : 1, {
      duration: 420,
    }),
  }));

  const meaningBlockDimStyle = useAnimatedStyle(() => ({
    opacity: withTiming(isPlaying && isShlokaFocused ? 0.76 : 1, {
      duration: 420,
    }),
  }));

  const diyaAuraStyle = useAnimatedStyle(() => ({
    opacity: 0.62 + textGlowPulse.value * 0.38,
    transform: [{ scale: 1.02 + textGlowPulse.value * 0.04 }],
  }));

  // Completion subtle pop + soft haptic (no shimmer sweep in button)
  const completeScale = useSharedValue(1);
  const prevCompleteRef = useRef(canCompleteNow);

  useEffect(() => {
    if (canCompleteNow && !prevCompleteRef.current && focused) {
      try {
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
      } catch {}
      if (!reduceMotion) {
        completeScale.value = withSequence(
          withSpring(1.03, { damping: 12, stiffness: 260 }),
          withSpring(1, { damping: 15, stiffness: 220 }),
        );
      }
    }
    prevCompleteRef.current = canCompleteNow;
  }, [canCompleteNow, focused, reduceMotion, completeScale]);

  const completePopStyle = useAnimatedStyle(() => ({
    transform: [{ scale: completeScale.value }],
  }));
  const currentStreak = dailyProgress?.current ?? 0;
  const analyticsContent = useMemo(
    () => ({
      content_type: fromWidget ? ("daily_shloka" as const) : ("gita" as const),
      content_id: verse.id,
      entry_point: fromWidget
        ? ("widget" as const)
        : entry === "alarm"
          ? ("alarm" as const)
          : ("manual" as const),
    }),
    [entry, fromWidget, verse.id],
  );
  const audioAttempt = useRef<
    { id: string; started: boolean; ended: boolean } | undefined
  >(undefined);
  useEffect(() => {
    if (!focused) return;
    track("shloka_viewed", analyticsContent);
    if (analyticsContent.entry_point === "widget")
      track("feature_opened", {
        feature: "daily_shloka",
        entry_point: "widget",
      });
  }, [analyticsContent, focused]);
  useEffect(() => {
    if (!focused) return;
    const state = playback.state;
    if (state === "playing") {
      const previous = audioAttempt.current;
      if (!previous || previous.ended)
        audioAttempt.current = {
          id: analyticsAttemptId(),
          started: false,
          ended: false,
        };
      const attempt = audioAttempt.current!;
      track(attempt.started ? "shloka_audio_resumed" : "shloka_audio_started", {
        ...analyticsContent,
        attempt_id: attempt.id,
      });
      attempt.started = true;
    } else if (state === "finished" || state === "unavailable") {
      const previous = audioAttempt.current;
      if (previous?.ended || (state === "finished" && !previous?.started))
        return;
      const attempt = previous ?? {
        id: analyticsAttemptId(),
        started: false,
        ended: false,
      };
      attempt.ended = true;
      audioAttempt.current = attempt;
      track(
        state === "finished" ? "shloka_audio_completed" : "shloka_audio_failed",
        { ...analyticsContent, attempt_id: attempt.id },
      );
    }
  }, [analyticsContent, focused, playback.state]);

  const transliterationLines = verse.transliteration
    ? verse.transliteration.split("\n").map(toSimpleEnglish)
    : [];

  const pause = useCallback(() => {
    controllerRef.current?.cancel();
    void persist({ paused: true }).catch(() =>
      setCheckpointError("Could not save ritual progress. Please retry."),
    );
  }, [persist]);
  const pauseNarration = useCallback(() => {
    if (audioAttempt.current?.started && !audioAttempt.current.ended) {
      track("shloka_audio_paused", {
        ...analyticsContent,
        attempt_id: audioAttempt.current.id,
      });
    }
    pause();
  }, [analyticsContent, pause]);
  const startNarration = useCallback(() => {
    audioAttempt.current = {
      id: analyticsAttemptId(),
      started: false,
      ended: false,
    };
    track("shloka_audio_requested", {
      ...analyticsContent,
      attempt_id: audioAttempt.current.id,
    });
    void controllerRef.current?.play(true);
  }, [analyticsContent]);
  const resumeNarration = useCallback(() => {
    if (!audioAttempt.current || audioAttempt.current.ended) {
      audioAttempt.current = {
        id: analyticsAttemptId(),
        started: false,
        ended: false,
      };
      track("shloka_audio_requested", {
        ...analyticsContent,
        attempt_id: audioAttempt.current.id,
      });
    }
    void controllerRef.current?.play();
  }, [analyticsContent]);
  const playFromStart = useCallback(() => {
    autoStartAttempted.current = true;
    startNarration();
  }, [startNarration]);

  const completePractice = useCallback(async () => {
    if (
      fromWidget ||
      sessionComplete ||
      completingReward.current ||
      !focusedRef.current ||
      !canCompleteGita(
        latestFinished.current,
        readingAvailable && readingConfirmed,
      )
    )
      return;
    if (
      sessionId &&
      (getAlarmPresentationState().sessionId !== sessionId ||
        getAlarmPresentationState().stage !== "gita")
    )
      return;
    completingReward.current = true;
    pause();
    try {
      await persist({
        readingAvailable,
        readingConfirmed,
        paused: true,
        complete: false,
      });
      const occurrence = rewardOccurrence.current;
      if (
        entry === "alarm" &&
        !breathingSkipped &&
        occurrence?.id &&
        !occurrence.test
      ) {
        const saved = await progressTransaction(() =>
          completeRewardStage(occurrence.id!, "gita"),
        );
        if (!saved) throw new Error("Ritual receipt unavailable");
        setPointsPending(!(await refreshRewards()));
        completedAlarmForReview.current = sessionId ?? null;
      }
      progressStore.completeDailyPractice(localDateKey(), verse.id);
      setSessionComplete(true);
      await persist({
        readingAvailable,
        readingConfirmed,
        paused: true,
        complete: true,
      });
      track("shloka_practice_completed", analyticsContent);
      if (navigation.isFocused() && replaceAppRoute(navigation, "/")) {
        if (sessionId && completedAlarmForReview.current === sessionId) {
          completedAlarmForReview.current = null;
          offerStoreReview({
            trigger: "alarm_routine",
            from: "/gita",
            destination: "/",
          });
        }
      }
    } catch {
      track("shloka_practice_failed", analyticsContent);
      Alert.alert(
        translate("Progress"),
        translate("Could not save ritual progress. Please retry."),
      );
    } finally {
      completingReward.current = false;
    }
  }, [
    analyticsContent,
    breathingSkipped,
    entry,
    fromWidget,
    navigation,
    pause,
    persist,
    progressStore,
    readingAvailable,
    readingConfirmed,
    refreshRewards,
    sessionComplete,
    sessionId,
    translate,
    verse.id,
  ]);

  const exitToHome = useCallback(() => {
    pause();
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    replaceAppRoute(navigation, "/");
  }, [navigation, pause]);

  const returnToHomepage = useCallback(async () => {
    if (!sessionComplete || !focusedRef.current) return;
    pause();
    try {
      await persist({ complete: true, paused: true });
      if (navigation.isFocused() && replaceAppRoute(navigation, "/")) {
        if (sessionId && completedAlarmForReview.current === sessionId) {
          completedAlarmForReview.current = null;
          offerStoreReview({
            trigger: "alarm_routine",
            from: "/gita",
            destination: "/",
          });
        }
      }
    } catch {
      Alert.alert(
        translate("Progress"),
        translate("Could not save ritual progress. Please retry."),
      );
    }
  }, [navigation, pause, persist, sessionComplete, sessionId, translate]);

  useEffect(() => {
    if (fromWidget) return;
    serializedAudioMode({
      playsInSilentMode: true,
      interruptionMode: "doNotMix",
      shouldPlayInBackground: false,
    }).catch(() => undefined);
  }, [fromWidget]);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      focusedRef.current = true;
      return () => {
        focusedRef.current = false;
        setFocused(false);
        pause();
      };
    }, [pause]),
  );

  useEffect(() => {
    if (
      !focused ||
      sessionComplete ||
      entry !== "alarm" ||
      !narration ||
      playback.state !== "ready" ||
      restored ||
      autoStartAttempted.current
    )
      return;

    autoStartAttempted.current = true;
    let cancelled = false;
    const startIfVisible = () => {
      if (
        !cancelled &&
        focusedRef.current &&
        AppState.currentState === "active"
      )
        startNarration();
    };
    getAlarmPlaybackState()
      .then((alarm) => {
        if (!alarm.ringing) startIfVisible();
      })
      .catch(startIfVisible);
    return () => {
      cancelled = true;
    };
  }, [
    entry,
    focused,
    narration,
    restored,
    sessionComplete,
    startNarration,
    playback.state,
  ]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") pause();
    });
    return () => subscription.remove();
  }, [pause]);

  useEffect(
    () => () => {
      if (blessingTimer.current) clearTimeout(blessingTimer.current);
    },
    [],
  );

  const shareVerse = async () => {
    if (!(await requestRitualUnlock())) return;
    if (
      !navigation.isFocused() ||
      (sessionId &&
        (getAlarmPresentationState().sessionId !== sessionId ||
          getAlarmPresentationState().stage !== "gita"))
    )
      return;
    track("content_share_requested", analyticsContent);
    await Share.share({
      title:
        translate("Today’s Gita ·") + " " + verse.chapter + "." + verse.verse,
      message:
        verse.sanskrit +
        "\n\n" +
        verse.transliteration +
        "\n\n" +
        verse.meaning +
        "\n\n— Bhagavad Gita",
    }).catch(() => track("content_share_failed", analyticsContent));
  };

  const handleMascotTap = () => {
    const blessings = [
      "The Divine resides as the eternal Self within you",
      "Awaken with clear intent & calm mind",
      "See the sacred in all beings today",
      "Act with whole heart, free from anxiety",
    ];
    const pick = blessings[Math.floor(Math.random() * blessings.length)];
    setBlessingMessage(pick);
    if (blessingTimer.current) clearTimeout(blessingTimer.current);
    blessingTimer.current = setTimeout(() => setBlessingMessage(null), 3800);
  };

  const headerBtnSize = isSmall ? 34 : isTablet ? 44 : isCompact ? 36 : 38;
  const headerIconSize = isSmall ? 15 : isTablet ? 20 : 17;

  return (
    <Screen
      contentContainerStyle={[
        s.screenContent,
        { paddingBottom: Math.max(insets.bottom + 28, 56) },
      ]}
    >
      {checkpointError ? (
        <Pressable
          accessibilityRole="button"
          style={s.noticeBanner}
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
          <TextR accessibilityRole="alert" style={s.noticeBannerText}>
            {translateText(checkpointError)}
          </TextR>
        </Pressable>
      ) : null}
      {pointsPending ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void refreshRewards().then((ok) => setPointsPending(!ok));
          }}
          style={s.noticeBanner}
        >
          <TextR accessibilityRole="alert" style={s.noticeBannerText}>
            {translate("Practice completed; points pending. Tap to retry.")}
          </TextR>
        </Pressable>
      ) : null}
      {entry === "alarm" ? (
        <View style={s.topAlarmRow}>
          <View
            style={[
              s.topAlarmPill,
              isSmall && { paddingHorizontal: 10, paddingVertical: 5 },
            ]}
          >
            <Sunrise
              size={isSmall ? 11 : 13}
              color="#8A5D18"
              strokeWidth={2.3}
              style={s.noShrink}
            />
            <TextR
              style={[
                s.topAlarmText,
                isSmall && { fontSize: 10, lineHeight: 15 },
              ]}
            >
              {translate("MORNING ALARM RITUAL ·")} {formatAlarmTime(alarmTime)}
            </TextR>
          </View>
        </View>
      ) : null}

      {/* ─── 1. Sacred Header with Diya Streak Altar ────────────────────────── */}
      <View style={[s.headerRow, wrapHeader && s.headerRowWrapped]}>
        <TactileRoundButton
          onPress={exitToHome}
          accessibilityLabel={translate("Back to Home")}
          size={headerBtnSize}
          style={s.noShrink}
        >
          <ChevronLeft size={headerIconSize} color={C.ink} />
        </TactileRoundButton>

        {/* Sacred Chapter Pill with Morning Sadhana Streak */}
        <View
          style={[
            s.chapterPill,
            wrapHeader && s.chapterPillWrapped,
            isSmall && { paddingHorizontal: 8, paddingVertical: 5, gap: 4 },
          ]}
        >
          <View style={s.chapterDotGlow}>
            <View style={s.chapterDot} />
          </View>
          <TextR
            numberOfLines={2}
            ellipsizeMode="tail"
            style={[
              s.chapterText,
              isSmall && { fontSize: 10, lineHeight: 14 },
              isTablet && { fontSize: 13, lineHeight: 18 },
            ]}
          >
            {referenceLabel}
          </TextR>
          {currentStreak > 0 && (
            <View
              style={[
                s.streakBadge,
                isSmall && { paddingHorizontal: 5, paddingVertical: 1.5 },
              ]}
            >
              <Flame size={isSmall ? 9 : 11} color="#D97706" fill="#F59E0B" />
              <TextR
                numberOfLines={1}
                style={[
                  s.streakBadgeText,
                  isSmall && { fontSize: 9, lineHeight: 13 },
                ]}
              >
                {currentStreak}d
              </TextR>
            </View>
          )}
        </View>

        {/* Top Tactile Action Cluster */}
        <View style={[s.headerActions, isSmall && { gap: 4 }]}>
          <TactileRoundButton
            onPress={() => {
              if (!isBookmarked)
                void saveTeaching(verse).catch(() => undefined);
              progressStore.toggleBookmark(verse.id);
              track("content_saved", {
                ...analyticsContent,
                saved: !isBookmarked,
              });
            }}
            accessibilityLabel={translateText(
              isBookmarked
                ? translate("Remove verse bookmark")
                : translate("Bookmark verse"),
            )}
            size={headerBtnSize}
            style={s.noShrink}
          >
            <Bookmark
              size={isSmall ? 15 : 17}
              color={isBookmarked ? C.saffron : C.ink}
              fill={isBookmarked ? C.gold : "transparent"}
            />
          </TactileRoundButton>

          <TactileRoundButton
            onPress={shareVerse}
            accessibilityLabel={translate("Share verse")}
            size={headerBtnSize}
            style={s.noShrink}
          >
            <Share2 size={isSmall ? 14 : 16} color={C.ink} />
          </TactileRoundButton>

          {!fromWidget && entry !== "alarm" && !alarmPresentation.active && (
            <TourHelpButton screenId="gita" size={headerBtnSize} />
          )}
        </View>
      </View>

      {entry !== "alarm" && !alarmPresentation.active ? (
        <View style={s.savedTeachingsRow}>
          <Link href="/saved" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={translate("Saved teachings")}
              style={({ pressed }) => [pressed && s.pressed]}
            >
              <View style={s.savedTeachingsPill}>
                <Bookmark size={12.5} color={C.saffron} style={s.noShrink} />
                <TextR style={s.savedTeachingsText} numberOfLines={1}>
                  {translate("Saved teachings →")}
                </TextR>
              </View>
            </Pressable>
          </Link>
        </View>
      ) : null}

      {!sessionComplete ? (
        <Animated.View
          entering={FadeIn.duration(260)}
          style={s.listeningScreen}
        >
          {/* ─── 2. Sacred Sanctum Dais & Meditative Mascot ─────────────────── */}
          <TourTarget id="gita.mascot">
            <MascotStage
              onMascotPress={handleMascotTap}
              blessingMessage={blessingMessage}
              isCompact={isCompact}
              isSmall={isSmall}
              isTablet={isTablet}
              animated={focused && !reduceMotion}
              isPlaying={isPlaying}
            />
          </TourTarget>

          {!fromWidget && !narration ? (
            <View style={s.textOnlyNotice}>
              <Flower2 size={16} color={C.saffron} style={s.noShrink} />
              <View style={s.textOnlyCopy}>
                <TextR style={s.textOnlyTitle}>
                  {translate("Today’s reading")}
                </TextR>
                <TextR style={s.textOnlyText}>
                  {translate(
                    "A reviewed recording is not available for this verse yet.",
                  )}
                </TextR>
              </View>
            </View>
          ) : null}

          {/* ─── 3. Seamless Diya-Lit Sanctuary 3D Card ──────────────────────── */}
          <TourTarget
            id="gita.tabs"
            style={[s.shlokaCardWrapper, isCompact && { marginBottom: 10 }]}
          >
            <View
              style={[
                s.shlokaCard3D,
                isSmall && {
                  paddingVertical: 18,
                  paddingHorizontal: 14,
                  borderRadius: 24,
                },
                isTablet && {
                  paddingVertical: 28,
                  paddingHorizontal: 26,
                  borderRadius: 30,
                },
                !isSmall &&
                  !isTablet &&
                  isCompact && { paddingVertical: 18, paddingHorizontal: 16 },
              ]}
            >
              {/* Subtle Soft-Saffron Top Highlight Hairline */}
              <View pointerEvents="none" style={s.cardShimmerTop}>
                <Svg width="100%" height={2}>
                  <Defs>
                    <SvgLinearGradient
                      id="cardTopShimmer"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="0%"
                    >
                      <Stop offset="0%" stopColor="#F3A06A" stopOpacity="0" />
                      <Stop
                        offset="50%"
                        stopColor="#F3A06A"
                        stopOpacity="0.48"
                      />
                      <Stop offset="100%" stopColor="#F3A06A" stopOpacity="0" />
                    </SvgLinearGradient>
                  </Defs>
                  <Rect width="100%" height="2" fill="url(#cardTopShimmer)" />
                </Svg>
              </View>

              {/* Soft Dawn Peach-Apricot Glow Spread Across Entire Card */}
              <Animated.View
                pointerEvents="none"
                style={[s.cardDiyaBacklight, diyaAuraStyle]}
              >
                <Svg
                  width="100%"
                  height="100%"
                  viewBox="0 0 360 420"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <Defs>
                    <RadialGradient
                      id="diyaWashTopLeft"
                      cx="20%"
                      cy="16%"
                      rx="68%"
                      ry="54%"
                    >
                      <Stop offset="0%" stopColor="#FAD4BC" stopOpacity="0.34" />
                      <Stop offset="52%" stopColor="#FCE7DA" stopOpacity="0.18" />
                      <Stop offset="100%" stopColor="#FFF9F5" stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient
                      id="diyaWashRight"
                      cx="84%"
                      cy="48%"
                      rx="68%"
                      ry="56%"
                    >
                      <Stop offset="0%" stopColor="#F8D8C6" stopOpacity="0.28" />
                      <Stop offset="54%" stopColor="#FDECE2" stopOpacity="0.14" />
                      <Stop offset="100%" stopColor="#FFF9F5" stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient
                      id="diyaWashBottom"
                      cx="40%"
                      cy="86%"
                      rx="72%"
                      ry="50%"
                    >
                      <Stop offset="0%" stopColor="#F6C9B0" stopOpacity="0.24" />
                      <Stop offset="56%" stopColor="#FDEAE0" stopOpacity="0.12" />
                      <Stop offset="100%" stopColor="#FFF9F5" stopOpacity="0" />
                    </RadialGradient>
                  </Defs>
                  <Rect width="360" height="420" fill="url(#diyaWashTopLeft)" />
                  <Rect width="360" height="420" fill="url(#diyaWashRight)" />
                  <Rect width="360" height="420" fill="url(#diyaWashBottom)" />
                </Svg>
              </Animated.View>

              {/* ── 3A. Glowing Sanskrit Shloka (#1 + #3 Text Combo) ─────────── */}
              <Animated.View style={[s.sanskritList, shlokaBlockDimStyle]}>
                {alignedCues(
                  verse.sanskrit,
                  sanskrit,
                  verse.transliteration,
                ) ? (
                  sanskrit.map((segment, idx) => (
                    <SacredShlokaLine
                      key={String(segment.startMs) + segment.text}
                      segment={segment}
                      currentMs={currentMs}
                      isPlaying={isPlaying}
                      transliteration={
                        transliterationLines.filter(Boolean)[idx]
                      }
                      isSmall={isSmall}
                      isTablet={isTablet}
                      reduceMotion={!!reduceMotion}
                    />
                  ))
                ) : (
                  <View style={s.staticVerseBlock}>
                    <Animated.Text
                      style={[
                        s.staticSanskrit,
                        language !== "hi" && { fontFamily: "Georgia" },
                        language === "hi" && {
                          fontFamily: undefined,
                          includeFontPadding: true,
                          letterSpacing: 0,
                        },
                        isSmall && { fontSize: 16.5, lineHeight: 26 },
                        isTablet && { fontSize: 24, lineHeight: 36 },
                        shlokaComboTextStyle,
                      ]}
                    >
                      {verse.sanskrit}
                    </Animated.Text>
                    <TextR
                      serif
                      style={[
                        s.staticTransliteration,
                        isSmall && { fontSize: 12, lineHeight: 17 },
                        isTablet && { fontSize: 16, lineHeight: 23 },
                      ]}
                    >
                      {toSimpleEnglish(verse.transliteration)}
                    </TextR>
                  </View>
                )}
              </Animated.View>

              {/* ── Delicate Glowing Golden Divider ─────────────────────────── */}
              <View style={s.ornamentDividerRow}>
                <View style={s.ornamentRule} />
                <View style={s.ornamentDiamondWrap}>
                  <View style={s.ornamentDotSmall} />
                  <View style={s.ornamentDiamond} />
                  <View style={s.ornamentDotSmall} />
                </View>
                <View style={s.ornamentRule} />
              </View>

              {/* ── 3B. Meaning Section (#1 + #3 Text Combo) ─────────────────── */}
              <Animated.View
                style={[s.meaningSectionWrap, meaningBlockDimStyle]}
              >
                <TextR
                  style={[
                    s.meaningSectionKicker,
                    isMeaningFocused && s.meaningSectionKickerActive,
                  ]}
                >
                  {readerLabels.interpretation}
                </TextR>

                <View style={s.meaningList}>
                  {alignedCues(verse.meaning, hindi) ? (
                    hindi.map((segment) => (
                      <MeaningSentenceRow
                        key={String(segment.startMs) + segment.text}
                        segment={segment}
                        currentMs={currentMs}
                        isPlaying={isPlaying}
                        isSmall={isSmall}
                        isTablet={isTablet}
                        reduceMotion={!!reduceMotion}
                      />
                    ))
                  ) : (
                    <Animated.Text
                      style={[
                        s.staticMeaning,
                        language === "hi" && {
                          fontFamily: undefined,
                          includeFontPadding: true,
                          letterSpacing: 0,
                        },
                        isSmall && { fontSize: 14, lineHeight: 22 },
                        isTablet && { fontSize: 20, lineHeight: 30 },
                        meaningComboTextStyle,
                      ]}
                    >
                      {verse.meaning.trim() || translate("Meaning unavailable")}
                    </Animated.Text>
                  )}
                </View>
              </Animated.View>

              {/* ── 3C. Signature 3D Saffron Play Pill + #4 Soundwave Rings ── */}
              {narration ? (
                <View style={s.cardAudioFooter}>
                  <View style={s.playPillWrap}>
                    <SoundwaveRings
                      active={isPlaying}
                      motion={focused && !reduceMotion}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{
                        disabled:
                          playback.preparing ||
                          playback.state === "loading" ||
                          playback.state === "unavailable",
                      }}
                      disabled={
                        playback.preparing ||
                        playback.state === "loading" ||
                        playback.state === "unavailable"
                      }
                      onPress={
                        isPlaying
                          ? pauseNarration
                          : playback.state === "finished"
                            ? playFromStart
                            : resumeNarration
                      }
                      style={({ pressed }) => [
                        s.saffronPlayBtn,
                        (playback.preparing ||
                          playback.state === "loading" ||
                          playback.state === "unavailable") && { opacity: 0.6 },
                        pressed && s.saffronPlayBtnPressed,
                      ]}
                    >
                      {isPlaying ? (
                        <Pause
                          size={15}
                          color={C.white}
                          strokeWidth={2.5}
                          style={s.noShrink}
                        />
                      ) : playback.state === "finished" ? (
                        <RotateCcw
                          size={15}
                          color={C.white}
                          strokeWidth={2.5}
                          style={s.noShrink}
                        />
                      ) : (
                        <Play
                          size={15}
                          color={C.white}
                          fill={C.white}
                          strokeWidth={2.2}
                          style={s.noShrink}
                        />
                      )}
                      <TextR
                        textBreakStrategy="simple"
                        style={s.saffronPlayBtnText}
                      >
                        {translate(
                          isPlaying
                            ? "Pause"
                            : playback.state === "finished"
                              ? "Replay"
                              : playback.state === "paused"
                                ? "Resume"
                                : "Play",
                        )}
                      </TextR>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>
          </TourTarget>

          {!fromWidget && (
            <TourTarget id="gita.complete">
              <Animated.View style={completePopStyle}>
                <Pressable
                  onLayout={(e) => {
                    const nextW = Math.round(e.nativeEvent.layout.width);
                    if (nextW > 0 && nextW !== ctaTrackWidth)
                      setCtaTrackWidth(nextW);
                  }}
                  accessibilityHint={translate(
                    "Finish the narration or confirm offline reading.",
                  )}
                  accessibilityLabel={translate(
                    canCompleteNow
                      ? "Complete today’s contemplation"
                      : readingAvailable
                        ? "Confirm reading to complete"
                        : "Finish narration to complete",
                  )}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !canCompleteNow }}
                  disabled={!canCompleteNow}
                  onPress={completePractice}
                  style={({ pressed }) => [
                    s.completeProgressTrack,
                    canCompleteNow && s.completeProgressTrackReady,
                    isSmall && { minHeight: 48, borderRadius: 24 },
                    isTablet && { minHeight: 62, borderRadius: 31 },
                    pressed && canCompleteNow && s.completeButtonPressed,
                  ]}
                >
                  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                    <Animated.View
                      style={[s.completeProgressFill, flowingFillStyle]}
                    >
                      <Svg width="100%" height="100%">
                        <Defs>
                          <SvgLinearGradient
                            id="flowingFillGrad"
                            x1="0%"
                            y1="0%"
                            x2="100%"
                            y2="0%"
                          >
                            <Stop
                              offset="0%"
                              stopColor="#E56B27"
                              stopOpacity="1"
                            />
                            <Stop
                              offset="85%"
                              stopColor="#F07B32"
                              stopOpacity="1"
                            />
                            <Stop
                              offset="100%"
                              stopColor="#F89B4B"
                              stopOpacity="1"
                            />
                          </SvgLinearGradient>
                        </Defs>
                        <Rect
                          width="100%"
                          height="100%"
                          fill="url(#flowingFillGrad)"
                        />
                      </Svg>
                    </Animated.View>
                  </View>
                  <CheckCircle2
                    size={isSmall ? 18 : isTablet ? 23 : 20}
                    color={ctaUseLightIcon ? C.white : "#8A4A18"}
                    strokeWidth={2.4}
                    style={s.noShrink}
                  />
                  <TextR
                    textBreakStrategy="simple"
                    style={[
                      s.completeButtonText,
                      isSmall && {
                        flexShrink: 1,
                        fontSize: 13,
                        lineHeight: 20,
                      },
                      !ctaUseLightInk && s.completeButtonTextWaiting,
                      isTablet && { fontSize: 17, lineHeight: 23 },
                    ]}
                  >
                    {translate(
                      canCompleteNow
                        ? "Complete today’s contemplation"
                        : readingAvailable
                          ? "Confirm reading to complete"
                          : "Finish narration to complete",
                    )}
                  </TextR>
                </Pressable>
              </Animated.View>
            </TourTarget>
          )}
        </Animated.View>
      ) : (
        /* ─── 5. Completed Contemplation & Daily Morning Sankalpa Altar ───── */
        <Animated.View
          entering={FadeIn.duration(320)}
          style={s.completedScreen}
        >
          {/* Meditative Hero Mascot Stage */}
          <MascotStage
            onMascotPress={handleMascotTap}
            blessingMessage={blessingMessage}
            isCompact={isCompact}
            isSmall={isSmall}
            isTablet={isTablet}
            animated={focused && !reduceMotion}
          />

          {/* Upper Primary CTA */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={translate("Go to homepage")}
            onPress={() => {
              void returnToHomepage();
            }}
            style={({ pressed }) => [
              s.completeButton,
              isSmall && { minHeight: 48, borderRadius: 24 },
              isTablet && { minHeight: 62, borderRadius: 31 },
              pressed && s.completeButtonPressed,
            ]}
          >
            <Home
              size={isSmall ? 18 : isTablet ? 23 : 20}
              color={C.white}
              strokeWidth={2.4}
              style={s.noShrink}
            />
            <TextR
              style={[
                s.completeButtonText,
                isSmall && { fontSize: 13.5, lineHeight: 19 },
                isTablet && { fontSize: 17, lineHeight: 23 },
              ]}
            >
              {translate("Go to homepage")}
            </TextR>
          </Pressable>

          {/* Full Shloka Wisdom Parchment */}
          <View
            style={[
              s.completedVerseCard,
              isSmall && { padding: 14, borderRadius: 20 },
              isTablet && { padding: 26, borderRadius: 28 },
            ]}
          >
            <TextR
              serif
              style={[
                s.completedSanskrit,
                isSmall && { fontSize: 20, lineHeight: 29 },
                isTablet && { fontSize: 28, lineHeight: 42 },
              ]}
            >
              {verse.sanskrit}
            </TextR>

            <View
              style={[
                s.completedTranslitBox,
                isSmall && { paddingHorizontal: 6, paddingVertical: 2 },
              ]}
            >
              <TextR
                serif
                style={[
                  s.completedTranslation,
                  isSmall && { fontSize: 12.5, lineHeight: 18 },
                  isTablet && { fontSize: 16, lineHeight: 24 },
                ]}
              >
                “{toSimpleEnglish(verse.transliteration)}”
              </TextR>
            </View>

            <View
              style={[
                s.goldDivider,
                isSmall && { width: 40, marginVertical: 10 },
                isTablet && { width: 64, marginVertical: 16 },
              ]}
            />

            <TextR
              style={[
                s.completedMeaning,
                isSmall && { fontSize: 14.5, lineHeight: 22 },
                isTablet && { fontSize: 18, lineHeight: 28 },
              ]}
            >
              {verse.meaning.trim() || translate("Meaning unavailable")}
            </TextR>

            {/* Daily Morning Sankalpa / Sacred Action Ray */}
            <View
              style={[
                s.takeawayCard,
                isSmall && {
                  paddingHorizontal: 11,
                  paddingVertical: 10,
                  gap: 10,
                  marginTop: 12,
                },
                isTablet && {
                  paddingHorizontal: 18,
                  paddingVertical: 16,
                  gap: 14,
                  marginTop: 20,
                },
              ]}
            >
              <View
                style={[
                  s.takeawayIconWrap,
                  isSmall && { width: 28, height: 28 },
                  isTablet && { width: 36, height: 36 },
                ]}
              >
                <Sun size={isSmall ? 13 : isTablet ? 18 : 16} color="#D97706" />
              </View>
              <View style={s.takeawayContent}>
                <View style={s.takeawayKickerRow}>
                  <TextR
                    style={[
                      s.takeawayKicker,
                      isSmall && { fontSize: 9, lineHeight: 14 },
                      isTablet && { fontSize: 11, lineHeight: 16 },
                    ]}
                  >
                    {translate("TODAY’S SANKALPA · ACTION")}
                  </TextR>
                </View>
                <TextR
                  style={[
                    s.takeawayText,
                    isSmall && { fontSize: 12.5, lineHeight: 19 },
                    isTablet && { fontSize: 16, lineHeight: 24 },
                  ]}
                >
                  {verse.takeaway}
                </TextR>
              </View>
            </View>
          </View>

          {/* Word Meanings Tray */}
          <WordMeaningsTray
            words={verse.words}
            onSelectWord={(w) => {
              trackControl(analyticsContent.content_type, "word_meaning");
              setSelectedWord(w);
            }}
            selectedWord={selectedWord}
            isSmall={isSmall}
            isTablet={isTablet}
          />

          {narration && playback.reason ? (
            <TextR style={s.statusNoticeText}>
              {translateText(playback.reason)}
            </TextR>
          ) : null}

          {narration && readingAvailable ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: playback.preparing }}
              disabled={playback.preparing}
              onPress={() => {
                void controllerRef.current?.retry();
              }}
              style={s.recoveryButton}
            >
              <TextR style={s.recoveryButtonText}>
                {translate("Retry narration")}
              </TextR>
            </Pressable>
          ) : null}

          {/* Bottom Replay Action */}
          {narration ? (
            <Pressable
              disabled={
                playback.preparing ||
                playback.state === "loading" ||
                playback.state === "unavailable"
              }
              accessibilityState={{
                disabled:
                  playback.preparing ||
                  playback.state === "loading" ||
                  playback.state === "unavailable",
              }}
              accessibilityLabel={translate(isPlaying ? "Pause" : "Replay")}
              accessibilityRole="button"
              onPress={isPlaying ? pauseNarration : playFromStart}
              style={({ pressed }) => [
                s.relistenBtn,
                isSmall && {
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  minHeight: 42,
                },
                isTablet && {
                  paddingHorizontal: 26,
                  paddingVertical: 13,
                  minHeight: 52,
                },
                pressed && s.pressed,
              ]}
            >
              <RotateCcw
                size={isSmall ? 13 : isTablet ? 16 : 14.5}
                color={C.saffron}
                style={s.noShrink}
              />
              <TextR
                style={[
                  s.relistenText,
                  isSmall && { fontSize: 12.5, lineHeight: 18 },
                  isTablet && { fontSize: 15, lineHeight: 21 },
                ]}
              >
                {translate(isPlaying ? "Pause" : "Replay")}
              </TextR>
            </Pressable>
          ) : null}
        </Animated.View>
      )}
    </Screen>
  );
}

// ─── Stylesheet ───────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  noShrink: {
    flexShrink: 0,
  },
  noticeBanner: {
    marginVertical: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#FBE3DF",
  },
  noticeBannerText: {
    color: "#9C2F20",
    fontSize: 12.5,
    lineHeight: 19,
    fontWeight: "600",
    textAlign: "center",
  },
  readingConfirmBox: {
    gap: 8,
    marginVertical: 6,
  },
  readingHintText: {
    color: C.muted,
    fontSize: 12.5,
    lineHeight: 19,
    textAlign: "center",
  },
  readingConfirmButton: {
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  readingConfirmText: {
    textAlign: "center",
    lineHeight: 19,
    flexShrink: 1,
  },
  recoveryActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginVertical: 4,
  },
  recoveryButton: {
    minHeight: 48,
    maxWidth: "100%",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255, 248, 240, 0.95)",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.22)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(180, 125, 95, 0.25)",
    borderBottomWidth: 1.5,
    shadowColor: "#8C4010",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 1,
  },
  recoveryButtonText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "700",
    color: "#6D3212",
    textAlign: "center",
  },
  screenContent: {
    flexGrow: 1,
    paddingBottom: 24,
    maxWidth: 600,
    width: "100%",
    alignSelf: "center",
  },
  loading: {
    minHeight: 500,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  loadingText: {
    color: C.muted,
    fontSize: 15,
  },

  // ─── Morning Alarm Awakening Header ───────────────────────────────────────
  topAlarmRow: {
    alignItems: "center",
    marginBottom: 6,
    marginTop: 2,
  },
  topAlarmPill: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "100%",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(254, 240, 226, 0.95)",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.28)",
    shadowColor: "#8C4010",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  topAlarmText: {
    color: "#8A5D18",
    fontSize: 10.5,
    lineHeight: 16,
    fontWeight: "800",
    letterSpacing: 1.3,
    flexShrink: 1,
    textAlign: "center",
  },

  // ─── Header ────────────────────────────────────────────────────────────────
  savedTeachingsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: -2,
    marginBottom: 2,
  },
  savedTeachingsPill: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "100%",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255, 248, 240, 0.92)",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.22)",
  },
  savedTeachingsText: {
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: "700",
    color: C.saffron,
    flexShrink: 1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
    paddingHorizontal: 0,
    gap: 6,
  },
  headerRowWrapped: {
    flexWrap: "wrap",
    rowGap: 8,
  },
  chapterPill: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 4,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "rgba(255, 248, 240, 0.95)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(216, 144, 64, 0.35)",
    borderBottomWidth: 2,
    shadowColor: C.saffron,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  chapterPillWrapped: {
    minWidth: 130,
  },
  chapterDotGlow: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(229, 107, 39, 0.16)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  chapterDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: C.saffron,
  },
  chapterText: {
    flexShrink: 1,
    color: "#9A3C08",
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "800",
    letterSpacing: 0.4,
    textAlign: "center",
  },
  streakBadge: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 2.5,
    backgroundColor: "rgba(254, 236, 220, 0.92)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    marginLeft: 2,
  },
  streakBadgeText: {
    color: "#9A3C08",
    fontSize: 9.5,
    fontWeight: "800",
  },
  headerActions: {
    flexDirection: "row",
    gap: 6,
  },

  // ─── Tactile Button Base ───────────────────────────────────────────────────
  tactileBtnBase: {
    backgroundColor: "rgba(255, 250, 245, 0.96)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(180, 125, 95, 0.35)",
    borderBottomWidth: 2.5,
    shadowColor: "#7D4018",
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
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
    backgroundColor: "rgba(140, 64, 16, 0.08)",
  },

  // ─── Hero Mascot Dais ──────────────────────────────────────────────────────
  listeningScreen: {
    flex: 1,
    justifyContent: "space-between",
  },
  daisContainer: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginTop: 2,
    marginBottom: 6,
    height: 235,
  },
  daisAuraHalo: {
    position: "absolute",
    alignSelf: "center",
    width: "100%",
    height: 270,
  },
  ambientMote: {
    position: "absolute",
    borderRadius: 99,
    shadowColor: C.gold,
    shadowOpacity: 0.85,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  ambientMoteLeft: {
    left: "16%",
    top: "26%",
    width: 6,
    height: 6,
    backgroundColor: "rgba(244, 185, 66, 0.78)",
  },
  ambientMoteTopRight: {
    right: "18%",
    top: "22%",
    width: 7,
    height: 7,
    backgroundColor: "rgba(253, 186, 116, 0.86)",
  },
  ambientMoteBottomRight: {
    right: "22%",
    bottom: "20%",
    width: 5,
    height: 5,
    backgroundColor: "rgba(244, 185, 66, 0.72)",
  },
  mascotTouch: {
    zIndex: 10,
  },
  blessingBubble: {
    position: "absolute",
    bottom: -6,
    maxWidth: "94%",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "rgba(255, 253, 248, 0.98)",
    borderWidth: 1.2,
    borderColor: "rgba(244, 185, 66, 0.7)",
    shadowColor: C.gold,
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    zIndex: 20,
  },
  blessingText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "800",
    color: "#8C4A10",
    letterSpacing: 0.2,
    flexShrink: 1,
    textAlign: "center",
  },

  // ─── Mode Pill ─────────────────────────────────────────────────────────────
  modePillRow: {
    alignItems: "center",
    marginBottom: 8,
  },
  modePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 5.5,
    borderRadius: 999,
    backgroundColor: "rgba(254, 236, 220, 0.75)",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.2)",
  },
  modePillText: {
    color: "#A2521E",
    fontSize: 10.5,
    letterSpacing: 1.3,
    fontWeight: "800",
  },

  textOnlyNotice: {
    minHeight: 62,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(254, 240, 226, 0.8)",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.2)",
  },
  textOnlyCopy: { flex: 1, minWidth: 0 },
  textOnlyTitle: {
    color: C.ink,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "800",
  },
  textOnlyText: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },

  // ─── Seamless Dawn-Lit Sanctuary 3D Card ───────────────────────────────────
  shlokaCardWrapper: {
    marginHorizontal: 0,
    marginBottom: 14,
  },
  shlokaCard3D: {
    backgroundColor: "rgba(255, 250, 246, 0.86)",
    borderRadius: 28,
    paddingTop: 22,
    paddingBottom: 20,
    paddingHorizontal: 18,
    borderWidth: 1.2,
    borderColor: "rgba(226, 192, 172, 0.48)",
    borderTopColor: "rgba(255, 255, 255, 0.94)",
    borderBottomColor: "rgba(205, 152, 122, 0.32)",
    borderBottomWidth: 3,
    shadowColor: "#7D4018",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
    position: "relative",
    overflow: "hidden",
  },
  cardShimmerTop: {
    position: "absolute",
    top: 0,
    left: 36,
    right: 36,
    height: 2,
    zIndex: 2,
  },
  cardDiyaBacklight: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  playPillWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  soundwaveRing: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "rgba(229, 107, 39, 0.48)",
    backgroundColor: "rgba(253, 186, 116, 0.14)",
  },
  sectionSoft: {
    opacity: 0.68,
  },
  sectionDim: {
    opacity: 0.56,
  },
  meaningSectionWrap: {
    zIndex: 1,
    paddingHorizontal: 2,
  },
  ornamentDividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 14,
    paddingHorizontal: 24,
    zIndex: 1,
  },
  ornamentRule: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(216, 123, 68, 0.26)",
  },
  ornamentDiamondWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  ornamentDotSmall: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: "rgba(216, 123, 68, 0.52)",
  },
  ornamentDiamond: {
    width: 8,
    height: 8,
    backgroundColor: "#D87B44",
    transform: [{ rotate: "45deg" }],
    borderRadius: 1,
    shadowColor: C.saffron,
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  meaningSectionKicker: {
    fontSize: 11.5,
    lineHeight: 19,
    fontWeight: "800",
    letterSpacing: 0.6,
    color: "#A65E24",
    textAlign: "center",
    marginBottom: 6,
    includeFontPadding: true,
  },
  meaningSectionKickerActive: {
    color: "#8E3408",
  },
  cuePlateActive: {
    backgroundColor: "rgba(255, 240, 214, 0.45)",
    borderRadius: 12,
  },
  cardAudioFooter: {
    marginTop: 18,
    alignItems: "center",
    gap: 9,
    zIndex: 2,
  },
  saffronPlayBtn: {
    alignSelf: "center",
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 28,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: C.saffron,
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.6)",
    borderBottomColor: "#A6410B",
    borderBottomWidth: 3,
    shadowColor: C.saffron,
    shadowOpacity: 0.34,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  saffronPlayBtnPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.96 }],
  },
  saffronPlayBtnText: {
    fontSize: 13.5,
    lineHeight: 21,
    fontWeight: "800",
    color: C.white,
    includeFontPadding: true,
    paddingHorizontal: 2,
    textAlign: "center",
  },

  // ─── Sacred Chanting Stage ─────────────────────────────────────────────────
  sanskritList: {
    gap: 8,
    alignItems: "center",
    zIndex: 1,
  },
  sacredLineWrap: {
    width: "100%",
    paddingVertical: 5,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  sacredLineSanskrit: {
    fontSize: 18.5,
    lineHeight: 29,
    fontWeight: "600",
    color: "#6F4E3C",
    textAlign: "center",
    letterSpacing: 0.1,
  },
  sacredLineSanskritResting: {
    color: "#6F2205",
    fontWeight: "700",
    fontSize: 18.5,
    lineHeight: 29,
    textShadowColor: "rgba(244, 185, 66, 0.42)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  sacredLineSanskritComplete: {
    fontSize: 18.5,
    lineHeight: 29,
    color: "#5C2610",
    fontWeight: "700",
  },
  sacredLineSanskritActive: {
    fontSize: 18.5,
    lineHeight: 29,
    color: "#7C2002",
    fontWeight: "800",
    textShadowColor: "rgba(244, 185, 66, 0.65)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  sacredLinePhonetic: {
    fontSize: 12.5,
    color: "#8E7262",
    fontStyle: "italic",
    textAlign: "center",
    marginTop: 4,
    lineHeight: 19,
  },
  sacredLinePhoneticResting: {
    color: "#755442",
    fontSize: 12.5,
    fontStyle: "italic",
    lineHeight: 19,
  },
  sacredLinePhoneticComplete: {
    fontSize: 12.5,
    color: "#664838",
    lineHeight: 19,
  },
  sacredLinePhoneticActive: {
    fontSize: 12.5,
    color: "#6D3212",
    fontWeight: "600",
    lineHeight: 19,
  },
  staticVerseBlock: {
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 2,
  },
  staticSanskrit: {
    color: "#6F2205",
    fontSize: 18.5,
    lineHeight: 29,
    fontWeight: "700",
    textAlign: "center",
    textShadowColor: "rgba(244, 185, 66, 0.44)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  staticTransliteration: {
    color: "#755442",
    fontSize: 12.5,
    lineHeight: 19,
    fontStyle: "italic",
    textAlign: "center",
  },

  // ─── Bhavartha Meaning Stage ───────────────────────────────────────────────
  meaningList: {
    gap: 6,
    paddingHorizontal: 2,
  },
  meaningRow: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  meaningSentenceText: {
    fontSize: 15,
    lineHeight: 24,
    color: "#6E5445",
    fontWeight: "500",
    textAlign: "center",
  },
  meaningSentenceResting: {
    color: "#362318",
    fontWeight: "600",
    fontSize: 15,
    lineHeight: 24,
  },
  meaningSentenceComplete: {
    fontSize: 15,
    lineHeight: 24,
    color: "#3F2618",
    fontWeight: "600",
  },
  meaningSentenceActive: {
    fontSize: 15,
    lineHeight: 24,
    color: "#5A1E06",
    fontWeight: "800",
    textShadowColor: "rgba(244, 185, 66, 0.45)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  staticMeaning: {
    color: "#362318",
    fontSize: 15,
    lineHeight: 24,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 2,
  },
  staticMeaningActive: {
    color: "#5A1E06",
    textShadowColor: "rgba(244, 185, 66, 0.42)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },

  // ─── Padartha Tray ─────────────────────────────────────────────────────────
  padarthaContainer: {
    paddingVertical: 4,
    marginTop: 2,
    marginBottom: 4,
  },
  padarthaHeaderRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    rowGap: 4,
    columnGap: 8,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  padarthaBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexShrink: 1,
    minWidth: 0,
  },
  padarthaKicker: {
    fontSize: 10.5,
    lineHeight: 16,
    fontWeight: "800",
    color: "#9A3C08",
    letterSpacing: 1.1,
    flexShrink: 1,
  },
  padarthaSubtext: {
    fontSize: 10.5,
    lineHeight: 16,
    fontWeight: "600",
    color: C.muted,
    flexShrink: 1,
  },
  padarthaChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 2,
  },
  padarthaChip: {
    backgroundColor: "rgba(255, 248, 242, 0.95)",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(216, 144, 64, 0.3)",
    borderBottomWidth: 2,
    shadowColor: C.saffron,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
    alignItems: "center",
    minWidth: 64,
    maxWidth: "100%",
  },
  padarthaChipActive: {
    backgroundColor: "#FFEDE0",
    borderColor: C.saffron,
    borderBottomColor: "#C25010",
  },
  padarthaChipSanskrit: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "700",
    color: "#351000",
    textAlign: "center",
  },
  padarthaChipSanskritActive: {
    color: C.saffron,
    fontWeight: "800",
  },
  padarthaChipMeaning: {
    fontSize: 11.5,
    lineHeight: 17,
    color: C.muted,
    marginTop: 2,
    fontWeight: "600",
    textAlign: "center",
  },
  padarthaChipMeaningActive: {
    color: "#6D3010",
    fontWeight: "700",
  },
  padarthaDetailCard: {
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "rgba(254, 244, 234, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.2)",
    alignItems: "center",
    position: "relative",
    overflow: "hidden",
  },
  padarthaDetailGlow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: C.saffron,
  },
  padarthaDetailWord: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    color: "#351000",
    textAlign: "center",
  },
  padarthaDetailMeaning: {
    fontSize: 13,
    lineHeight: 19,
    color: "#8C4A10",
    fontWeight: "700",
    marginTop: 2,
    textAlign: "center",
  },
  padarthaDetailHint: {
    fontSize: 11,
    lineHeight: 17,
    color: "#8A6D5D",
    marginTop: 4,
    fontStyle: "italic",
    textAlign: "center",
  },

  // ─── Completed Screen Styles ───────────────────────────────────────────────
  completedScreen: {
    paddingTop: 2,
  },
  completedVerseCard: {
    backgroundColor: "rgba(255, 252, 248, 0.98)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(216, 144, 64, 0.4)",
    borderBottomWidth: 2.5,
    shadowColor: "#8C4010",
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
    alignItems: "center",
    marginBottom: 12,
  },
  completedSanskrit: {
    color: "#332016",
    fontSize: 22.5,
    lineHeight: 33.5,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 2,
  },
  completedTranslitBox: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  completedTranslation: {
    color: "#574236",
    fontSize: 13.5,
    lineHeight: 19.5,
    fontStyle: "italic",
    textAlign: "center",
  },
  goldDivider: {
    width: 48,
    height: 2.5,
    borderRadius: 1.5,
    backgroundColor: "rgba(244, 185, 66, 0.7)",
    marginVertical: 12,
  },
  completedMeaning: {
    color: C.ink,
    fontSize: 15.5,
    lineHeight: 23.5,
    textAlign: "center",
  },
  takeawayCard: {
    width: "100%",
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 16,
    backgroundColor: "rgba(255, 247, 237, 0.96)",
    borderWidth: 1.2,
    borderColor: "rgba(251, 146, 60, 0.35)",
    borderTopColor: "rgba(255, 255, 255, 0.95)",
    borderBottomColor: "rgba(234, 88, 12, 0.25)",
    borderBottomWidth: 2,
    shadowColor: "#EA580C",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    marginTop: 14,
  },
  takeawayIconWrap: {
    width: 32,
    height: 32,
    flexShrink: 0,
    borderRadius: 10,
    backgroundColor: "rgba(254, 240, 226, 0.95)",
    borderWidth: 1,
    borderColor: "rgba(249, 115, 22, 0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  takeawayContent: {
    flex: 1,
    minWidth: 0,
  },
  takeawayKickerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 3,
  },
  takeawayKicker: {
    fontSize: 9.5,
    lineHeight: 15,
    fontWeight: "800",
    color: "#C2410C",
    letterSpacing: 1.2,
    flexShrink: 1,
  },
  takeawayText: {
    color: "#431407",
    fontSize: 13.5,
    lineHeight: 21,
    fontWeight: "700",
  },

  bottomActionCluster: {
    marginTop: 8,
    marginBottom: 12,
    gap: 6,
    width: "100%",
  },

  statusNoticeText: {
    textAlign: "center",
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
    marginVertical: 4,
  },

  completeProgressTrack: {
    minHeight: 52,
    borderRadius: 26,
    marginTop: 2,
    marginBottom: 4,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    position: "relative",
    overflow: "hidden",
    backgroundColor: "rgba(246, 224, 202, 0.82)",
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.92)",
    borderBottomColor: "rgba(196, 126, 62, 0.3)",
    borderBottomWidth: 2.5,
    shadowColor: "#8C4010",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  completeProgressTrackReady: {
    backgroundColor: C.saffron,
    borderBottomColor: "#A6410B",
    shadowColor: C.saffron,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  completeProgressFill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
    backgroundColor: C.saffron,
  },
  completeButton: {
    minHeight: 52,
    borderRadius: 26,
    marginTop: 4,
    marginBottom: 4,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.saffron,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.9)",
    borderBottomColor: "#A8470C",
    borderBottomWidth: 3,
    shadowColor: C.saffron,
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  completeButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  completeButtonText: {
    textAlign: "center",
    color: C.white,
    fontSize: 13.5,
    lineHeight: 22,
    fontWeight: "800",
    paddingHorizontal: 3,
    includeFontPadding: true,
    zIndex: 2,
  },
  completeButtonTextWaiting: {
    color: "#6B3410",
  },

  relistenBtn: {
    minHeight: 46,
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    gap: 7,
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(254, 240, 226, 0.75)",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.22)",
    marginTop: 2,
    marginBottom: 4,
  },
  relistenText: {
    color: C.saffron,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "800",
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
});
