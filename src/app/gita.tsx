import { analyticsAttemptId, track, trackControl } from '@/analytics/events';
import { serializedAudioMode } from '@/services/music/ownership';
import { useDecorativeMotion } from '@/hooks/use-motion-environment';
import { StorageRecoveryNotice } from "@/components/storage-recovery-notice";
import { useLanguage } from "@/i18n/provider";
import { useAudioPlayer } from "expo-audio";
import {
  Link,
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
} from "expo-router";
import { useAlarmPresentation } from "@/navigation/alarm-presentation";
import { offerStoreReview } from "@/features/reviews/coordinator";
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  Flame,
  Flower2,
  Home,
  RotateCcw,
  Share2,
  Sun,
  Sunrise,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { AruMascot } from "@/components/aru-mascot";
import { MovingChakra } from "@/components/moving-chakra";
import { Screen, TextR } from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import {
  GitaNarrationSegment,
  GitaWord,
  type GitaVerse,
  localDateKey,
} from "@/data/gita-verses";
import { useProgress } from "@/features/progress/provider";
import { progressTransaction } from "@/features/progress/transactions";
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
  playableNarration,
  narrationBoundary,
  type GitaCheckpoint,
} from "@/services/ritual-checkpoint";
import { useContent } from "@/state/content-store";
import { useGitaProgress } from "@/state/gita-store";
import { useRitual } from "@/state/ritual-store";
import { TourHelpButton, TourTarget, useScreenTour } from "@/features/screen-tour";

