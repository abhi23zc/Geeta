import { track, trackControl } from '@/analytics/events';
import { StorageRecoveryNotice } from "@/components/storage-recovery-notice";
import { TodayHomeCard } from "@/components/today-home-card";
import { JaapHomeCard } from "@/features/jaap/home-card";
import { HoroscopeHomeCard } from "@/features/horoscope/home-card";
import { HomeWidgetsCard } from "@/features/home-widgets/home-card";
import { useOnboarding } from "@/features/onboarding/provider";
import { useGrowthFocusTarget } from "@/features/progress/tree/focus-target";
import type { AppLanguage } from "@/i18n/model";
import { useLanguage } from "@/i18n/provider";
import { translate, type TranslationKey } from "@/i18n/translations";
import { Link, useFocusEffect, useRouter, type Href } from "expo-router";
import {
  BookOpen,
  Bookmark,
  CalendarCheck,
  ChevronRight,
  Leaf,
  Music,
  Settings,
  SlidersHorizontal,
  Sun,
  Trophy,
} from "lucide-react-native";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  AppState,
  Linking,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";

import { Header, Screen, TextR } from "@/components/ritual-ui";
import { TactileTile } from "@/components/tactile-tile";
import { C } from "@/constants/ritual-theme";
import { DailyGoalCard } from "@/features/progress/daily-goal-card";
import { useProgress } from "@/features/progress/provider";
import { GrowthCard } from "@/features/progress/tree/growth-card";
import {
  TourHelpButton,
  TourTarget,
  useScreenTour,
} from "@/features/screen-tour";
import {
  cancelScheduledAlarm,
  getAlarmHomeSnapshot,
  openExactAlarmSettings,
  openFullScreenIntentSettings,
  openNotificationChannelSettings,
  setManagedAlarmEnabled,
  supportsMultipleAlarms,
  scheduleRecurringAlarm,
  type AlarmHomeSnapshot,
} from "@/services/alarm";
import { notificationScheduleChanged } from "@/services/engagement-notifications";
import { saveTeaching } from "@/services/content-cache";
import { useAlarmMusic } from "@/services/use-alarm-music";
import { useContent } from "@/state/content-store";
import { useGitaProgress } from "@/state/gita-store";
import { useRitual } from "@/state/ritual-store";
import { toneLabel } from "../../shared/content";

type AlarmHomeStatus =
  | "loading"
  | "off"
  | "updating"
  | "scheduled"
  | "action-required"
  | "unavailable";

type AlarmIssue =
  | "exact-alarm"
  | "channel"
  | "notifications"
  | "full-screen"
  | null;

function formatAlarm(value: string) {
  const [rawHour = "6", minute = "30"] = value.split(":");
  const hour = Number(rawHour);
  return {
    time: `${hour % 12 || 12}:${minute}`,
    meridiem: hour >= 12 ? "PM" : "AM",
  };
}

function getAlarmStatus(
  snapshot: AlarmHomeSnapshot | null,
  isUpdating: boolean,
): AlarmHomeStatus {
  if (isUpdating) return "updating";
  if (!snapshot) return "loading";
  if (!snapshot.available) return "unavailable";
  if (!snapshot.config?.enabled) return "off";

  const { capabilities } = snapshot;
  if (
    !snapshot.scheduled ||
    !capabilities.notifications ||
    !capabilities.exactAlarm ||
    !capabilities.notificationChannelEnabled
  ) {
    return "action-required";
  }
  return "scheduled";
}

function getAlarmIssue(snapshot: AlarmHomeSnapshot | null): AlarmIssue {
  if (!snapshot) return null;
  const { capabilities } = snapshot;
  if (!capabilities.exactAlarm) return "exact-alarm";
  if (!capabilities.notifications) return "notifications";
  if (!capabilities.notificationChannelEnabled) return "channel";
  if (!capabilities.fullScreenIntent) return "full-screen";
  return null;
}

function issueCopy(issue: AlarmIssue, language: AppLanguage) {
  switch (issue) {
    case "exact-alarm":
      return translate(
        "Allow Alarms & reminders so Android can schedule this wake-up.",
        undefined,
        language,
      );
    case "notifications":
      return translate(
        "Allow notifications so your alarm can appear over the lock screen.",
        undefined,
        language,
      );
    case "channel":
      return translate(
        "Alarm notifications are blocked. Enable Morning ritual alarms in Settings.",
        undefined,
        language,
      );
    case "full-screen":
      return translate(
        "Full-screen access is off. Use the alarm notification to open or stop it.",
        undefined,
        language,
      );
    default:
      return translate(
        "This alarm needs attention before it can wake you reliably.",
        undefined,
        language,
      );
  }
}

