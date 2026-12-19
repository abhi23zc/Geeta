import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as Notifications from 'expo-notifications';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState, useSyncExternalStore } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import { ArrowRight, LayoutGrid } from 'lucide-react-native';
import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';
import { useOnboarding } from '@/features/onboarding/provider';
import { needsIntroduction } from '@/features/onboarding/model';
import { useAlarmPresentation } from '@/navigation/alarm-presentation';

import { subscribeUpdateGate, updateGateVisible } from '@/features/app-updates/visibility';

import { shouldShowWidgetInvitation, widgetNotificationAt, widgetSnoozeUntil } from './invitation-timing';

import { loadReminderPreferences, useReminderPreferences } from '@/services/reminder-preferences';

const REMINDER_ID = 'aarambh-widget-invitation-v3';
const LEGACY_REMINDER_IDS = ['aarambh-widget-invitation-v1', 'aarambh-widget-invitation-v2'];
const KEY = 'geeta:widget-invitation-v1';
const CHANNEL = 'widget-tips-v3';
const bridge = Platform.OS === 'android' ? requireOptionalNativeModule<{ getHomeWidgets?: () => Promise<string[]> }>('MorningAlarm') : null;
type State = { started: number; snoozeUntil?: number; dismissed?: boolean; notificationId?: string; scheduledAt?: number; notified?: boolean };
let pending: Promise<unknown> = Promise.resolve();
function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const next = pending.catch(() => undefined).then(operation);
  pending = next;
  return next;
}

async function cancelReminder(id?: string) {
  const ids = new Set([REMINDER_ID, ...LEGACY_REMINDER_IDS, id ?? REMINDER_ID]);
  for (const request of await Notifications.getAllScheduledNotificationsAsync()) {
    if (ids.has(request.identifier)) await Notifications.cancelScheduledNotificationAsync(request.identifier);
  }
}

async function recordWidgetPlacement(state: State) {
  const next = { ...state, dismissed: true, notified: true };
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  await cancelReminder(state.notificationId);
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...next, notificationId: undefined }));
}

export function stopWidgetInvitationAfterPlacement() {
  return serialize(async () => {
    const raw = await AsyncStorage.getItem(KEY);
    await recordWidgetPlacement(raw ? JSON.parse(raw) : { started: Date.now() });
  });
}

export function cancelWidgetTipNotification() {
  if (Platform.OS !== 'android') return Promise.resolve();
  return serialize(async () => {
    const raw = await AsyncStorage.getItem(KEY);
    const state: State | null = raw ? JSON.parse(raw) : null;
    await cancelReminder(state?.notificationId);
    if (state?.notificationId) {
      const attempted = state.notified || (state.scheduledAt !== undefined && state.scheduledAt <= Date.now());
      await AsyncStorage.setItem(KEY, JSON.stringify({
        ...state, notified: attempted, notificationId: undefined, scheduledAt: undefined,
      }));
    }
  });
}