import {
  alignedCues,
  automaticGitaTab,
  validPracticeCues,
  createGitaPlayback,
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
}: {
  segment: GitaNarrationSegment;
  currentMs: number;
  isPlaying: boolean;
  transliteration?: string;
  isSmall?: boolean;
  isTablet?: boolean;
}) {
  const active =
    isPlaying && currentMs >= segment.startMs && currentMs < segment.endMs;
  const complete = currentMs >= segment.endMs;
  const focus = useSharedValue(0);

  useEffect(() => {
    focus.value = withTiming(active ? 1 : complete ? 0.75 : 0, {
      duration: active ? 280 : 200,
      easing: Easing.out(Easing.cubic),
    });
  }, [active, complete, focus]);

  const animStyle = useAnimatedStyle(() => ({
    // In resting/paused state, keep full 100% crisp visibility.
    // When chanting, active line is 1.0, inactive dims gently to 0.52 for lyrical focus.
    opacity: isPlaying
      ? withTiming(active ? 1 : complete ? 0.92 : 0.74, { duration: 240 })
      : withTiming(1, { duration: 200 }),
    transform: [
      {
        scale: withSpring(active ? 1.045 : 1, {
          damping: 16,
          stiffness: 220,
        }),
      },
    ],
  }));

  const sanskritDynamicStyle = isSmall
    ? { fontSize: 19, lineHeight: 28 }
    : isTablet
      ? { fontSize: 28, lineHeight: 42 }
      : undefined;

  const phoneticDynamicStyle = isSmall
    ? { fontSize: 12, lineHeight: 17 }
    : isTablet
      ? { fontSize: 16.5, lineHeight: 24 }
      : undefined;

  return (
    <Animated.View
      accessibilityState={{ selected: active }}
      style={[s.sacredLineWrap, animStyle]}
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
}: {
  segment: GitaNarrationSegment;
  currentMs: number;
  isPlaying: boolean;
  isSmall?: boolean;
  isTablet?: boolean;
}) {
  const active =
    isPlaying && currentMs >= segment.startMs && currentMs < segment.endMs;
  const complete = currentMs >= segment.endMs;
  const focus = useSharedValue(0);

  useEffect(() => {
    focus.value = withTiming(active ? 1 : complete ? 0.75 : 0, {
      duration: active ? 260 : 180,
      easing: Easing.out(Easing.cubic),
    });
  }, [active, complete, focus]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: isPlaying
      ? withTiming(active ? 1 : complete ? 0.92 : 0.74, { duration: 240 })
      : withTiming(1, { duration: 200 }),
    transform: [
      {
        scale: withSpring(active ? 1.035 : 1, {
          damping: 16,
          stiffness: 220,
        }),
      },
    ],
  }));

  const meaningDynamicStyle = isSmall
    ? { fontSize: 14.5, lineHeight: 22 }
    : isTablet
      ? { fontSize: 21, lineHeight: 31 }
      : undefined;

  return (
    <Animated.View style={[s.meaningRow, animStyle]}>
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

// ─── Hero Meditative Dais & Ambient Sunrise Aura ─────────────────────────────
function MascotStage({
  onMascotPress,
  blessingMessage,
  isCompact = false,
  isSmall = false,
  isTablet = false,
  animated = true,
}: {
  onMascotPress: () => void;
  blessingMessage: string | null;
  isCompact?: boolean;
  isSmall?: boolean;
  isTablet?: boolean;
  animated?: boolean;
}) {
  const { t: translate } = useLanguage();
  const motion = useDecorativeMotion() && animated;
  const { fontScale } = useWindowDimensions();
  const auraGlow = useSharedValue(0.55);

  useEffect(() => {
    if (!motion) {
      auraGlow.value = 0.55;
      return;
    }
    auraGlow.value = withRepeat(
      withSequence(
        withTiming(0.92, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.46, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    return () => cancelAnimation(auraGlow);
  }, [motion, auraGlow]);

  const auraAnimStyle = useAnimatedStyle(() => ({
    opacity: auraGlow.value,
    transform: [{ scale: 0.95 + auraGlow.value * 0.1 }],
  }));

  const mascotSize = isSmall ? 155 : isCompact ? 175 : isTablet ? 280 : 210;
  const daisHeight = isSmall ? 160 : isCompact || fontScale >= 1.25 ? 180 : isTablet ? 285 : 215;

  return (
    <View
      style={[
        s.daisContainer,
        {
          height: daisHeight,
          marginTop: 2,
          marginBottom: isSmall || isCompact ? 2 : 6,
        },
      ]}
    >
      {/* Soft Orangish Dawn Light Halo */}
      <Animated.View
        style={[s.daisAuraHalo, auraAnimStyle]}
        pointerEvents="none"
      >
        <Svg
          width="100%"
          height={daisHeight + 25}
          viewBox="0 0 360 230"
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
              <Stop offset="0%" stopColor="#FDBA74" stopOpacity="0.55" />
              <Stop offset="30%" stopColor="#FB923C" stopOpacity="0.28" />
              <Stop offset="65%" stopColor="#F97316" stopOpacity="0.09" />
              <Stop offset="100%" stopColor="#FFF9F5" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#softOrangeAura)" />
        </Svg>
      </Animated.View>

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
          <Flower2 size={isSmall ? 12 : 14} color="#D97706" style={s.noShrink} />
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
          <Flower2 size={isSmall ? 10 : 12} color="#9A3C08" style={s.noShrink} />
          <TextR style={[s.padarthaKicker, isSmall && { fontSize: 9.5, lineHeight: 15 }]}>
            {translate("PADARTHA · SACRED ROOTS")}
          </TextR>
        </View>
        <TextR style={[s.padarthaSubtext, isSmall && { fontSize: 10, lineHeight: 15 }]}>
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
            style={[s.padarthaDetailWord, isSmall && { fontSize: 14.5, lineHeight: 20 }]}
          >
            {selectedWord.sanskrit}
          </TextR>
          <TextR style={[s.padarthaDetailMeaning, isSmall && { fontSize: 12, lineHeight: 18 }]}>
            “{selectedWord.meaning}”
          </TextR>
          <TextR style={[s.padarthaDetailHint, isSmall && { fontSize: 10.5, lineHeight: 16 }]}>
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
    void readWidgetShloka(widgetKey).catch(() => null).then(practice => {
      if (active) setWidgetPractice(practice);
    });
    return () => { active = false; };
  }, [widgetKey]);
  if (!ready || !contentReady || (widgetKey !== undefined && widgetPractice === undefined)) {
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

function GitaContent({ today, widgetPractice }: { today: string; widgetPractice?: GitaVerse | null }) {
  const { t: translate, text: translateText } = useLanguage();
  const navigation = useNavigation("/");
  const alarmPresentation = useAlarmPresentation();
  const fromWidget = widgetPractice !== undefined;
  const { entry: requestedEntry } = useLocalSearchParams<{ entry?: "alarm" | "manual" }>();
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
  const occurrenceAt = alarmPresentation.sessionId === sessionId ? alarmPresentation.occurrenceAt : undefined;
  const alarmTime = occurrenceAt ? new Date(occurrenceAt).toTimeString().slice(0, 5) : legacyAlarmTime;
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
    if (fromWidget) return { ...(widgetPractice ?? content.practice), narration: undefined };
    return playableNarration(selected.narration)
      ? selected
      : { ...selected, narration: undefined };
  });
  const [fallback] = useState(() => content.fallback);
  useEffect(
    () =>
      verse.narration?.assetId
        ? pinContent(verse.narration.assetId)
        : undefined,
    [verse],
  );
  const [narration, setNarration] = useState(verse.narration);
  const insets = useSafeAreaInsets();
  const player = useAudioPlayer(verse.narration?.audioSource ?? null, {
    updateInterval: 80,
  });
  const progressStore = useGitaProgress();

  const [viewTab, setViewTab] = useState<"shloka" | "meaning" | "padartha">(
    fromWidget ? "meaning" : "shloka",
  );
  const [selectedWord, setSelectedWord] = useState<GitaWord | null>(null);
  const [blessingMessage, setBlessingMessage] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(
    !fromWidget && (restored?.complete ??
      (entry !== "alarm" && progressStore.completedDates.has(today))),
  );
  useScreenTour("gita", { enabled: !fromWidget && entry !== "alarm" && !sessionComplete });
  const [readingAvailable, setReadingAvailable] = useState(
    !narration || !!restored?.readingAvailable,
  );
  const [readingConfirmed, setReadingConfirmed] = useState(
    !!restored?.readingConfirmed,
  );
  const [checkpointError, setCheckpointError] = useState(() =>
    hasInvalidRitualCheckpoint("gita")
      ? "Saved practice could not be restored. This phase has restarted."
      : "",
  );
  const [breathingSkipped] = useState(() => entry === 'alarm' && getAlarmPresentationState().breathingSkipped === true);
  const [pointsPending, setPointsPending] = useState(
    () =>
      !!restored?.complete && entry === "alarm" && !breathingSkipped && !getRewardOccurrence()?.test,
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
  const latestThrough = useRef(
    restored?.playedThroughMs ?? 0,
  );
  const latestFinished = useRef(!!restored?.playbackFinished);
  const latestDuration = useRef(restored?.durationMs ?? 0);
  const legacyCompleted = !!restored?.complete && restored.playbackFinished === undefined;
  const persist = useCallback(async (override?: Partial<GitaCheckpoint>) => {
    if (checkpoint.current)
      await saveRitualCheckpoint({
        ...checkpoint.current,
        positionMs: latestPosition.current,
        playedThroughMs: latestThrough.current,
        playbackFinished: legacyCompleted && !latestFinished.current ? undefined : latestFinished.current,
        durationMs: latestDuration.current,
        ...override,
      });
  }, [legacyCompleted]);
  const autoStartAttempted = useRef(false);
  const manualTabSelection = useRef(fromWidget);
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
          playbackFinished: legacyCompleted && !latestFinished.current ? undefined : latestFinished.current,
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
    throughMs:
      restored?.playedThroughMs ?? 0,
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
      throughMs:
        restored?.playedThroughMs ?? 0,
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
      installed: setNarration,
      changed: (next) => {
        const justFinished = next.playbackFinished && !latestFinished.current;
        latestPosition.current = next.positionMs;
        latestThrough.current = next.throughMs;
        latestFinished.current = next.playbackFinished;
        latestDuration.current = next.durationMs;
        if (next.durationMs > 0 && !validPracticeCues(verse.narration, next.durationMs, verse))
          setTimingsRejected(true);
        if (next.readingAvailable) setReadingAvailable(true);
        setPlayback(next);
        if (justFinished && sessionId) void persist({ paused: true }).catch(() =>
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
    if (focused && !fromWidget) void setAlarmRitualScreenAwake(!sessionComplete);
  }, [focused, fromWidget, sessionComplete]);

  const cuesValid = validPracticeCues(narration, playback.durationMs, verse);
  const synchronized = cuesValid && !timingsRejected;
  const segments = synchronized ? narration?.segments ?? EMPTY_SEGMENTS : EMPTY_SEGMENTS;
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
  const isBookmarked = progressStore.bookmarks.has(verse.id);
  const currentStreak = dailyProgress?.current ?? 0;
  const analyticsContent = useMemo(() => ({
    content_type: fromWidget ? 'daily_shloka' as const : 'gita' as const,
    content_id: verse.id,
    entry_point: fromWidget ? 'widget' as const : entry === 'alarm' ? 'alarm' as const : 'manual' as const,
  }), [entry, fromWidget, verse.id]);
  const audioAttempt = useRef<{ id: string; started: boolean; ended: boolean } | undefined>(undefined);
  useEffect(() => {
    if (!focused) return;
    track('shloka_viewed', analyticsContent);
    if (analyticsContent.entry_point === 'widget') track('feature_opened', { feature: 'daily_shloka', entry_point: 'widget' });
  }, [analyticsContent, focused]);
  useEffect(() => {
    if (!focused) return;
    const state = playback.state;
    if (state === 'playing') {
      const previous = audioAttempt.current;
      if (!previous || previous.ended) audioAttempt.current = { id: analyticsAttemptId(), started: false, ended: false };
      const attempt = audioAttempt.current!;
      track(attempt.started ? 'shloka_audio_resumed' : 'shloka_audio_started', { ...analyticsContent, attempt_id: attempt.id });
      attempt.started = true;
    } else if (state === 'finished' || state === 'unavailable') {
      const previous = audioAttempt.current;
      if (previous?.ended || (state === 'finished' && !previous?.started)) return;
      const attempt = previous ?? { id: analyticsAttemptId(), started: false, ended: false };
      attempt.ended = true;
      audioAttempt.current = attempt;
      track(state === 'finished' ? 'shloka_audio_completed' : 'shloka_audio_failed', { ...analyticsContent, attempt_id: attempt.id });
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
      track('shloka_audio_paused', { ...analyticsContent, attempt_id: audioAttempt.current.id });
    }
    pause();
  }, [analyticsContent, pause]);
  const startNarration = useCallback(() => {
    audioAttempt.current = { id: analyticsAttemptId(), started: false, ended: false };
    track('shloka_audio_requested', { ...analyticsContent, attempt_id: audioAttempt.current.id });
    void controllerRef.current?.play(true);
  }, [analyticsContent]);
  const resumeNarration = useCallback(() => {
    if (!audioAttempt.current || audioAttempt.current.ended) {
      audioAttempt.current = { id: analyticsAttemptId(), started: false, ended: false };
      track('shloka_audio_requested', { ...analyticsContent, attempt_id: audioAttempt.current.id });
    }
    void controllerRef.current?.play();
  }, [analyticsContent]);
  const playFromStart = useCallback(() => {
    autoStartAttempted.current = true;
    startNarration();
  }, [startNarration]);

  const selectTab = useCallback((tab: "shloka" | "meaning" | "padartha") => {
    manualTabSelection.current = true;
    setViewTab(tab);
    track('shloka_tab_changed', { ...analyticsContent, tab });
  }, [analyticsContent]);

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
      if (entry === "alarm" && !breathingSkipped && occurrence?.id && !occurrence.test) {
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
      track('shloka_practice_completed', analyticsContent);
    } catch {
      track('shloka_practice_failed', analyticsContent);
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
          offerStoreReview({ trigger: 'alarm_routine', from: '/gita', destination: '/' });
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

  useEffect(() => {
    const targetTab = automaticGitaTab(
      manualTabSelection.current, playback.state === "finished", isPlaying,
      synchronized, currentMs, segments.find(segment => segment.kind === "meaning")?.startMs,
    );
    if (targetTab) setViewTab(prev => prev === targetTab ? prev : targetTab);
  }, [currentMs, isPlaying, playback.state, synchronized, segments]);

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
    track('content_share_requested', analyticsContent);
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
    }).catch(() => track('content_share_failed', analyticsContent));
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
            <TextR style={[s.topAlarmText, isSmall && { fontSize: 10, lineHeight: 15 }]}>
              {translate("MORNING ALARM RITUAL ·")} {formatAlarmTime(alarmTime)}
            </TextR>
          </View>
        </View>
      ) : null}

      {/* ─── 1. Sacred Header with Diya Streak Altar ────────────────────────── */}
      {fallback && !fromWidget ? (
        <View style={s.offlineBanner}>
          <TextR style={s.offlineBannerText}>
            {translate("Offline practice — today’s download is unavailable.")}
          </TextR>
        </View>
      ) : null}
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
                style={[s.streakBadgeText, isSmall && { fontSize: 9, lineHeight: 13 }]}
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
              track('content_saved', { ...analyticsContent, saved: !isBookmarked });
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
              style={({ pressed }) => [
                s.savedTeachingsPill,
                pressed && s.pressed,
              ]}
            >
              <Bookmark size={12.5} color={C.saffron} style={s.noShrink} />
              <TextR style={s.savedTeachingsText}>
                {translate("Saved teachings →")}
              </TextR>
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
          {narration ? (
            <>
              <View style={s.recoveryActions}>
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
                  style={s.recoveryButton}
                >
                  <TextR style={s.recoveryButtonText}>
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
                {readingAvailable ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={playback.preparing}
                    accessibilityState={{ disabled: playback.preparing }}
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
              </View>
            </>
          ) : null}
          {!fromWidget && readingAvailable ? (
            <View style={s.readingConfirmBox}>
              <TextR style={s.readingHintText}>
                {translateText(
                  playback.reason ||
                    (narration
                      ? "Audio is unavailable. You can retry or complete after reading."
                      : "A reviewed recording is not available for this verse yet."),
                )}
              </TextR>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={translate(
                  "I have read and reflected on this teaching.",
                )}
                accessibilityState={{ checked: readingConfirmed }}
                onPress={() => setReadingConfirmed((value) => !value)}
                style={[
                  s.recoveryButton,
                  s.readingConfirmButton,
                  readingConfirmed && { borderColor: C.greenDark },
                ]}
              >
                <TextR style={[s.recoveryButtonText, s.readingConfirmText]}>
                  {readingConfirmed ? "✓ " : "☐ "}
                  {translate("I have read and reflected on this teaching.")}
                </TextR>
              </Pressable>
            </View>
          ) : null}

          {/* ─── 3. Unified Sacred Shloka Sanctum ───────────────────────────── */}
          <TourTarget
            id="gita.tabs"
            style={[s.shlokaCardWrapper, isCompact && { marginBottom: 10 }]}
          >
            <View
              style={[
                s.shlokaCard3D,
                isSmall && {
                  paddingVertical: 14,
                  paddingHorizontal: 12,
                  borderRadius: 20,
                },
                isTablet && {
                  paddingVertical: 28,
                  paddingHorizontal: 22,
                  borderRadius: 28,
                },
                !isSmall &&
                  !isTablet &&
                  isCompact && { paddingVertical: 16, paddingHorizontal: 14 },
              ]}
            >
              {/* Tab Switcher */}
              <View style={[s.cardTabRow, isCompact && { marginBottom: 8 }]}>
                <Pressable
                  accessibilityLabel={translateText(readerLabels.primary)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: viewTab === "shloka" }}
                  onPress={() => selectTab("shloka")}
                  style={[
                    s.cardTab,
                    isSmall && { paddingHorizontal: 10, paddingVertical: 6 },
                    isTablet && { paddingHorizontal: 22, paddingVertical: 8 },
                    viewTab === "shloka" && s.cardTabActive,
                  ]}
                >
                  <TextR
                    style={[
                      s.cardTabText,
                      isSmall && { fontSize: 12, lineHeight: 17 },
                      isTablet && { fontSize: 16, lineHeight: 22 },
                      viewTab === "shloka" && s.cardTabTextActive,
                    ]}
                  >
                    {readerLabels.primary}
                  </TextR>
                </Pressable>

                <Pressable
                  accessibilityLabel={translateText(
                    readerLabels.interpretation,
                  )}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: viewTab === "meaning" }}
                  onPress={() => selectTab("meaning")}
                  style={[
                    s.cardTab,
                    isSmall && { paddingHorizontal: 10, paddingVertical: 6 },
                    isTablet && { paddingHorizontal: 22, paddingVertical: 8 },
                    viewTab === "meaning" && s.cardTabActive,
                  ]}
                >
                  <TextR
                    style={[
                      s.cardTabText,
                      isSmall && { fontSize: 12, lineHeight: 17 },
                      isTablet && { fontSize: 16, lineHeight: 22 },
                      viewTab === "meaning" && s.cardTabTextActive,
                    ]}
                  >
                    {readerLabels.interpretation}
                  </TextR>
                </Pressable>

                <Pressable
                  accessibilityLabel={translateText(readerLabels.glossary)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: viewTab === "padartha" }}
                  onPress={() => selectTab("padartha")}
                  style={[
                    s.cardTab,
                    isSmall && { paddingHorizontal: 10, paddingVertical: 6 },
                    isTablet && { paddingHorizontal: 22, paddingVertical: 8 },
                    viewTab === "padartha" && s.cardTabActive,
                  ]}
                >
                  <TextR
                    style={[
                      s.cardTabText,
                      isSmall && { fontSize: 12, lineHeight: 17 },
                      isTablet && { fontSize: 16, lineHeight: 22 },
                      viewTab === "padartha" && s.cardTabTextActive,
                    ]}
                  >
                    {readerLabels.glossary}
                  </TextR>
                </Pressable>
              </View>

              {/* Central Dynamic Verse Stage */}
              <View
                style={[
                  s.wordStage,
                  isSmall && { minHeight: 110 },
                  isCompact && { minHeight: 125, paddingVertical: 4 },
                ]}
              >
                {viewTab === "shloka" && (
                  <Animated.View
                    entering={FadeIn.duration(240)}
                    style={s.sanskritList}
                  >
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
                        />
                      ))
                    ) : (
                      <View style={s.staticVerseBlock}>
                        <TextR
                          serif
                          style={[
                            s.staticSanskrit,
                            isSmall && { fontSize: 19, lineHeight: 28 },
                            isTablet && { fontSize: 28, lineHeight: 42 },
                          ]}
                        >
                          {verse.sanskrit}
                        </TextR>
                        <TextR
                          serif
                          style={[
                            s.staticTransliteration,
                            isSmall && { fontSize: 12, lineHeight: 17 },
                            isTablet && { fontSize: 16.5, lineHeight: 24 },
                          ]}
                        >
                          {toSimpleEnglish(verse.transliteration)}
                        </TextR>
                      </View>
                    )}
                  </Animated.View>
                )}

                {viewTab === "meaning" && (
                  <Animated.View
                    entering={FadeIn.duration(240)}
                    style={s.meaningList}
                  >
                    {alignedCues(verse.meaning, hindi) ? (
                      hindi.map((segment) => (
                        <MeaningSentenceRow
                          key={String(segment.startMs) + segment.text}
                          segment={segment}
                          currentMs={currentMs}
                          isPlaying={isPlaying}
                          isSmall={isSmall}
                          isTablet={isTablet}
                        />
                      ))
                    ) : (
                      <TextR
                        style={[
                          s.staticMeaning,
                          isSmall && { fontSize: 14.5, lineHeight: 22 },
                          isTablet && { fontSize: 21, lineHeight: 31 },
                        ]}
                      >
                        {verse.meaning.trim() || translate("Meaning unavailable")}
                      </TextR>
                    )}
                  </Animated.View>
                )}

                {viewTab === "padartha" && (
                  <Animated.View entering={FadeIn.duration(240)}>
                    <WordMeaningsTray
                      words={verse.words}
                      onSelectWord={(w) => { trackControl(analyticsContent.content_type, 'word_meaning'); setSelectedWord(w); }}
                      selectedWord={selectedWord}
                      isSmall={isSmall}
                      isTablet={isTablet}
                    />
                  </Animated.View>
                )}
              </View>
            </View>
          </TourTarget>

          {!fromWidget && <TourTarget id="gita.complete">
            <Pressable
              accessibilityHint={translate(
                "Finish the narration or confirm offline reading.",
              )}
            accessibilityLabel={translate(
              canCompleteGita(
                playback.playbackFinished,
                readingAvailable && readingConfirmed,
              )
                ? "Complete today’s contemplation"
                : readingAvailable
                  ? "Confirm reading to complete"
                  : "Finish narration to complete",
            )}
            accessibilityRole="button"
            accessibilityState={{
              disabled: !canCompleteGita(
                playback.playbackFinished,
                readingAvailable && readingConfirmed,
              ),
            }}
            disabled={
              !canCompleteGita(
                playback.playbackFinished,
                readingAvailable && readingConfirmed,
              )
            }
            onPress={completePractice}
            style={({ pressed }) => [
              s.completeButton,
              !canCompleteGita(
                playback.playbackFinished,
                readingAvailable && readingConfirmed,
              ) && { opacity: 0.5 },
              isSmall && { minHeight: 48, borderRadius: 24 },
              isTablet && { minHeight: 62, borderRadius: 31 },
              pressed && s.completeButtonPressed,
            ]}
          >
            <CheckCircle2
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
              {translate(
                canCompleteGita(
                  playback.playbackFinished,
                  readingAvailable && readingConfirmed,
                )
                  ? "Complete today’s contemplation"
                  : readingAvailable
                    ? "Confirm reading to complete"
                    : "Finish narration to complete",
              )}
            </TextR>
            </Pressable>
          </TourTarget>}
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
            onSelectWord={(w) => { trackControl(analyticsContent.content_type, 'word_meaning'); setSelectedWord(w); }}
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
  offlineBanner: {
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "rgba(254, 240, 226, 0.9)",
  },
  offlineBannerText: {
    color: "#8A5D18",
    fontSize: 12,
    lineHeight: 18,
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
    marginBottom: 4,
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
    height: 255,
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
  textOnlyTitle: { color: C.ink, fontSize: 14, lineHeight: 20, fontWeight: "800" },
  textOnlyText: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },

  // ─── Unified Sacred Shloka Card ────────────────────────────────────────────
  shlokaCardWrapper: {
    marginHorizontal: 0,
    marginBottom: 10,
  },
  shlokaCard3D: {
    backgroundColor: "rgba(255, 252, 248, 0.98)",
    borderRadius: 24,
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(216, 144, 64, 0.4)",
    borderBottomWidth: 2.5,
    shadowColor: "#8C4010",
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
    position: "relative",
    overflow: "hidden",
  },

  // ─── Card Tab Switcher ─────────────────────────────────────────────────────
  cardTabRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignSelf: "center",
    maxWidth: "100%",
    gap: 4,
    backgroundColor: "rgba(254, 236, 220, 0.75)",
    borderRadius: 22,
    padding: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.9)",
  },
  cardTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    flexShrink: 1,
    maxWidth: "100%",
  },
  cardTabActive: {
    backgroundColor: C.saffron,
    shadowColor: C.saffron,
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  cardTabText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    color: "#7D5845",
    textAlign: "center",
  },
  cardTabTextActive: {
    color: C.white,
    fontWeight: "800",
  },

  // ─── Sacred Chanting Stage ─────────────────────────────────────────────────
  wordStage: {
    minHeight: 140,
    justifyContent: "center",
    paddingVertical: 6,
  },
  sanskritList: {
    gap: 12,
    paddingVertical: 4,
    paddingBottom: 8,
    alignItems: "center",
  },
  sacredLineWrap: {
    paddingVertical: 2,
    paddingHorizontal: 4,
    alignItems: "center",
  },
  sacredLineSanskrit: {
    fontSize: 23.5,
    lineHeight: 34,
    fontWeight: "600",
    color: "#7E6759",
    textAlign: "center",
    letterSpacing: 0.2,
  },
  sacredLineSanskritResting: {
    color: "#2E180D",
    fontWeight: "700",
    fontSize: 23.5,
    lineHeight: 34,
  },
  sacredLineSanskritComplete: {
    fontSize: 23,
    lineHeight: 33.5,
    color: "#3F2618",
    fontWeight: "700",
  },
  sacredLineSanskritActive: {
    fontSize: 25,
    lineHeight: 36,
    color: "#842A04",
    fontWeight: "800",
    textShadowColor: "rgba(235, 110, 30, 0.2)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  sacredLinePhonetic: {
    fontSize: 14.5,
    color: "#9E877A",
    fontStyle: "italic",
    textAlign: "center",
    marginTop: 4,
    lineHeight: 20.5,
  },
  sacredLinePhoneticResting: {
    color: "#5C4335",
    fontSize: 14.5,
    fontStyle: "italic",
    lineHeight: 20.5,
  },
  sacredLinePhoneticComplete: {
    fontSize: 14.5,
    color: "#52372A",
    lineHeight: 20.5,
  },
  sacredLinePhoneticActive: {
    fontSize: 15,
    color: "#6D3212",
    fontWeight: "600",
    lineHeight: 21,
  },
  staticVerseBlock: {
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
  },
  staticSanskrit: {
    color: "#2E180D",
    fontSize: 23.5,
    lineHeight: 34,
    fontWeight: "700",
    textAlign: "center",
  },
  staticTransliteration: {
    color: "#5C4335",
    fontSize: 14.5,
    lineHeight: 20.5,
    fontStyle: "italic",
    textAlign: "center",
  },

  // ─── Bhavartha Meaning Stage ───────────────────────────────────────────────
  meaningList: {
    gap: 12,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  meaningRow: {
    paddingVertical: 3,
    paddingHorizontal: 4,
  },
  meaningSentenceText: {
    fontSize: 17,
    lineHeight: 26,
    color: "#7E6759",
    fontWeight: "500",
    textAlign: "center",
  },
  meaningSentenceResting: {
    color: "#2E180D",
    fontWeight: "600",
    fontSize: 17,
    lineHeight: 26,
  },
  meaningSentenceComplete: {
    fontSize: 17,
    lineHeight: 26,
    color: "#3F2618",
    fontWeight: "600",
  },
  meaningSentenceActive: {
    fontSize: 18,
    lineHeight: 27.5,
    color: "#842A04",
    fontWeight: "800",
  },
  staticMeaning: {
    color: C.ink,
    fontSize: 17,
    lineHeight: 26,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 4,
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
    flexShrink: 1,
    textAlign: "center",
    color: C.white,
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: "800",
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
