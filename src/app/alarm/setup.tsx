import AsyncStorage from '@react-native-async-storage/async-storage';
import { AlarmSavedModal } from '@/components/alarm-saved-modal';
import { AlarmTimeWheel } from '@/components/alarm-time-wheel';
import { shiftAlarmTime } from '@/services/alarm-time-picker';
import { StorageRecoveryNotice } from '@/components/storage-recovery-notice';
import { useLanguage } from '@/i18n/provider';
import { translate } from '@/i18n/translations';
import type { AppLanguage } from '@/i18n/model';
import { useLocalSearchParams, useNavigation } from "expo-router";
import { useOnboarding } from '@/features/onboarding/provider';
import { OnboardingButton } from '@/features/onboarding/button';
import { needsIntroduction } from '@/features/onboarding/model';
import { useIsFocused } from 'expo-router/react-navigation';
import {
  AlarmClockPlus,
  ArrowLeft,
  BellRing,
  HelpCircle,
  Sun,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  BackHandler,
  Image,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";

import { MORNING_RITUAL_LOGO, Screen, TextR } from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import { track, trackControl } from '@/analytics/events';
import { pushAppRoute, replaceAppRoute } from "@/navigation/route-actions";
import {
  openNotificationChannelSettings,
  ALARM_DAYS,
  AlarmDayId,
  getAlarmPresentationState,
  getAlarmCapabilityStatus,
  scheduleRecurringAlarm,
  configTime, listAlarms, newAlarmId, type AlarmRow,
} from "@/services/alarm";
import { toneKey, toneLabel } from '../../../shared/content';
import { notificationScheduleChanged } from '@/services/engagement-notifications';
import { useRitual } from "@/state/ritual-store";
import { useAlarmMusic } from '@/services/use-alarm-music';
import { useContent } from "@/state/content-store";
import { TourHelpButton, TourTarget, useScreenTour } from '@/features/screen-tour';

const ALARM_FIRST_SAVED_KEY = '@geeta/alarm_first_saved_v1';
const DEFAULT_ALARM_TONE = "Raag Bhairav & Sacred Flute";


const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

function parseAlarm(value: string) {
  const [h = "06", m = "30"] = value.split(":");
  const hour24 = Number(h);
  return {
    hour: hour24 > 12 ? hour24 - 12 : hour24 === 0 ? 12 : hour24,
    minute: Number(m),
    meridiem: hour24 >= 12 ? "PM" : "AM",
  };
}

function toStoreTime(hour: number, minute: number, meridiem: "AM" | "PM") {
  let h = hour % 12;
  if (meridiem === "PM") {
    h += 12;
  }
  return `${String(h).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function getAlarmCountdownText(
  hour: number,
  minute: number,
  meridiem: "AM" | "PM",
  days: { id: AlarmDayId; selected: boolean }[],
  language: AppLanguage,
): string {
  const now = new Date();
  let targetHour = hour % 12;
  if (meridiem === "PM") targetHour += 12;
  const targetMinute = minute;

  const selectedDayIds = days.filter((d) => d.selected).map((d) => d.id);

  const dayIdToJsDay: Record<AlarmDayId, number> = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
  };

  if (selectedDayIds.length === 0) {
    const nextDate = new Date(now);
    nextDate.setHours(targetHour, targetMinute, 0, 0);
    if (nextDate.getTime() <= now.getTime()) {
      nextDate.setDate(nextDate.getDate() + 1);
    }
    const diffMs = nextDate.getTime() - now.getTime();
    return formatDiff(diffMs, language);
  }

  const selectedJsDays = selectedDayIds.map((id) => dayIdToJsDay[id]);
  let minDiffMs = Infinity;

  // Check today and upcoming days (up to 7 days)
  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + offset);
    candidate.setHours(targetHour, targetMinute, 0, 0);

    const candidateJsDay = candidate.getDay();
    if (selectedJsDays.includes(candidateJsDay)) {
      const diffMs = candidate.getTime() - now.getTime();
      if (diffMs > 0 && diffMs < minDiffMs) {
        minDiffMs = diffMs;
        break;
      }
    }
  }

  if (minDiffMs === Infinity) {
    for (let offset = 8; offset <= 14; offset++) {
      const candidate = new Date(now);
      candidate.setDate(now.getDate() + offset);
      candidate.setHours(targetHour, targetMinute, 0, 0);
      const candidateJsDay = candidate.getDay();
      if (selectedJsDays.includes(candidateJsDay)) {
        minDiffMs = candidate.getTime() - now.getTime();
        break;
      }
    }
  }

  if (minDiffMs === Infinity || isNaN(minDiffMs)) return translate("Alarm not scheduled", undefined, language);
  return formatDiff(minDiffMs, language);
}

function formatDiff(diffMs: number, language: AppLanguage): string {
  const totalMinutes = Math.ceil(diffMs / 60000);
  if (totalMinutes <= 0) return translate("Alarm rings in less than a minute", undefined, language);

  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(translate('daysCount', { count: days }, language));
  if (hours > 0) parts.push(translate('hoursCount', { count: hours }, language));
  if (minutes > 0 || parts.length === 0) parts.push(translate('minutesCount', { count: minutes }, language));

  return translate('alarmIn', { duration: parts.join(' ') }, language);
}


export default function Setup() {
  const { t: translate } = useLanguage();
  const ritualStore = useRitual();
  const { alarmReady } = ritualStore;
  const { alarmId } = useLocalSearchParams<{ alarmId?: string }>();
  const setupNavigation = useNavigation("/");
  const [selected, setSelected] = useState<{ id: string; alarm?: AlarmRow } | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    if (!alarmId) return;
    setError(false);
    if (alarmId === 'new') {
      const id = newAlarmId();
      if (id) setSelected(current => current ?? { id });
      else setError(true);
      return;
    }
    try {
      const alarm = (await listAlarms())?.find(row => row.id === alarmId);
      if (alarm) setSelected({ id: alarmId, alarm });
      else setError(true);
    } catch { setError(true); }
  }, [alarmId]);
  useEffect(() => { if (alarmReady) void load(); }, [alarmReady, load]);
  if (!alarmReady || (alarmId && !selected)) {
    return (
      <Screen>
        <View style={s.loadingState}>
          <TextR style={s.caption}>{translate(error ? "Alarm unavailable" : "Loading your alarm…")}</TextR>
          {error && <View style={s.loadingActions}>
            <OnboardingButton label={translate("Retry")} onPress={() => void load()} />
            <OnboardingButton secondary label={translate("Go back")} onPress={() => setupNavigation.goBack()} />
          </View>}
          <StorageRecoveryNotice store={ritualStore} />
        </View>
      </Screen>
    );
  }
  return <><StorageRecoveryNotice store={ritualStore} /><SetupContent key={selected?.id ?? "legacy"} selected={selected} /></>;
}

function SetupContent({ selected }: { selected: { id: string; alarm?: AlarmRow } | null }) {
  const { entry } = useLocalSearchParams<{ entry?: string }>();
  const onboarding = useOnboarding();
  const onboardingMode = entry === 'onboarding' && !!onboarding.record && needsIntroduction(onboarding.record);
  const focused = useIsFocused();
  const commandGeneration = useRef(0);
  useEffect(() => {
    const invalidate = () => { commandGeneration.current++; };
    return invalidate;
  }, [focused]);
  const draft = onboardingMode ? onboarding.record?.draft : undefined;
  const { language, t: translate, text: translateText } = useLanguage();
  const navigation = useNavigation("/");
  const { width } = useWindowDimensions();
  const isSmall = width < 360;

  const {
    alarmTime,
    setAlarmTime,
    setAlarmTone,
    alarmDays,
    setAlarmDays,
    setAlarmEnabled,
  } = useRitual();
  const initial = selected?.alarm;
  const tone = toneKey(DEFAULT_ALARM_TONE);
  const toneKind: AlarmRow["tone"]["kind"] = "downloaded";
  const vibration = true;
  const gradualVolume = true;
  const parsed = parseAlarm(draft?.time ?? (initial ? configTime(initial) : selected ? '06:30' : alarmTime));
  const [pickedTime, setPickedTime] = useState(() =>
    (parsed.hour % 12 + (parsed.meridiem === 'PM' ? 12 : 0)) * 60 + parsed.minute);
  const hour24 = Math.floor(pickedTime / 60);
  const hour = hour24 % 12 || 12;
  const minute = pickedTime % 60;
  const meridiem = hour24 >= 12 ? 'PM' : 'AM';
  const [hourMoving, setHourMoving] = useState(false);
  const [minuteMoving, setMinuteMoving] = useState(false);
  const pickingTime = hourMoving || minuteMoving;
  const moveHour = useCallback((delta: number) => setPickedTime(time => shiftAlarmTime(time, delta * 60)), []);
  const moveMinute = useCallback((delta: number) => setPickedTime(time => shiftAlarmTime(time, delta)), []);
  const [days, setDays] = useState(
    ALARM_DAYS.map((day) => ({
      ...day,
      selected: (draft?.days ?? initial?.weekdays ?? (selected ? ALARM_DAYS.filter(day => day.id !== 'sun').map(day => day.id) : alarmDays)).includes(day.id),
    })),
  );
  const [initializing, setInitializing] = useState(true);
  const [saving, setSaving] = useState(false);
  const [readinessMessage, setReadinessMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [savedModal, setSavedModal] = useState<{
    visible: boolean;
    isFirstTime: boolean;
    timeLabel: string;
    daysLabel: string;
    toneLabel: string;
    fullScreenIntentReady: boolean;
  } | null>(null);
  useScreenTour('alarm-setup', { enabled: !onboardingMode && !initializing });

  const backToPractice = useCallback(() => {
    if (saving || onboarding.busy || !focused || AppState.currentState !== 'active' || getAlarmPresentationState().active) return;
    const attempt = ++commandGeneration.current;
    void onboarding.update(record => ({ ...record, step: 'practice' })).then(saved => {
      if (saved && attempt === commandGeneration.current && AppState.currentState === 'active' && !getAlarmPresentationState().active) replaceAppRoute(navigation, '/onboarding');
    });
  }, [saving, onboarding, focused, navigation]);
  useEffect(() => {
    if (!onboardingMode || !focused) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { backToPractice(); return true; });
    return () => listener.remove();
  }, [onboardingMode, focused, backToPractice]);

  const [ticker, setTicker] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTicker((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const countdownText = useMemo(
    () => getAlarmCountdownText(hour, minute, meridiem, days, language),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hour, minute, meridiem, days, ticker, language]
  );

  useEffect(() => {
    let active = true;
    getAlarmCapabilityStatus().catch(() => null).finally(() => {
      if (active) setInitializing(false);
    });
    const subscription = AppState.addEventListener("change", state => {
      if (state !== "active") commandGeneration.current++;
    });
    return () => { active = false; subscription.remove(); };
  }, []);

  const { refresh: refreshContent } = useContent();
  const upcomingAt = useMemo(() => {
    const now = new Date();
    const [h, m] = toStoreTime(hour, minute, meridiem).split(':').map(Number);
    for (let offset = 0; offset <= 7; offset++) {
      const date = new Date(now); date.setDate(date.getDate() + offset); date.setHours(h, m, 0, 0);
      const id = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][date.getDay()];
      if (date > now && days.some(d => d.id === id && d.selected)) return date.getTime();
    }
    return 0;
    // Refresh relative dates along with the existing countdown ticker.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hour, minute, meridiem, days, ticker]);
  useAlarmMusic(tone, upcomingAt);

  const updateMeridiem = (next: "AM" | "PM") => {
    setPickedTime(time => time % 720 + (next === 'PM' ? 720 : 0));
  };

  const save = async () => {
    if (saving || initializing || pickingTime) return;
    const selectedDayIds = days
      .filter((day) => day.selected)
      .map((day) => day.id as AlarmDayId);
    if (!selectedDayIds.length) {
      Alert.alert(translate("Choose alarm days"), translate("Select at least one day of the week."));
      return;
    }

    const time = toStoreTime(hour, minute, meridiem);
    if (onboardingMode) {
      const attempt = commandGeneration.current;
      setSaving(true);
      try {
        const saved = await onboarding.update(record => ({ ...record, draft: { time, days: selectedDayIds, tone: DEFAULT_ALARM_TONE }, step: 'permissions' }));
        if (saved) track('onboarding_step_completed', { step: 'alarm_setup' });
        if (saved && attempt === commandGeneration.current && AppState.currentState === 'active' && !getAlarmPresentationState().active) replaceAppRoute(navigation, '/onboarding');
        else setSaveError(translate('Introduction could not be saved. Please retry.'));
      } finally { setSaving(false); }
      return;
    }
    setSaving(true);
    setSaveError("");
    setReadinessMessage("");
    track('alarm_setup_attempted', { entry_point: 'manual' });
    try {
      const result = await scheduleRecurringAlarm({
        time,
        tone,
        toneKind,
        id: selected?.id,
        enabled: initial?.enabled ?? true,
        gradualVolume,
        vibration,
        days: selectedDayIds,
      });
      if (!selected || selected.id === 'morning-ritual') {
        setAlarmTone(toneLabel(tone));
        setAlarmTime(time);
        setAlarmDays(selectedDayIds);
        setAlarmEnabled(initial?.enabled ?? true);
      }
      notificationScheduleChanged();
      if (initial?.enabled === false) { navigation.goBack(); return; }
      void refreshContent().catch(() => undefined);
      const resultCoreReady = result.scheduled && result.capabilities.notifications && result.capabilities.exactAlarm && result.capabilities.notificationChannelEnabled;
      if (!resultCoreReady) {
        track('alarm_setup_failed', { entry_point: 'manual', reason_code: result.scheduleStatus === 'failed' || result.scheduleStatus === 'unknown' ? 'schedule_failed' : 'not_ready' });
        if (result.scheduleStatus === 'failed' || result.scheduleStatus === 'unknown') {
          setSaveError(translate('Alarm scheduling could not be confirmed. Open alarm setup and retry.'));
          return;
        }
        setReadinessMessage(!result.capabilities.notificationChannelEnabled ? "Alarm notifications are blocked. Enable Morning ritual alarms in Settings." : "Saved—needs setup");
        return;
      }
      setReadinessMessage("");
      track('alarm_configured', {
        entry_point: 'manual',
        awakening_mode: "gita",
        recurrence_day_count: selectedDayIds.length,
      });
      let isFirstTime = false;
      try {
        const seen = await AsyncStorage.getItem(ALARM_FIRST_SAVED_KEY);
        if (seen !== '1') {
          isFirstTime = true;
          await AsyncStorage.setItem(ALARM_FIRST_SAVED_KEY, '1');
        }
      } catch {
        isFirstTime = false;
      }
      setSavedModal({
        visible: true,
        isFirstTime,
        timeLabel: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${meridiem}`,
        daysLabel: recurrenceLabel,
        toneLabel: translateText(toneLabel(tone)),
        fullScreenIntentReady: !!result.capabilities.fullScreenIntent,
      });
    } catch (error) {
      track('alarm_setup_failed', { entry_point: 'manual', reason_code: 'save_failed' });
      setSaveError(error instanceof Error ? error.message : translate("The alarm could not be saved. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  const selectedDays = days.filter((day) => day.selected);
  const recurrenceLabel =
    selectedDays.length === 6 && !days[6].selected
      ? translate("Mon - Sat")
      : selectedDays.length === 7
        ? translate("Every day")
        : translate('daysCount', { count: selectedDays.length });

  return (
    <Screen>
      <View style={s.pageWrap}>
      <View style={s.header}>
        <View style={s.headerLeft}>
          <Pressable
            accessibilityLabel={translate("Go back")}
            accessibilityRole="button"
            onPress={() => onboardingMode ? backToPractice() : navigation.goBack()}
            style={({ pressed }) => [s.backButton, pressed && s.pressed]}
          >
            <ArrowLeft size={27} color={C.ink} strokeWidth={2.2} />
          </Pressable>
          <View style={s.logoContainer}>
            <Image source={MORNING_RITUAL_LOGO} style={s.logo} />
          </View>
          <TextR numberOfLines={2} style={[s.headerTitle, isSmall && s.headerTitleSmall]}>{translate(initial ? "Edit alarm" : selected ? "Add alarm" : "Set Alarm")}</TextR>
        </View>
        {!onboardingMode && <TourHelpButton screenId="alarm-setup" />}
      </View>

      <View style={s.sectionTop}>
        <View style={s.sectionTitleRow}>
          <View style={[s.sectionIcon, isSmall && s.sectionIconSmall]}>
            <AlarmClockPlus size={isSmall ? 19 : 22} color={C.saffron} strokeWidth={2.2} />
          </View>
          <TextR style={[s.mainTitle, isSmall && s.mainTitleSmall]}>{translate("Sacred Timing")}</TextR>
        </View>
      </View>

      {onboardingMode && <TextR style={{ paddingHorizontal: 24, paddingBottom: 16, color: C.muted }}>{translate('Alarm preferences are saved as a draft. Your alarm will only be enabled after you confirm scheduling.')}</TextR>}

      <TourTarget id="alarm.time" style={[s.timeCard, isSmall && s.timeCardSmall]}>
        <View style={s.windowTitle}>
          <Sun size={18} color={C.goldDark} />
          <TextR style={s.windowText}>{translate("Wake-up time")}</TextR>
        </View>

        {/* Smooth Scrollable Wheel Picker */}
        <View style={s.timePicker}>
          <AlarmTimeWheel data={HOURS} value={hour} label={translate('Hour')}
            onDelta={moveHour} onMoving={setHourMoving} small={isSmall} />
          <TextR serif style={[s.colon, isSmall && s.colonSmall]}>
            :
          </TextR>
          <AlarmTimeWheel data={MINUTES} value={minute} label={translate('Minute')}
            onDelta={moveMinute} onMoving={setMinuteMoving} small={isSmall} />
          <View style={[s.meridiemTrack, isSmall && s.meridiemTrackSmall]}>
            {(["AM", "PM"] as const).map((value) => {
              const active = meridiem === value;
              return (
                <Pressable
                  accessibilityLabel={translate('alarmTimePeriod', { value })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  key={value}
                  onPress={() => updateMeridiem(value)}
                  style={({ pressed }) => [
                    s.meridiemButton,
                    isSmall && s.meridiemButtonSmall,
                    active && s.meridiemActive,
                    pressed && s.pressed,
                  ]}
                >
                  <TextR
                    style={[s.meridiemText, isSmall && s.meridiemTextSmall, active && s.meridiemActiveText]}
                  >
                    {value}
                  </TextR>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Dynamic Alarm Countdown Pill */}
        <View style={s.countdownBadge}>
          <BellRing size={14} color={C.saffron} strokeWidth={2.4} style={{ flexShrink: 0 }} />
          <TextR style={[s.countdownText, isSmall && s.countdownTextSmall]}>
            {countdownText}
          </TextR>
        </View>
      </TourTarget>

      <TourTarget id="alarm.days">
        <View style={s.recurrenceHeader}>
          <TextR style={[s.label, isSmall && s.labelSmall]}>{translate("Weekly Recurrence")}</TextR>
          <TextR style={[s.recurrenceValue, isSmall && s.recurrenceValueSmall]}>{recurrenceLabel}</TextR>
        </View>
        <View style={s.weekRow}>
          {days.map((day) => (
            <Pressable
              accessibilityLabel={`${translate(({ mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" } as const)[day.id])}, ${day.selected ? translate("selected") : translate("not selected")}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: day.selected }}
              key={day.id}
              onPress={() =>
                setDays((items) =>
                  items.map((item) =>
                    item.id === day.id
                      ? { ...item, selected: !item.selected }
                      : item,
                  ),
                )
              }
              style={({ pressed }) => [
                s.dayChip,
                day.selected && s.daySelected,
                pressed && s.dayPressed,
              ]}
            >
              <TextR style={[s.dayText, isSmall && s.dayTextSmall, day.selected && s.dayTextSelected]}>
                {translate(({ mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" } as const)[day.id])}
              </TextR>
            </Pressable>
          ))}
        </View>
      </TourTarget>

      {onboardingMode && saveError ? <TextR accessibilityRole="alert" style={s.saveError}>{translateText(saveError)}</TextR> : null}
      {!onboardingMode && (readinessMessage || saveError) ? (
        <View style={{ marginBottom: 16, gap: 12 }}>
          {readinessMessage ? <TextR accessibilityLiveRegion="polite" style={s.readinessWarning}>{translateText(readinessMessage)}</TextR> : null}
          {saveError ? <TextR accessibilityRole="alert" style={s.saveError}>{translateText(saveError)}</TextR> : null}
          {readinessMessage === "Alarm notifications are blocked. Enable Morning ritual alarms in Settings." && <OnboardingButton secondary label={translate("Open alarm settings")} onPress={() => { void openNotificationChannelSettings(); }} />}
        </View>
      ) : null}

      <TourTarget id="alarm.save">
        <Pressable
          accessibilityLabel={translate(onboardingMode ? 'Continue to permissions' : "Save alarm and morning ritual")}
          accessibilityRole="button"
          accessibilityState={{ disabled: saving || initializing || pickingTime, busy: saving }}
          disabled={saving || initializing || pickingTime}
          onPress={save}
          style={({ pressed }) => [
            s.primaryButton,
            isSmall && s.primaryButtonSmall,
            (saving || initializing || pickingTime) && s.buttonDisabled,
            pressed && s.primaryPressed,
          ]}
        >
          <Sun size={isSmall ? 20 : 23} color={C.white} style={{ flexShrink: 0 }} />
          <TextR style={[s.primaryText, isSmall && s.primaryTextSmall]}>
            {saving ? translate("Saving…") : initializing ? translate("Checking Alarm…") : translate(onboardingMode ? 'Continue to permissions' : "Save Alarm & Morning Ritual")}
          </TextR>
        </Pressable>
      </TourTarget>
      {!onboardingMode && (
        <View style={{ marginTop: 8 }}>
          <OnboardingButton
            secondary
            label={translate('Alarm help')}
            icon={<HelpCircle size={18} color={C.ink} strokeWidth={2.2} />}
            disabled={saving}
            onPress={() => {
              if (focused && AppState.currentState === 'active' && !getAlarmPresentationState().active) {
                trackControl('alarm_setup', 'open_help');
                pushAppRoute(navigation, '/alarm/help');
              }
            }}
          />
        </View>
      )}
      {onboardingMode && <OnboardingButton secondary label={translate('Set up later')} disabled={saving || onboarding.busy} style={{ marginTop: 12 }} onPress={() => {
        if (focused && AppState.currentState === 'active' && !getAlarmPresentationState().active) {
          trackControl('onboarding', 'set_up_later');
          const attempt = ++commandGeneration.current;
          void onboarding.update(record => ({ ...record, completed: true, replaying: false })).then(saved => {
            if (saved) track('onboarding_completed', { onboarding_path: 'set_up_later' });
            if (saved && attempt === commandGeneration.current && AppState.currentState === 'active' && !getAlarmPresentationState().active) replaceAppRoute(navigation, '/onboarding');
          });
        }
      }} />}
      </View>
      {savedModal && (
        <AlarmSavedModal
          visible={savedModal.visible}
          isFirstTime={savedModal.isFirstTime}
          timeLabel={savedModal.timeLabel}
          daysLabel={savedModal.daysLabel}
          toneLabel={savedModal.toneLabel}
          fullScreenIntentReady={savedModal.fullScreenIntentReady}
          onClose={() => {
            setSavedModal(null);
            if (selected) navigation.goBack();
            else replaceAppRoute(navigation, "/");
          }}
        />
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  readinessCard: {
    marginBottom: 24,
    borderRadius: 22,
    backgroundColor: "rgba(255,249,242,0.96)",
    borderWidth: 1,
    borderColor: "#F0DCCB",
    overflow: "hidden",
  },
  readinessTitle: { color: C.ink, fontSize: 17, fontWeight: "800" },
  readinessTitleSmall: { fontSize: 15 },
  readinessSummary: {
    minHeight: 74,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  readinessSummaryIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FBE6D8",
  },
  readinessSummaryIconReady: { backgroundColor: C.greenDark },
  readinessSummaryCopy: { flex: 1, marginHorizontal: 12, minWidth: 0 },
  readinessSummaryText: { color: "#6B574B", fontSize: 12, lineHeight: 17, marginTop: 2 },
  readinessDetails: { paddingHorizontal: 16, paddingBottom: 14 },
  reliabilitySection: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#E8D6C8" },
  reliabilitySummary: {
    minHeight: 58,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  testAlarmRow: {
    minHeight: 50,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E8D6C8",
  },
  readinessIntro: { color: "#6B574B", fontSize: 12, lineHeight: 18, marginBottom: 10 },
  readinessWarning: {
    color: "#8B451D",
    fontSize: 12.5,
    lineHeight: 19,
    fontWeight: "700",
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#FCE8D8",
  },
  saveError: {
    color: "#9C2F20",
    fontSize: 12.5,
    lineHeight: 19,
    fontWeight: "700",
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#FBE3DF",
  },
  readinessRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E8D6C8",
    paddingVertical: 8,
  },
  readinessRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  readinessStatus: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: "#B99E8D",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  readinessStatusReady: { backgroundColor: C.greenDark, borderColor: C.greenDark },
  readinessTextGroup: {
    marginLeft: 10,
    flex: 1,
    minWidth: 0,
  },
  readinessLabel: {
    color: C.ink,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
  },
  readinessSubStatus: {
    color: "#9C5430",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 1,
  },
  readinessSubStatusReady: {
    color: C.greenDark,
  },
  settingsButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "rgba(235, 120, 60, 0.08)",
    flexShrink: 0,
  },
  settingsButtonText: { color: C.saffron, fontSize: 12, fontWeight: "800" },
  confirmOem: { alignSelf: "flex-start", marginTop: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12, backgroundColor: "#FDE8D8" },
  confirmOemText: { color: "#7C4B2C", fontSize: 12, fontWeight: "800" },
  oemTitle: { color: C.ink, fontSize: 13, fontWeight: "900", marginTop: 14, marginBottom: 2 },
  readinessFootnote: { color: "#7C675B", fontSize: 10.5, lineHeight: 15, marginTop: 10 },
  loadingState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 14,
  },
  loadingActions: {
    width: "100%",
    maxWidth: 420,
    gap: 10,
  },
  pageWrap: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },
  header: {
    minHeight: 64,
    paddingVertical: 6,
    marginHorizontal: -4,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    height: 44,
    width: 44,
    flexShrink: 0,
    marginLeft: -8,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  logoContainer: {
    width: 42,
    height: 42,
    flexShrink: 0,
    borderRadius: 21,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    shadowColor: C.saffron,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 21,
    resizeMode: "cover",
  },
  headerTitle: {
    flex: 1,
    minWidth: 0,
    marginLeft: 14,
    fontSize: 25,
    lineHeight: 33,
    fontWeight: "800",
    letterSpacing: -0.8,
  },
  headerTitleSmall: {
    fontSize: 21,
    lineHeight: 28,
    marginLeft: 10,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
  sectionTop: {
    marginTop: 2,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },
  sectionIcon: {
    width: 40,
    height: 40,
    flexShrink: 0,
    borderRadius: 20,
    marginRight: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.sand,
  },
  sectionIconSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 8,
  },
  mainTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
  mainTitleSmall: {
    fontSize: 22,
    lineHeight: 29,
  },
  buttonDisabled: { opacity: 0.55 },
  timeCard: {
    minHeight: 236,
    borderRadius: 28,
    marginBottom: 24,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    alignItems: "center",
    overflow: "hidden",
    backgroundColor: "rgba(255, 252, 248, 0.98)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(216, 144, 64, 0.35)",
    borderBottomWidth: 3,
    shadowColor: "#8C4010",
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  timeCardSmall: {
    minHeight: 206,
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 14,
    borderRadius: 22,
  },
  windowTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  windowText: {
    fontSize: 15,
    lineHeight: 22,
    color: C.inkSoft,
    fontWeight: "500",
  },
  timePicker: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    rowGap: 10,
  },
  colon: {
    marginHorizontal: 4,
    fontSize: 44,
    lineHeight: 52,
    color: "rgba(168,71,12,0.67)",
    fontWeight: "300",
    alignSelf: "center",
  },
  colonSmall: {
    fontSize: 34,
    lineHeight: 42,
    marginHorizontal: 1,
  },
  meridiemTrack: {
    marginLeft: 10,
    padding: 4,
    borderRadius: 24,
    backgroundColor: "rgba(255,248,245,0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.8)",
  },
  meridiemTrackSmall: {
    marginLeft: 6,
    padding: 3,
  },
  meridiemButton: {
    minWidth: 48,
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  meridiemButtonSmall: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 20,
  },
  meridiemActive: {
    backgroundColor: C.primary,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.6)",
    borderTopColor: "#FFFFFF",
    shadowColor: C.primary,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  meridiemText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "900",
    letterSpacing: 0.6,
    color: C.muted,
  },
  meridiemTextSmall: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.2,
  },
  meridiemActiveText: {
    color: C.white,
  },
  countdownBadge: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "100%",
    gap: 7,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "rgba(235, 120, 60, 0.09)",
    borderWidth: 1,
    borderColor: "rgba(235, 120, 60, 0.18)",
  },
  countdownText: {
    color: "#9C4215",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    letterSpacing: 0.2,
    flexShrink: 1,
    textAlign: "center",
  },
  countdownTextSmall: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  recurrenceHeader: {
    marginBottom: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  label: {
    fontSize: 19,
    lineHeight: 26,
    fontWeight: "800",
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  labelSmall: {
    fontSize: 17,
    lineHeight: 23,
  },
  recurrenceValue: {
    color: C.primary,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    flexShrink: 1,
  },
  recurrenceValueSmall: {
    fontSize: 13,
    lineHeight: 18,
  },
  weekRow: {
    marginBottom: 24,
    flexDirection: "row",
    flexWrap: 'wrap',
    justifyContent: "center",
    alignItems: "center",
    rowGap: 10,
    columnGap: 8,
  },
  dayChip: {
    minWidth: 46,
    minHeight: 48,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FCEADD",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.9)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(180, 120, 80, 0.25)",
    borderBottomWidth: 2,
    shadowColor: "#8C4010",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  daySelected: {
    backgroundColor: C.primary,
    borderColor: "rgba(255, 255, 255, 0.9)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(140, 45, 5, 0.45)",
    borderBottomWidth: 3,
    shadowColor: C.primary,
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
  },
  dayPressed: {
    transform: [{ scale: 0.93 }],
  },
  dayText: {
    color: C.inkSoft,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "900",
  },
  dayTextSmall: {
    fontSize: 13,
    lineHeight: 18,
  },
  dayTextSelected: {
    color: C.white,
  },
  modeHeader: {
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modeHeaderLeft: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  caption: {
    marginTop: 3,
    color: C.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  captionSmall: {
    fontSize: 12,
    lineHeight: 17,
  },
  modeList: {
    gap: 12,
    marginBottom: 24,
  },
  modeCard: {
    minHeight: 100,
    borderRadius: 26,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.9)",
    borderTopColor: "#FFFFFF",
  },
  modeCardSmall: {
    minHeight: 88,
    padding: 12,
    borderRadius: 20,
  },
  modeCardActive: {
    backgroundColor: "#FDE4D5",
    borderBottomColor: "rgba(195, 100, 45, 0.35)",
    borderBottomWidth: 3,
    shadowColor: "#C97544",
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  modeCardRest: {
    backgroundColor: "#FFF0E8",
    borderBottomColor: "rgba(215, 170, 140, 0.25)",
    borderBottomWidth: 2,
    shadowColor: "#8C4010",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  modeIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.9)",
  },
  modeIconSmall: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  modeIconActive: {
    backgroundColor: C.saffron,
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(120, 35, 0, 0.4)",
    borderBottomWidth: 2,
    shadowColor: C.saffron,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
  },
  modeIconRest: {
    backgroundColor: "#F8DFCA",
  },
  modeBody: {
    flex: 1,
    paddingRight: 8,
    minWidth: 0,
  },
  modeTitleLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  modeTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "900",
    letterSpacing: 0.1,
  },
  modeTitleSmall: {
    fontSize: 15,
    lineHeight: 19,
  },
  activePill: {
    paddingHorizontal: 10,
    height: 23,
    borderRadius: 12,
    justifyContent: "center",
    backgroundColor: "#FFD8CA",
  },
  activePillText: {
    color: C.ink,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  modeDescription: {
    marginTop: 4,
    color: C.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  modeDescriptionSmall: {
    fontSize: 12,
    lineHeight: 17,
  },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#FBE6D8",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.8)",
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#D6BAAA",
  },
  radioActive: {
    backgroundColor: C.primary,
    borderColor: "rgba(255, 255, 255, 0.9)",
    borderTopColor: "#FFFFFF",
    shadowColor: C.primary,
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  primaryButton: {
    minHeight: 62,
    borderRadius: 31,
    marginBottom: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: C.primary,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.9)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(140, 45, 5, 0.45)",
    borderBottomWidth: 3,
    shadowColor: C.primary,
    shadowOpacity: 0.32,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  primaryButtonSmall: {
    minHeight: 54,
    borderRadius: 27,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  primaryPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.92,
  },
  primaryText: {
    color: C.white,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "900",
    letterSpacing: 0.1,
    flexShrink: 1,
    textAlign: "center",
  },
  primaryTextSmall: {
    fontSize: 15,
    lineHeight: 20,
  },
});