export function WidgetInvitation() {
  const { record } = useOnboarding();
  const preferences = useReminderPreferences();
  const alarm = useAlarmPresentation();
  const { language } = useLanguage();
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const words = language === 'hi'
    ? ['अपनी साधना साथ रखें', 'श्लोक और प्रगति अपनी होम स्क्रीन पर देखें।', 'विजेट देखें', 'बाद में', 'फिर न दिखाएँ', 'विजेट सुझाव']
    : language === 'hinglish'
      ? ['Apni sadhana paas rakhein', 'Shloka aur progress apni home screen par dekhein.', 'Widgets dekhein', 'Baad mein', 'Phir mat dikhayein', 'Widget tips']
      : ['Keep your practice close', 'See your shloka and progress on your home screen.', 'Explore widgets', 'Maybe later', 'Don’t show again', 'Widget tips'];
  const updating = useSyncExternalStore(subscribeUpdateGate, updateGateVisible);
  const eligible = !updating && !!record && !needsIntroduction(record) && !alarm.active && !alarm.loading;
  const [title, description, , , , channelName] = words;
  const refresh = useCallback(() => serialize(async () => {
    if (!eligible || !bridge?.getHomeWidgets || !(await loadReminderPreferences()).widgets) return;
    const raw = await AsyncStorage.getItem(KEY);
    let state: State = raw ? JSON.parse(raw) : { started: Date.now() };
    if (!raw) await AsyncStorage.setItem(KEY, JSON.stringify(state));
    const placed = await bridge.getHomeWidgets();
    if (placed.length && !state.dismissed) {
      state = { ...state, dismissed: true, notified: true };
      await AsyncStorage.setItem(KEY, JSON.stringify(state));
    }
    setVisible(shouldShowWidgetInvitation(state, Date.now()));
    if (state.dismissed || state.snoozeUntil) {
      await cancelReminder(state.notificationId);
      if (state.notificationId) await AsyncStorage.setItem(KEY, JSON.stringify({ ...state, notificationId: undefined }));
      return;
    }
    if (state.notified) return;
    const now = Date.now();
    if (state.notificationId && LEGACY_REMINDER_IDS.includes(state.notificationId) && (state.scheduledAt ?? 0) > now) {
      await cancelReminder(state.notificationId);
    }
    const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).some(request => request.identifier === REMINDER_ID);
    if (scheduled) return;
    if (state.scheduledAt !== undefined && state.scheduledAt <= now) {
      await AsyncStorage.setItem(KEY, JSON.stringify({ ...state, notificationId: undefined, notified: true }));
      return;
    }
    const at = widgetNotificationAt(state.started, now);
    if (at === null || !(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: channelName, importance: Notifications.AndroidImportance.DEFAULT, sound: 'task_flute.mp3' });
    // Persist timing before the native call so a restart can distinguish pending and elapsed requests.
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...state, notificationId: REMINDER_ID, scheduledAt: at }));
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: REMINDER_ID,
        content: { title, body: description, data: { url: '/widgets', kind: 'widget-invitation' }, sound: 'task_flute.mp3' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: CHANNEL },
      });
    } catch (error) {
      await AsyncStorage.setItem(KEY, JSON.stringify(state));
      throw error;
    }
  }), [eligible, title, description, channelName]);
  useFocusEffect(useCallback(() => {
    if (preferences?.widgets === false) {
      void cancelWidgetTipNotification().catch(() => undefined);
      return;
    }
    if (!eligible || !preferences) return;
    if (AppState.currentState === 'active') void refresh().catch(() => undefined);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void refresh().catch(() => undefined); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh().catch(() => undefined); }, 60000);
    return () => { listener.remove(); clearInterval(timer); };
  }, [eligible, preferences, refresh]));
  const dismiss = (permanent: boolean) => serialize(async () => {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return;
    const state = JSON.parse(raw) as State;
    const next = { ...state, dismissed: permanent || state.dismissed, snoozeUntil: permanent ? undefined : widgetSnoozeUntil(Date.now()), notified: true };
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    setVisible(false);
    await cancelReminder(state.notificationId);
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...next, notificationId: undefined }));
  });
  if (!eligible || !preferences?.widgets || !visible) return null;
  const eyebrow =
    language === 'hi'
      ? 'फ़ोन विजेट'
      : language === 'hinglish'
        ? 'PHONE WIDGETS'
        : 'HOME WIDGETS';
  return (
    <View style={s.card}>
      <View style={s.headerRow}>
        <View style={s.medallion}>
          <LayoutGrid size={22} color={C.primary} strokeWidth={2.1} />
        </View>
        <View style={s.infoCol}>
          <TextR style={s.eyebrow}>{eyebrow}</TextR>
          <TextR style={s.title}>{words[0]}</TextR>
          <TextR style={s.subtitle}>{words[1]}</TextR>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/widgets')}
        style={({ pressed }) => [
          s.primaryBtn,
          { transform: [{ scale: pressed ? 0.985 : 1 }], opacity: pressed ? 0.92 : 1 },
        ]}
      >
        <TextR style={s.primaryBtnText}>{words[2]}</TextR>
        <ArrowRight size={16} color="#FFFFFF" strokeWidth={2.4} style={s.noShrink} />
      </Pressable>

      <View style={s.divider} />

      <View style={s.secondaryRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void dismiss(false).catch(() => undefined);
          }}
          style={({ pressed }) => [s.secondaryBtn, pressed && { opacity: 0.65 }]}
        >
          <TextR style={s.secondaryText}>{words[3]}</TextR>
        </Pressable>
        <View style={s.dot} />
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void dismiss(true).catch(() => undefined);
          }}
          style={({ pressed }) => [s.secondaryBtn, pressed && { opacity: 0.65 }]}
        >
          <TextR style={s.dismissText}>{words[4]}</TextR>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  noShrink: {
    flexShrink: 0,
  },
  card: {
    backgroundColor: '#FFF9F3',
    borderRadius: 24,
    marginBottom: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#F3DFCF',
    borderBottomColor: '#DFBFA8',
    borderBottomWidth: 3,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  medallion: {
    width: 52,
    height: 52,
    flexShrink: 0,
    borderRadius: 26,
    backgroundColor: '#FEE6D2',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  eyebrow: {
    fontSize: 10.5,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 1,
    color: C.saffron,
  },
  title: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '700',
    color: C.ink,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    color: C.muted,
  },
  primaryBtn: {
    backgroundColor: C.primary,
    borderRadius: 999,
    minHeight: 46,
    paddingVertical: 11,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: '#F3E5D8',
  },
  secondaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    rowGap: 6,
    columnGap: 12,
  },
  secondaryBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    minHeight: 36,
    maxWidth: '100%',
    justifyContent: 'center',
  },
  secondaryText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    color: C.muted,
    textAlign: 'center',
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#D6BBAE',
  },
  dismissText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
    color: '#9C8272',
    textAlign: 'center',
  },
});
