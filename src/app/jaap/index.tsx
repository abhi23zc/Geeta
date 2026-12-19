import { trackControl } from '@/analytics/events';
import { TextR } from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import { JaapSoundButton, useJaapAudio } from "@/features/jaap/audio";
import { Bead, MalaCounter, materialNames } from "@/features/jaap/mala";
import {
  activeSession,
  beadPosition,
  MALA_SIZE,
  selectedMantra,
  todayTarget,
} from "@/features/jaap/model";
import { useJaap } from "@/features/jaap/provider";
import { JaapPage } from "@/features/jaap/ui";
import { TourTarget, useScreenTour } from "@/features/screen-tour";
import { confirmAction } from "@/features/quiz/actions";
import { dayKey } from "@/features/progress/model";
import { useLanguage } from "@/i18n/provider";
import { useAlarmPresentation } from "@/navigation/alarm-presentation";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useKeepAwake } from "expo-keep-awake";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Check,
  ChevronDown,
  Flame,
  Flower2,
  Pause,
  Play,
  RotateCcw,
  Settings2,
} from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";

function Awake() {
  useKeepAwake("jaap-practice");
  return null;
}

export default function JaapCounterScreen() {
  const jaap = useJaap(),
    router = useRouter(),
    { t, formatNumber } = useLanguage();
  const { width, height } = useWindowDimensions(),
    alarm = useAlarmPresentation();
  const audio = useJaapAudio();
  const navigation = useNavigation();
  const session = activeSession(jaap.state),
    p = jaap.state.preferences;
  const mantra = session?.mantra ?? selectedMantra(jaap.state),
    night = p.focus;
  const [foreground, setForeground] = useState(
    AppState.currentState === "active",
  );
  const [message, setMessage] = useState("");
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const pauseRef = useRef(jaap.pause);
  const navigatingToPracticeRef = useRef(false);
  const startingPractice = useRef(false);

  useEffect(() => {
    pauseRef.current = jaap.pause;
  }, [jaap.pause]);
  const today = dayKey(new Date(), jaap.timezone),
    target = todayTarget(jaap.state, today);
  const todayCount = jaap.state.days[today]?.total ?? 0;

  useFocusEffect(
    useCallback(() => {
      navigatingToPracticeRef.current = false;
      return () => {
        if (!navigatingToPracticeRef.current) {
          audio.suspend();
          void pauseRef.current();
        }
      };
    }, [audio]),
  );

  useEffect(() => {
    if (jaap.ready && !p.setupComplete) router.replace("/jaap/mala");
  }, [jaap.ready, p.setupComplete, router]);
  useScreenTour("jaap-hub", {
    enabled: jaap.ready && p.setupComplete,
    night,
  });
  useEffect(() => {
    if (alarm.active) void pauseRef.current();
  }, [alarm.active]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setForeground(state === "active"),
    );
    return () => sub.remove();
  }, []);

  const threshold = () => {
    if (p.haptics !== "off")
      void Haptics.selectionAsync().catch(() => undefined);
  };

  const openPractice = () => {
    if (navigatingToPracticeRef.current || !navigation.isFocused() ||
        AppState.currentState !== "active" || alarm.active) return;
    navigatingToPracticeRef.current = true;
    router.push("/jaap/practice");
  };

  const startPractice = () => {
    if (startingPractice.current || navigatingToPracticeRef.current ||
        jaap.busy || jaap.error || alarm.active || !foreground) return;
    startingPractice.current = true;
    void jaap.begin().then((value) => {
      if (!value || !navigation.isFocused() || AppState.currentState !== "active") return;
      threshold();
      openPractice();
    }).finally(() => { startingPractice.current = false; });
  };

  const paused = !session || session.paused;
  const disabled = paused || !!jaap.error || alarm.active || !foreground;
  const ink = night ? "#FFF1DC" : C.ink,
    muted = night ? "#C5C8B8" : "#756657";
  const canOpenPractice =
    jaap.ready && p.setupComplete && !jaap.busy && !jaap.error && !alarm.active && foreground;
  const practiceCardLabel = t(paused
    ? session ? "Continue jaap" : "Begin practice"
    : "Open Jaap practice");
  const reachedTarget = target.count >= target.target;
  const strandSize = Math.min(
    380,
    Math.max(232, Math.min(width - 68, height * 0.46)),
  );

  return (
    <JaapPage
      title={t("My Jaap")}
      compact
      night={night}
      helpScreenId="jaap-hub"
      right={
        <TourTarget id="jaapHub.header" style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1, minWidth: 0 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Choose your mala")}
            onPress={() => router.push("/jaap/mala")}
            style={({ pressed }) => [
              u.material,
              night && u.materialNight,
              { transform: [{ scale: pressed ? 0.96 : 1 }] },
            ]}
          >
            <Bead material={p.material} size={24} />
            <TextR numberOfLines={1} style={[u.materialText, { color: ink }]}>
              {t(materialNames[p.material])}
            </TextR>
            <ChevronDown
              size={14}
              color={night ? "#D6BA83" : C.saffron}
              strokeWidth={2}
              style={{ flexShrink: 0 }}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Settings")}
            onPress={() => router.push("/jaap/preferences")}
            style={({ pressed }) => [
              u.settingsButton,
              night && u.settingsButtonNight,
              { transform: [{ scale: pressed ? 0.94 : 1 }] },
            ]}
          >
            <Settings2
              size={18}
              color={night ? "#D6BA83" : C.saffron}
              strokeWidth={2}
            />
          </Pressable>
        </TourTarget>
      }
    >
      <StatusBar style={night ? "light" : "dark"} />
      {p.keepAwake && !disabled && foreground && <Awake />}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={practiceCardLabel}
        accessibilityValue={{
          text: `${mantra.text}, ${formatNumber(beadPosition(session?.total ?? 0))} / ${formatNumber(MALA_SIZE)}`,
        }}
        accessibilityState={{ disabled: !canOpenPractice }}
        disabled={!canOpenPractice}
        onPress={paused ? startPractice : openPractice}
        style={({ pressed }) => [u.sanctuary, night && u.sanctuaryNight, pressed && u.sanctuaryPressed]}
      >
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={u.preview}
        >
          {p.background === "photo" &&
            p.photoUri &&
            failedPhoto !== p.photoUri && (
              <Image
                source={{ uri: p.photoUri }}
                contentFit="cover"
                style={StyleSheet.absoluteFill}
                onError={() => setFailedPhoto(p.photoUri ?? null)}
              />
            )}
          {p.background === "photo" && (
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: night
                    ? "rgba(20,39,28,.90)"
                    : "rgba(255,245,229,.94)",
                },
              ]}
            />
          )}
          {p.background === "lotus" && (
            <Flower2
              pointerEvents="none"
              size={250}
              color={night ? "#D9BE87" : "#C09D62"}
              opacity={0.08}
              style={u.backgroundMark}
            />
          )}
          {p.background === "diya" && (
            <Flame
              pointerEvents="none"
              size={250}
              color={night ? "#D9BE87" : "#C09D62"}
              opacity={0.08}
              style={u.backgroundMark}
            />
          )}

          {/* Top Mantra Section */}
          <TourTarget id="jaapHub.mantra">
            <View style={u.mantra}>
              <TextR style={[u.eyebrow, { color: night ? "#D7BC87" : C.saffron }]}>
                {t("YOUR MANTRA")}
              </TextR>
              <TextR serif style={[u.mantraText, { color: ink }]}>
                {mantra.text}
              </TextR>
              {!!mantra.transliteration && (
                <TextR style={[u.transliteration, { color: muted }]}>
                  {mantra.transliteration}
                </TextR>
              )}
            </View>
          </TourTarget>

          <TourTarget id="jaapHub.mala">
            <MalaCounter
              material={p.material}
              total={session?.total ?? 0}
              disabled
              size={strandSize}
              night={night}
            />
          </TourTarget>

          <View style={u.practiceState}>
            <View style={[u.stateBadge, paused && u.stateBadgePaused]}>
              {paused ? (
                <Pause size={12} color={night ? "#D6BA83" : C.primary} />
              ) : (
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: "#3E9E54",
                  }}
                />
              )}
              <TextR
                style={{
                  color: paused ? (night ? "#FADCA0" : C.saffron) : muted,
                  fontSize: 13,
                  lineHeight: 18,
                  fontWeight: paused ? "700" : "600",
                  flexShrink: 1,
                }}
              >
                {t(
                  paused
                    ? session
                      ? "Practice paused"
                      : "Your quiet moment"
                    : "In your own rhythm",
                )}
              </TextR>
              {paused && (
                <View style={[u.resumeHintPill, night && u.resumeHintPillNight]}>
                  <TextR
                    style={[u.resumeHintText, night && u.resumeHintTextNight]}
                  >
                    {practiceCardLabel}
                  </TextR>
                </View>
              )}
            </View>
          </View>
        </View>
      </Pressable>

      {/* 3D Tactile Controls Row */}
      <View style={u.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Reset")}
          disabled={!session?.total || jaap.busy || !!jaap.error}
          accessibilityState={{
            disabled: !session?.total || jaap.busy || !!jaap.error,
          }}
          onPress={() => {
            confirmAction(
              t("Reset this mala?"),
              t("Your current count will return to zero. Earned points stay yours."),
              t("Reset"),
              () => {
                trackControl('jaap_home', 'reset_count_confirmed');
                void jaap.reset().then((value) => {
                  if (value) setMessage(t("Count reset to zero."));
                });
              },
            );
          }}
          style={({ pressed }) => [
            u.undo,
            night && u.undoNight,
            {
              opacity: !session?.total || jaap.busy ? 0.4 : pressed ? 0.8 : 1,
              transform: [{ scale: pressed ? 0.95 : 1 }],
            },
          ]}
        >
          <RotateCcw color={ink} size={20} strokeWidth={2} />
          <TextR style={[u.undoText, { color: ink }]}>{t("Reset")}</TextR>
        </Pressable>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(
              !session
                ? "Begin practice"
                : paused
                  ? "Continue jaap"
                  : "Pause",
            )}
            disabled={jaap.busy || !!jaap.error || alarm.active}
            accessibilityState={{
              disabled: jaap.busy || !!jaap.error || alarm.active,
            }}
            onPress={() => {
              if (!paused) {
                audio.suspend();
                void jaap.pause();
              } else {
                startPractice();
              }
            }}
            style={({ pressed }) => [
              u.primary,
              night && u.primaryNight,
              {
                opacity: jaap.busy ? 0.65 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            {paused ? (
              <Play
                size={20}
                color={night ? "#15271F" : C.white}
                fill={night ? "#15271F" : C.white}
              />
            ) : (
              <Pause
                size={20}
                color={night ? "#15271F" : C.white}
                fill={night ? "#15271F" : C.white}
              />
            )}
            <TextR
              style={[u.primaryText, { color: night ? "#15271F" : C.white }]}
            >
              {t(
                !session
                  ? "Begin practice"
                  : paused
                    ? "Continue jaap"
                    : "Pause",
              )}
            </TextR>
          </Pressable>
        </View>
      </View>

      {!!message && (
        <Pressable
          onPress={() => {
            if (paused) {
              startPractice();
            }
          }}
          style={[u.feedbackBanner, night && u.feedbackBannerNight]}
        >
          <TextR
            accessibilityLiveRegion="polite"
            style={[u.feedback, { color: night ? "#FFE2B0" : "#8A4200" }]}
          >
            {message}
          </TextR>
        </Pressable>
      )}

      <TourTarget id="jaapHub.sound" style={{ alignSelf: "center" }}>
        <JaapSoundButton night={night} />
      </TourTarget>

      {/* 3D Tactile Daily Goal Card */}
      <TourTarget id="jaapHub.daily" style={[u.daily, night && u.dailyNight]}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <TextR style={{ color: ink, fontSize: 14 }}>
            <TextR style={{ color: ink, fontWeight: "700", fontSize: 20 }}>
              {formatNumber(todayCount)}
            </TextR>{" "}
            {t("jaap today")}
          </TextR>
          <TextR style={{ color: muted, fontSize: 13, fontWeight: "500" }}>
            {t("{count} malas today", {
              count: formatNumber(Math.floor(todayCount / 108)),
            })}
          </TextR>
        </View>

        {/* 3D Progress Bar Track */}
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={t("Daily mala target")}
          accessibilityValue={{
            now: Math.min(target.count, target.target),
            min: 0,
            max: target.target,
          }}
          style={[u.progressTrack, night && u.progressTrackNight]}
        >
          <View
            style={[
              u.progressFill,
              night && u.progressFillNight,
              { width: `${Math.min(1, target.count / target.target) * 100}%` },
            ]}
          />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {reachedTarget && (
            <View style={[u.checkBadge, { flexShrink: 0 }]}>
              <Check size={12} color={C.white} strokeWidth={2.5} />
            </View>
          )}
          <TextR
            style={{
              flex: 1,
              minWidth: 0,
              color: reachedTarget ? (night ? "#B4CA9E" : C.greenDark) : muted,
              fontSize: 12.5,
              lineHeight: 18,
              fontWeight: reachedTarget ? "600" : "400",
            }}
          >
            {t(
              reachedTarget
                ? "Your daily intention is complete"
                : "Daily intention: {count} jaap",
              { count: formatNumber(target.target) },
            )}
          </TextR>
        </View>
      </TourTarget>

    </JaapPage>
  );
}

const u = StyleSheet.create({
  material: {
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 999,
    flexShrink: 1,
    minWidth: 0,
    backgroundColor: "rgba(255, 248, 242, 0.95)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(215, 185, 170, 0.7)",
    borderBottomWidth: 2.5,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    shadowColor: "#8C4010",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  materialNight: {
    backgroundColor: "#24362A",
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderTopColor: "rgba(255, 255, 255, 0.25)",
    borderBottomColor: "#122018",
    borderBottomWidth: 2.5,
    shadowColor: "#000000",
  },
  materialText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    flexShrink: 1,
  },
  sanctuary: {
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: "rgba(255, 248, 242, 0.94)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(215, 185, 170, 0.7)",
    borderBottomWidth: 3,
    shadowColor: C.shadow3D,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
    paddingTop: 16,
    paddingBottom: 16,
  },
  preview: { gap: 2 },
  sanctuaryPressed: { opacity: 0.85 },
  sanctuaryNight: {
    backgroundColor: "#1E3429",
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderTopColor: "rgba(255, 255, 255, 0.2)",
    borderBottomColor: "#101D16",
    shadowColor: "#000000",
  },
  backgroundMark: {
    position: "absolute",
    alignSelf: "center",
    top: 90,
  },
  mantra: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 6,
    gap: 4,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  mantraText: {
    fontSize: 26,
    lineHeight: 36,
    textAlign: "center",
    fontWeight: "700",
  },
  transliteration: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
  },
  fullScreenPill: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(254, 236, 220, 0.85)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.9)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(140, 64, 16, 0.18)",
    borderBottomWidth: 2,
    marginBottom: 4,
    shadowColor: "#8C4010",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  fullScreenPillNight: {
    backgroundColor: "rgba(36, 56, 44, 0.9)",
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderTopColor: "rgba(255, 255, 255, 0.25)",
    borderBottomColor: "#101C15",
  },
  fullScreenText: {
    fontSize: 11.5,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  practiceState: {
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 4,
    paddingTop: 8,
  },
  stateBadge: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    maxWidth: "100%",
    gap: 7,
  },
  stateBadgePaused: {
    backgroundColor: "rgba(235, 106, 56, 0.08)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  resumeHintPill: {
    backgroundColor: "rgba(235, 106, 56, 0.15)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    maxWidth: "100%",
  },
  resumeHintPillNight: {
    backgroundColor: "rgba(229, 192, 123, 0.2)",
  },
  resumeHintText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "700",
    color: C.saffron,
  },
  resumeHintTextNight: {
    color: "#FFE2B0",
  },
  controls: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 4,
  },
  undo: {
    minWidth: 68,
    paddingHorizontal: 10,
    minHeight: 56,
    borderRadius: 22,
    flexShrink: 0,
    backgroundColor: "rgba(255, 248, 242, 0.95)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(215, 185, 170, 0.7)",
    borderBottomWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    shadowColor: "#8C4010",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  undoNight: {
    backgroundColor: "#20362B",
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderTopColor: "rgba(255, 255, 255, 0.25)",
    borderBottomColor: "#101C15",
    borderBottomWidth: 2,
    shadowColor: "#000000",
  },
  undoText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  primary: {
    flex: 1,
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: C.saffron,
    borderTopWidth: 1.5,
    borderTopColor: "rgba(255, 255, 255, 0.55)",
    borderBottomWidth: 3,
    borderBottomColor: "rgba(140, 64, 16, 0.35)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: C.saffron,
    shadowOpacity: 0.36,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  primaryNight: {
    backgroundColor: "#E5C07B",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(100, 70, 20, 0.4)",
    shadowColor: "#E5C07B",
  },
  primaryText: {
    fontSize: 16.5,
    lineHeight: 22,
    fontWeight: "700",
    letterSpacing: 0.2,
    flexShrink: 1,
    textAlign: "center",
  },
  feedback: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 20,
  },
  feedbackBanner: {
    marginTop: 6,
    marginHorizontal: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "rgba(235, 106, 56, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(235, 106, 56, 0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  feedbackBannerNight: {
    backgroundColor: "rgba(229, 192, 123, 0.12)",
    borderColor: "rgba(229, 192, 123, 0.32)",
  },
  daily: {
    backgroundColor: "rgba(255, 248, 242, 0.94)",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(215, 185, 170, 0.65)",
    borderBottomWidth: 2.5,
    padding: 16,
    gap: 10,
    shadowColor: "#8C4010",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    marginTop: 2,
  },
  dailyNight: {
    backgroundColor: "#1E3429",
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderTopColor: "rgba(255, 255, 255, 0.2)",
    borderBottomColor: "#101C15",
    shadowColor: "#000000",
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "#EDE2D2",
    overflow: "hidden",
  },
  progressTrackNight: {
    backgroundColor: "#2A4234",
  },
  progressFill: {
    height: 8,
    borderRadius: 999,
    backgroundColor: C.saffron,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.5)",
  },
  progressFillNight: {
    backgroundColor: "#DFC08A",
  },
  checkBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: C.green,
    alignItems: "center",
    justifyContent: "center",
  },
  finish: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  intention: {
    backgroundColor: "rgba(255, 248, 242, 0.94)",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(215, 185, 170, 0.6)",
    borderBottomWidth: 2.5,
    padding: 16,
    gap: 6,
    shadowColor: "#8C4010",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  intentionNight: {
    backgroundColor: "#1E3429",
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderTopColor: "rgba(255, 255, 255, 0.2)",
    borderBottomColor: "#101C15",
    shadowColor: "#000000",
  },
  intentionTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  intentionTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(229, 107, 39, 0.1)",
  },
  intentionTagText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.primary,
  },
  settingsButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    flexShrink: 0,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(215, 150, 100, 0.25)",
    borderBottomWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#8C4010",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  settingsButtonNight: {
    backgroundColor: "#24362A",
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderTopColor: "rgba(255, 255, 255, 0.25)",
    borderBottomColor: "#122018",
    shadowColor: "#000000",
  },
});