function formatDays(days: readonly string[], language: AppLanguage) {
  const labels = {
    mon: "Mon",
    tue: "Tue",
    wed: "Wed",
    thu: "Thu",
    fri: "Fri",
    sat: "Sat",
    sun: "Sun",
  } as const;
  if (days.length === 7) return translate("Every day", undefined, language);
  const ordered = Object.keys(labels).filter((day) => days.includes(day));
  const unknown = days.filter((day) => !(day in labels));
  return [...ordered, ...unknown]
    .map((day) =>
      day in labels
        ? translate(labels[day as keyof typeof labels], undefined, language)
        : day,
    )
    .join(", ");
}

function getGreetingInfo(): {
  greeting: TranslationKey;
  subtitle: TranslationKey;
} {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 12) {
    return {
      greeting: "Good Morning",
      subtitle: "Today's ritual",
    };
  } else if (hour >= 12 && hour < 17) {
    return {
      greeting: "Good Afternoon",
      subtitle: "Today's ritual",
    };
  } else if (hour >= 17 && hour < 21) {
    return {
      greeting: "Good Evening",
      subtitle: "Today's ritual",
    };
  } else {
    return {
      greeting: "Good Night",
      subtitle: "Night reflection",
    };
  }
}

export default function Home() {
  const growthFocus = useRef<View>(null);
  useGrowthFocusTarget(growthFocus);
  const { t: translate, text: translateText, language } = useLanguage();
  const router = useRouter();
  const introduction = useOnboarding();
  const { width, fontScale } = useWindowDimensions();
  const isSmall = width < 360;
  const twoColGrid = width < 340 || fontScale >= 1.25;
  const greetingInfo = useMemo(() => getGreetingInfo(), []);

  const ritualStore = useRitual();
  const gitaStore = useGitaProgress();
  const {
    alarmTime,
    alarmTone,
    alarmDays,
    alarmEnabled,
    setAlarmEnabled,
    alarmReady,
  } = ritualStore;
  const { ready: gitaReady, bookmarks, toggleBookmark } = gitaStore;
  const { practice: todayVerse, snapshot: content, fallback } = useContent();
  const { progress: dailyProgress, today: progressToday } = useProgress();
  const [snapshot, setSnapshot] = useState<AlarmHomeSnapshot | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [alarmError, setAlarmError] = useState<string | null>(null);

  const refreshAlarm = useCallback(async () => {
    try {
      const next = await getAlarmHomeSnapshot();
      setSnapshot(next);
      setSnapshotError(null);
    } catch {
      setSnapshotError(
        "We could not confirm your alarm status. Try again before relying on it.",
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!alarmReady) return;
      const timer = setTimeout(() => {
        void refreshAlarm();
      }, 0);
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") void refreshAlarm();
      });
      return () => {
        clearTimeout(timer);
        subscription.remove();
      };
    }, [alarmReady, refreshAlarm]),
  );

  const displayedAlarmError = alarmError ?? snapshotError;
  const status = getAlarmStatus(snapshot, isUpdating);
  const issue = getAlarmIssue(snapshot);
  const activeConfig = snapshot?.config ?? (supportsMultipleAlarms ? snapshot?.alarms?.[0] : undefined);
  const displayTime = supportsMultipleAlarms && snapshot?.scheduledAt ? new Date(snapshot.scheduledAt).toTimeString().slice(0, 5) : activeConfig
    ? `${String(activeConfig.hour).padStart(2, "0")}:${String(activeConfig.minute).padStart(2, "0")}`
    : alarmTime;
  const formattedAlarm = formatAlarm(displayTime);
  const music = useAlarmMusic(
    activeConfig?.tone.key ?? alarmTone,
    snapshot?.scheduledAt ?? 0,
  );
  const displayTone = activeConfig?.tone.kind === "system" ? translate("System alarm sound") :
    music.status?.title ??
    translateText(toneLabel(activeConfig?.tone.key ?? alarmTone));
  const displayDays = activeConfig?.weekdays ?? alarmDays;
  const alarmRoute = (supportsMultipleAlarms ? "/alarm/list" : "/alarm/setup") as Href;
  const alarmRequested = supportsMultipleAlarms ? !!activeConfig?.enabled : activeConfig?.enabled ?? alarmEnabled;
  const bookmarked = bookmarks.has(todayVerse.id);
  const loading =
    (!alarmReady && !ritualStore.loadError) ||
    (!gitaReady && !gitaStore.loadError) ||
    (alarmReady && !snapshot && !snapshotError);
  useScreenTour("home", { enabled: !loading });

  const toggleAlarm = async () => {
    if (isUpdating || !snapshot?.available) return;
    setIsUpdating(true);
    setAlarmError(null);
    const enabling = !alarmRequested;
    if (enabling) track('alarm_setup_attempted', { entry_point: 'home' });
    try {
      if (supportsMultipleAlarms && activeConfig?.id) {
        await setManagedAlarmEnabled(activeConfig.id, enabling);
        notificationScheduleChanged();
        if (enabling && snapshot.capabilities.notifications && snapshot.capabilities.exactAlarm && snapshot.capabilities.notificationChannelEnabled) {
          track('alarm_configured', { recurrence_day_count: displayDays.length, entry_point: 'home' });
        }
        setAlarmEnabled(enabling);
      } else if (alarmRequested) {
        await cancelScheduledAlarm();
        setAlarmEnabled(false);
      } else {
        const result = await scheduleRecurringAlarm({
          time: displayTime,
          tone: activeConfig?.tone.key ?? alarmTone,
          days: displayDays,
        });
        if (result.scheduled && result.capabilities.notifications && result.capabilities.exactAlarm && result.capabilities.notificationChannelEnabled) {
          track('alarm_configured', { recurrence_day_count: displayDays.length, entry_point: 'home' });
        } else {
          track('alarm_setup_failed', { entry_point: 'home', reason_code: 'not_ready' });
        }
        setAlarmEnabled(true);
      }
      await refreshAlarm();
    } catch (error) {
      if (enabling) track('alarm_setup_failed', { entry_point: 'home', reason_code: 'save_failed' });
      setAlarmError(
        error instanceof Error ? error.message : translate("Please try again."),
      );
      await refreshAlarm();
    } finally {
      setIsUpdating(false);
    }
  };

  const fixAlarm = async () => {
    trackControl('home', 'fix_alarm');
    try {
      switch (issue) {
        case "exact-alarm":
          await openExactAlarmSettings();
          break;
        case "notifications":
          await Linking.openSettings();
          break;
        case "channel":
          await openNotificationChannelSettings();
          break;
        case "full-screen":
          await openFullScreenIntentSettings();
          break;
        default:
          break;
      }
    } catch {
      setAlarmError(
        "We could not open Android settings. Please open the app settings manually.",
      );
    }
  };

  if (loading) {
    return (
      <Screen>
        <StorageRecoveryNotice store={ritualStore} />
        <StorageRecoveryNotice store={gitaStore} />
        <Header
          responsive
          title={translate(greetingInfo.greeting)}
          eyebrow={translate(greetingInfo.subtitle)}
          showActions={false}
        />
        <View style={s.loadingCard} accessibilityRole="progressbar">
          <TextR serif style={s.loadingTitle}>
            {translate("Preparing your ritual")}
          </TextR>
          <TextR style={s.loadingSub}>
            {translate("Checking your alarm and today's progress.")}
          </TextR>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <StorageRecoveryNotice store={ritualStore} />
      <StorageRecoveryNotice store={gitaStore} />
      <Header
        responsive
        containerRef={growthFocus}
        title={translate(greetingInfo.greeting)}
        eyebrow={translate(greetingInfo.subtitle)}
        showActions={false}
        rightAction={
          <View style={s.headerActions}>
            <TourHelpButton screenId="home" />
            <TourTarget id="home.settings">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={translate("Settings")}
                onPress={() => router.push("/settings")}
                style={({ pressed }) => [s.settingsButton, pressed && s.cardPressed]}
              >
                <Settings size={20} color={C.primary} />
              </Pressable>
            </TourTarget>
          </View>
        }
      />

      {/* 🪷 Enhanced Daily Goal & Streak Stepper Card */}
      <TourTarget id="home.dailyGoal">
        <DailyGoalCard link={true} />
      </TourTarget>

      {/* Quick 3D Entry to Daily Gita Screen */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={translate("Daily Gita")}
        accessibilityHint={translate("Open today's Bhagavad Gita reflection")}
        onPress={() => {
          track('feature_opened', { feature: 'gita', entry_point: 'home' });
          router.navigate("/gita");
        }}
        style={({ pressed }) => [
          s.gitaQuickBtn,
          pressed && s.cardPressed,
        ]}
      >
        <View style={s.gitaQuickIconWrap}>
          <BookOpen size={19} color={C.saffron} strokeWidth={2.2} />
        </View>
        <View style={s.gitaQuickTextWrap}>
          <TextR style={s.gitaQuickTitle} numberOfLines={1}>
            {translate("Daily Gita")}
          </TextR>
          <TextR style={s.gitaQuickSub} numberOfLines={1}>
            {translate("Adhyaya")} {todayVerse.chapter} · {todayVerse.verse}
          </TextR>
        </View>
        <View style={s.gitaQuickChevronWrap}>
          <ChevronRight size={16} color={C.saffron} strokeWidth={2.4} />
        </View>
      </Pressable>

      {/* Devotional Hero Alarm Card */}
      <TourTarget id="home.alarm">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={translate("Open alarm setup")}
          accessibilityHint={translate(
            "Open alarm time, sound, and wake settings",
          )}
          onPress={() => { track('feature_opened', { feature: 'alarm_setup', entry_point: 'home' }); router.navigate(alarmRoute); }}
          style={({ pressed }) => [
            s.heroAlarmCard,
            status === "action-required" && s.heroAlarmAttention,
            pressed && s.cardPressed,
          ]}
        >
          <View style={s.alarmHeaderRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <TextR style={s.alarmKicker}>
                {translate(supportsMultipleAlarms ? "Next alarm" : "AWAKENING SANKALPA")}
              </TextR>
              {supportsMultipleAlarms && !activeConfig ? <TextR style={s.toneText}>{translate("No alarms scheduled")}</TextR> : <View style={s.timeRow}>
                <TextR
                  serif
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                  style={[s.alarmTime, (isSmall || fontScale > 1.2) && { fontSize: 40 }]}
                >
                  {formattedAlarm.time}
                </TextR>
                <TextR style={s.amText}>{formattedAlarm.meridiem}</TextR>
              </View>}
            </View>

            {(!supportsMultipleAlarms || !!activeConfig) && <Pressable
              onPress={(event) => {
                event.stopPropagation();
                void toggleAlarm();
              }}
              disabled={!snapshot || isUpdating || status === "unavailable"}
              accessibilityLabel={translate("Alarm enabled")}
              accessibilityHint={translateText(
                alarmRequested
                  ? translate("Turn off your recurring alarm.")
                  : translate("Schedule your recurring alarm."),
              )}
              accessibilityRole="switch"
              accessibilityState={{
                checked: alarmRequested,
                disabled: !snapshot || isUpdating || status === "unavailable",
              }}
              style={[
                s.switchTrack,
                alarmRequested ? s.switchTrackOn : s.switchTrackOff,
                (isUpdating || status === "unavailable") &&
                  s.switchTrackDisabled,
              ]}
            >
              <View
                style={[
                  s.switchKnob,
                  alarmRequested ? s.switchKnobOn : s.switchKnobOff,
                ]}
              >
                <Sun
                  size={14}
                  color={C.saffron}
                  fill={alarmRequested ? C.saffron : "transparent"}
                />
              </View>
            </Pressable>}
          </View>

          {(!supportsMultipleAlarms || activeConfig) && <>
          <View style={s.toneRow}>
            <Music size={18} color={C.primary} />
            <TextR style={s.toneText} numberOfLines={1}>
              {displayTone}
            </TextR>
          </View>
          {activeConfig?.tone.kind !== "system" && music.status?.length ? (
            <TextR style={s.scheduleText}>
              {translate("Day {day} of {count}", {
                day: music.status.day,
                count: music.status.length,
              })}
            </TextR>
          ) : null}
          <TextR style={s.scheduleText}>
            {formatDays(displayDays, language)}
          </TextR>
          </>}

          <View style={s.alarmFooterRow}>
            <Link href={alarmRoute} asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={translate("Customize alarm")}
                accessibilityHint={translate(
                  "Open alarm time, sound, and wake settings",
                )}
                style={s.customizeBtn}
              >
                <SlidersHorizontal size={16} color={C.saffron} />
                <TextR style={s.customizeText}>
                  {translate(supportsMultipleAlarms ? "Manage alarms" : "Customize tone & ritual")}
                </TextR>
              </Pressable>
            </Link>
            <View style={s.gentleWakeBadge}>
              <View style={s.greenDot} />
              <TextR style={s.gentleWakeText}>
                {status === "updating"
                  ? translate("UPDATING")
                  : status === "scheduled"
                    ? translate("SCHEDULED")
                    : status === "action-required"
                      ? translate("Saved—needs setup")
                      : status === "unavailable"
                        ? translate("ANDROID ONLY")
                        : translate("OFF")}
              </TextR>
            </View>
          </View>
          {status === "action-required" && (
            <View style={s.alarmStatusAlert}>
              <TextR style={s.alarmStatusText}>
                {issueCopy(issue, language)}
              </TextR>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={translate("Fix alarm permissions")}
                accessibilityHint={translate(
                  "Open the Android setting needed for this alarm",
                )}
                onPress={(event) => {
                  event.stopPropagation();
                  void fixAlarm();
                }}
                style={({ pressed }) => [
                  s.fixAlarmButton,
                  pressed && s.pressedControl,
                ]}
              >
                <TextR style={s.fixAlarmText}>{translate("Fix alarm")}</TextR>
              </Pressable>
            </View>
          )}
          {!!snapshot?.deliveryFailureAt && (
            <TextR style={s.alarmErrorText}>
              {translate(
                "The last alarm stopped because Android removed its notification. Review alarm settings and try a test.",
              )}
            </TextR>
          )}
          {!!snapshot?.snoozedUntil && (
            <TextR style={s.alarmStatusText}>
              {translate("Snoozed until {time}", {
                time: new Date(snapshot.snoozedUntil).toLocaleTimeString(
                  language === "hi" ? "hi-IN" : "en-IN",
                  { hour: "numeric", minute: "2-digit" },
                ),
              })}
            </TextR>
          )}
          {status === "unavailable" && (
            <TextR style={s.alarmStatusText}>
              {translate(
                "Alarms are available in the Android development or release app.",
              )}
            </TextR>
          )}
          {alarmRequested &&
          (snapshot?.scheduleStatus === "failed" ||
            snapshot?.scheduleStatus === "unknown") ? (
            <TextR style={s.alarmErrorText}>
              {translate(
                "Alarm scheduling could not be confirmed. Open alarm setup and retry.",
              )}
            </TextR>
          ) : null}
          {displayedAlarmError && (
            <TextR style={s.alarmErrorText}>
              {translateText(displayedAlarmError)}
            </TextR>
          )}
        </Pressable>
      </TourTarget>

      {/* Plant Growth Tree & Streak Sanctuary */}
      {dailyProgress && (
        <TourTarget id="home.growth" style={s.growthHomeWrap}>
          <GrowthCard
            screen="home"
            cycle={dailyProgress.tree.cycle}
            streak={dailyProgress.tree.level}
            completed={Boolean(dailyProgress.days[progressToday]?.rewarded)}
            count={
              (dailyProgress.days[progressToday]?.ritual ? 1 : 0) +
              (dailyProgress.days[progressToday]?.quiz ? 1 : 0)
            }
            homeStats={{
              balance: dailyProgress.balance,
              currentStreak: dailyProgress.current,
              bestStreak: dailyProgress.best,
              completedDays: dailyProgress.total,
              onPressProgress: () => router.push("/progress"),
            }}
          />
        </TourTarget>
      )}

      <TourTarget id="home.jaap">
        <JaapHomeCard />
      </TourTarget>

      <TourTarget id="home.today">
        <TodayHomeCard />
      </TourTarget>
      <TourTarget id="home.horoscope">
        <HoroscopeHomeCard />
      </TourTarget>

      {/* Quick Access Devotional Action Grid */}
      <TourTarget id="home.gateways" style={s.gatewaysSection}>
        <View style={s.sectionHeader}>
          <TextR style={s.sectionTitle}>{translate("SACRED GATEWAYS")}</TextR>
          <TextR style={s.sectionSubtitle}>{translate("Daily Rites")}</TextR>
        </View>

        <View style={[s.gridRow, twoColGrid && s.gridRowWrap]}>
          <TactileTile
            href="/today"
            icon={<CalendarCheck size={isSmall ? 20 : 24} color="#3D2B00" />}
            bgColor="#FCE5AE"
            title={translate("Today")}
            style={twoColGrid ? s.tileHalf : undefined}
          />
          <TactileTile
            href="/breathe"
            icon={<Leaf size={isSmall ? 20 : 24} color="#00210A" />}
            bgColor="#BDEFC1"
            title={translate("Sadhana")}
            style={twoColGrid ? s.tileHalf : undefined}
          />
          <TactileTile
            href="/gita"
            icon={<BookOpen size={isSmall ? 20 : 24} color="#351000" />}
            bgColor="#FFDBCC"
            title={translate("Daily Gita")}
            style={twoColGrid ? s.tileHalf : undefined}
          />
          <TactileTile
            href="/quiz"
            icon={<Trophy size={isSmall ? 20 : 24} color="#574239" />}
            bgColor="#F2DFD1"
            title={translate("Quiz")}
            style={twoColGrid ? s.tileHalf : undefined}
          />
        </View>
      </TourTarget>

      <View style={s.shlokaCard}>
        <View style={s.contentCachePillRow}>
          {__DEV__ && (
            <Link href="/downloads" asChild>
              <Pressable style={s.cacheBadge}>
                <TextR style={s.cacheBadgeText}>
                  {fallback
                    ? translate("Offline practice")
                    : translate("Today’s downloaded practice")}{" "}
                  · {Object.keys(content.days).length}
                  {translate("/7 days · Downloads →")}{" "}
                </TextR>
              </Pressable>
            </Link>
          )}
          <Link href="/saved" asChild>
            <Pressable style={s.savedTeachingsBtn}>
              <TextR style={s.savedTeachingsText}>
                {translate("Saved teachings →")}
              </TextR>
            </Pressable>
          </Link>
        </View>

        <View style={s.shlokaHeader}>
          <View style={s.shlokaKickerGroup}>
            <View style={s.shlokaDot} />
            <TextR style={s.shlokaKicker}>
              {translate("TODAY'S SACRED SHLOKA")}
            </TextR>
          </View>
          <TextR style={s.shlokaChapter}>
            {translate("Adhyaya")} {todayVerse.chapter} · {todayVerse.verse}
          </TextR>
        </View>

        <TextR
          serif
          style={[
            s.shlokaDevanagari,
            isSmall && { fontSize: 20, lineHeight: 28 },
          ]}
        >
          {todayVerse.sanskrit.split("\n")[0]}
        </TextR>

        <TextR style={s.shlokaEnglish}>{todayVerse.meaning}</TextR>

        <View style={s.shlokaActionRow}>
          <Pressable
            onPress={() => { track('feature_opened', { feature: 'gita', entry_point: 'home' }); router.navigate("/gita"); }}
            accessibilityRole="button"
            accessibilityLabel={translate("Reflect on today's verse")}
            accessibilityHint={translate(
              "Open today's Bhagavad Gita reflection",
            )}
            style={({ pressed }) => [
              s.reflectBtn,
              pressed && { opacity: 0.88, transform: [{ scale: 0.97 }] },
            ]}
          >
            <TextR style={s.reflectText}>
              {translate("Reflect on Verse")} {todayVerse.verse} →
            </TextR>
          </Pressable>
          <Pressable
            disabled={!gitaReady}
            onPress={() => {
              if (!bookmarked)
                void saveTeaching(todayVerse).catch(() => undefined);
              toggleBookmark(todayVerse.id);
              track('content_saved', { content_type: 'gita', content_id: todayVerse.id, saved: !bookmarked });
            }}
            accessibilityRole="button"
            accessibilityLabel={translateText(
              bookmarked
                ? translate("Remove verse bookmark")
                : translate("Bookmark today's verse"),
            )}
            style={({ pressed }) => [
              s.bookmarkBtn,
              pressed && s.pressedControl,
            ]}
          >
            <Bookmark
              size={18}
              color={bookmarked ? C.saffron : C.inkSoft}
              fill={bookmarked ? C.saffron : "transparent"}
            />
          </Pressable>
        </View>
      </View>

      <TourTarget id="home.widgets">
        <HomeWidgetsCard />
      </TourTarget>

      {__DEV__ && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/pro")}
          style={({ pressed }) => [
            {
              marginHorizontal: 20,
              marginTop: 24,
              padding: 18,
              borderRadius: 16,
              backgroundColor: C.surfaceContainer,
            },
            pressed && { opacity: 0.7 },
          ]}
        >
          <TextR style={{ color: C.primary, fontSize: 16, fontWeight: "700" }}>
            Aarambh Pro
          </TextR>
          <TextR style={{ color: C.muted, marginTop: 4 }}>
            View plans, restore, and manage purchases
          </TextR>
        </Pressable>
      )}

      {__DEV__ && (
        <View
          style={{
            marginTop: 24,
            marginHorizontal: 20,
            padding: 16,
            backgroundColor: "rgba(229, 107, 39, 0.05)",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "rgba(229, 107, 39, 0.2)",
            gap: 12,
          }}
        >
          <TextR
            style={{
              fontSize: 11,
              fontWeight: "700",
              color: C.primary,
              letterSpacing: 0.8,
              textTransform: "uppercase",
            }}
          >
            🛠️ Dev Tools · Only visible in development
          </TextR>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => { track('feature_opened', { feature: 'notifications', entry_point: 'home' }); router.push("/notifications"); }}
              style={({ pressed }) => [
                {
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 8,
                  backgroundColor: "#FFFFFF",
                  borderWidth: 1,
                  borderColor: "rgba(0,0,0,0.08)",
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <TextR
                style={{ fontSize: 13, color: C.primary, fontWeight: "600" }}
              >
                Notification settings
              </TextR>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: introduction.busy }}
              disabled={introduction.busy}
              onPress={() => {
                trackControl('home', 'replay_onboarding');
                void introduction.replay();
              }}
              style={({ pressed }) => [
                {
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 8,
                  backgroundColor: "#FFFFFF",
                  borderWidth: 1,
                  borderColor: "rgba(0,0,0,0.08)",
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <BookOpen size={14} color={C.primary} />
              <TextR
                style={{ fontSize: 13, color: C.primary, fontWeight: "600" }}
              >
                App introduction
              </TextR>
            </Pressable>
          </View>
          {introduction.error && (
            <TextR
              accessibilityRole="alert"
              style={{ fontSize: 12, color: "#9D2525" }}
            >
              {translate("Introduction could not be saved. Please retry.")}
            </TextR>
          )}
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  settingsButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  heroAlarmCard: {
    position: "relative",
    backgroundColor: "rgba(255, 248, 242, 0.94)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(140, 64, 16, 0.15)",
    borderBottomWidth: 2,
    marginBottom: 16,
    overflow: "hidden",
    shadowColor: C.saffron,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  alarmHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  alarmKicker: {
    fontSize: 12,
    letterSpacing: 1.4,
    fontWeight: "800",
    color: C.saffron,
    textTransform: "uppercase",
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: 2,
    gap: 6,
  },
  alarmTime: {
    fontSize: 48,
    color: C.ink,
    fontWeight: "300",
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  amText: {
    fontSize: 17,
    fontWeight: "800",
    color: C.saffron,
    flexShrink: 0,
  },
  switchTrack: {
    width: 58,
    height: 32,
    borderRadius: 16,
    padding: 3,
    justifyContent: "center",
    flexShrink: 0,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.8)",
    borderTopColor: "rgba(0, 0, 0, 0.12)",
    borderBottomColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  switchTrackOn: {
    backgroundColor: C.gold,
  },
  switchTrackOff: {
    backgroundColor: C.surfaceHighest,
  },
  switchKnob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.9)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(0, 0, 0, 0.15)",
    borderBottomWidth: 2,
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  switchKnobOn: {
    transform: [{ translateX: 26 }],
  },
  switchKnobOff: {
    transform: [{ translateX: 0 }],
  },
  toneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
  },
  toneText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: C.ink,
    flexShrink: 1,
  },
  alarmFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.divider,
  },
  customizeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  customizeText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "800",
    color: C.saffron,
    flexShrink: 1,
  },
  gentleWakeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
    maxWidth: "100%",
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: C.green,
    flexShrink: 0,
  },
  gentleWakeText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "800",
    color: C.greenDark,
    letterSpacing: 0.8,
    flexShrink: 1,
  },
  gatewaysSection: {
    marginBottom: 22,
  },
  sectionHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 1.4,
    fontWeight: "800",
    color: C.ink,
    textTransform: "uppercase",
    flexShrink: 1,
  },
  sectionSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    color: C.saffron,
    flexShrink: 1,
  },
  gridRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  gridRowWrap: {
    flexWrap: "wrap",
  },
  tileHalf: {
    minWidth: "47%",
  },
  growthHomeWrap: {
    marginBottom: 16,
  },
  shlokaCard: {
    backgroundColor: "rgba(255, 252, 248, 0.96)",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#F4B942",
    borderTopWidth: 2,
    borderBottomColor: "rgba(140, 64, 16, 0.12)",
    borderBottomWidth: 2,
    marginBottom: 20,
    shadowColor: C.saffron,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  contentCachePillRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: __DEV__ ? "space-between" : "flex-end",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(140, 64, 16, 0.08)",
  },
  cacheBadge: {
    flexShrink: 1,
  },
  cacheBadgeText: {
    fontSize: 11.5,
    color: C.muted,
    fontWeight: "600",
  },
  savedTeachingsBtn: {
    flexShrink: 0,
  },
  savedTeachingsText: {
    fontSize: 11.5,
    color: C.saffron,
    fontWeight: "700",
  },
  shlokaHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
    marginBottom: 12,
  },
  shlokaKickerGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flexShrink: 1,
    minWidth: 0,
  },
  shlokaDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.saffron,
    flexShrink: 0,
  },
  shlokaKicker: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "800",
    color: C.saffron,
    letterSpacing: 1.2,
    flexShrink: 1,
  },
  shlokaChapter: {
    fontSize: 12.5,
    fontWeight: "700",
    color: C.ink,
    flexShrink: 0,
  },
  shlokaDevanagari: {
    fontSize: 22,
    lineHeight: 33,
    color: C.primary,
    fontWeight: "600",
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  shlokaEnglish: {
    fontSize: 14,
    lineHeight: 21,
    fontStyle: "italic",
    color: C.muted,
    marginBottom: 14,
    fontWeight: "500",
  },
  shlokaActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  reflectBtn: {
    backgroundColor: "#FFDBCC",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(140, 64, 16, 0.2)",
    borderBottomWidth: 2.5,
    shadowColor: C.saffron,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    flexShrink: 1,
    maxWidth: "100%",
  },
  reflectText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: "800",
    color: "#351000",
    flexShrink: 1,
  },
  bookmarkBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(254, 236, 220, 0.95)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(140, 64, 16, 0.15)",
    borderBottomWidth: 2,
    shadowColor: C.saffron,
    shadowOpacity: 0.12,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    flexShrink: 0,
  },

  loadingCard: {
    backgroundColor: "rgba(255, 248, 242, 0.94)",
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: C.glassBorder,
    shadowColor: C.saffron,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  loadingTitle: {
    fontSize: 26,
    color: C.ink,
  },
  loadingSub: {
    marginTop: 6,
    fontSize: 14,
    color: C.muted,
  },
  heroAlarmAttention: {
    borderColor: "rgba(244, 185, 66, 0.8)",
  },
  cardPressed: {
    opacity: 0.96,
    transform: [{ scale: 0.992 }],
  },
  switchTrackDisabled: {
    opacity: 0.55,
  },
  scheduleText: {
    marginTop: 4,
    marginLeft: 26,
    fontSize: 12,
    color: C.muted,
    fontWeight: "600",
  },
  alarmStatusAlert: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.divider,
  },
  alarmStatusText: {
    fontSize: 13,
    lineHeight: 18,
    color: C.muted,
  },
  alarmErrorText: {
    marginTop: 10,
    fontSize: 12.5,
    lineHeight: 17,
    color: C.primary,
    fontWeight: "700",
  },
  fixAlarmButton: {
    alignSelf: "flex-start",
    marginTop: 8,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: C.saffron,
    alignItems: "center",
    justifyContent: "center",
  },
  fixAlarmText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: C.white,
  },
  pressedControl: {
    opacity: 0.82,
    transform: [{ scale: 0.97 }],
  },
  gitaQuickBtn: {
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(255, 250, 244, 0.97)",
    borderWidth: 1.2,
    borderColor: "rgba(226, 184, 142, 0.42)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(182, 106, 44, 0.34)",
    borderBottomWidth: 3,
    shadowColor: "#8C4010",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  gitaQuickIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFF0DE",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.28)",
    borderTopColor: "#FFFFFF",
    borderBottomWidth: 2,
    borderBottomColor: "rgba(168, 74, 14, 0.2)",
    flexShrink: 0,
  },
  gitaQuickTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  gitaQuickTitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "800",
    color: C.ink,
  },
  gitaQuickSub: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: "600",
    color: C.muted,
    marginTop: 1,
  },
  gitaQuickChevronWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#FFF2E2",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.22)",
    flexShrink: 0,
  },
});
