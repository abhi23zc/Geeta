import { configTime, listAlarms } from '@/services/alarm';
import { track } from '@/analytics/events';
import { useJaap } from '@/features/jaap/provider';
import { useHoroscope } from '@/features/horoscope/provider';
import { todayTarget } from '@/features/jaap/model';
import { dayKey } from '@/features/progress/model';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useGitaProgress } from './gita-store';
import { useTasks } from './tasks-store';
import { useRitual } from './ritual-store';
import { useContent } from './content-store';
import { localDateKey } from '@/data/gita-verses';
import { parseProgress, QUIZ_STORAGE_KEY } from '@/features/quiz/storage';
import { onNotificationScheduleChanged, syncEngagementNotifications } from '@/services/engagement-notifications';

import { createReminderTapQueue, deferOwnerNavigation, reminderDestination } from '@/services/owner-opening';
import { nativeTaskReminders } from '@/services/native-task-reminders';
import { useReminderPreferences } from '@/services/reminder-preferences';
import * as Network from 'expo-network';
import { useLanguage } from '@/i18n/provider';
import { useOnboarding } from '@/features/onboarding/provider';
import { needsIntroduction } from '@/features/onboarding/model';
import { useAlarmPresentation } from '@/navigation/alarm-presentation';
import { getAlarmPresentationState } from '@/services/alarm';
import { subscribeUpdateGate, updateGateVisible } from '@/features/app-updates/visibility';
import { DESTINATIONS, parseOwnerPayload } from '../../shared/notifications';
import { cacheOwnerDeviceToken, configureOwnerChannels, handleOwnerOpening, hydrateOwnerNotifications, onOwnerStatus, ownerPresentationEnabled, ownerStatus, peekOwnerDestination, syncOwnerRegistration, takeOwnerDestination } from '@/services/owner-notifications';

// A task or practice reminder must remain visible when the app happens to be open;
// otherwise a user can miss the exact moment they are actively testing.
if (Platform.OS !== 'web') Notifications.setNotificationHandler({ handleNotification: async notification => {
  const payload = parseOwnerPayload(notification.request.content.data);
  const owner = !!payload || notification.request.content.data?.kind === 'owner-announcement';
  const task = !owner && notification.request.content.data?.kind === 'task-reminder';
  const widget = notification.request.content.data?.kind === 'widget-invitation';
  const visible = widget && AppState.currentState === 'active' ? false : !owner || !!payload && ownerPresentationEnabled();
  return { shouldShowBanner: visible, shouldShowList: visible, shouldPlaySound: visible && (owner || notification.request.content.sound != null), ...(task ? { priority: Notifications.AndroidNotificationPriority.HIGH } : {}), shouldSetBadge: false };
} });

export function NotificationProvider({ children }: React.PropsWithChildren) {
  const gita = useGitaProgress(), tasks = useTasks(), ritual = useRitual();
  const jaap = useJaap();
  const horoscope = useHoroscope();
  const jaapTarget = todayTarget(jaap.state, dayKey(new Date(), jaap.timezone));
  const jaapCompleted = jaapTarget.count >= jaapTarget.target;
  const content = useContent(), { language } = useLanguage(), onboarding = useOnboarding(), alarm = useAlarmPresentation();
  const [owner, updateOwner] = useState(ownerStatus), [routingTick, setRoutingTick] = useState(0);
  const preferences = useReminderPreferences();
  const latestJaap = useRef(jaap.state);
  useEffect(() => { latestJaap.current = jaap.state; }, [jaap.state]);
  useEffect(() => onOwnerStatus(() => { updateOwner(ownerStatus()); setRoutingTick(n => n + 1); }), []);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    const sync = async (refreshToken = true) => {
      const quiz = parseProgress(await AsyncStorage.getItem(QUIZ_STORAGE_KEY));
      const engagement = gita.ready && content.ready ? { practiceDate: [...gita.completedDates].sort().at(-1) ?? null, quizDate: quiz.history.map(r => r.date).sort().at(-1) ?? null, streak: gita.streak, hasSaved: content.snapshot.saved.length > 0 } : null;
      if (active) await syncOwnerRegistration(language, engagement, refreshToken);
    };
    const queue = (refreshToken = true) => {
      if (!active) return;
      clearTimeout(timer);
      timer = setTimeout(() => { void sync(refreshToken).catch(() => undefined); }, 750);
    };
    void hydrateOwnerNotifications().then(configureOwnerChannels).then(() => queue()).catch(() => undefined);
    const foreground = AppState.addEventListener('change', state => { if (state === 'active') queue(); });
    const network = Network.addNetworkStateListener(state => { if (state.isConnected) queue(); });
    const token = Notifications.addPushTokenListener(native => { void cacheOwnerDeviceToken(native).then(changed => { if (changed) queue(false); }).catch(() => undefined); });
    const changed = onNotificationScheduleChanged(() => queue());
    const retry = setInterval(() => { if (AppState.currentState === 'active') queue(); }, 60000);
    return () => { active = false; clearTimeout(timer); clearInterval(retry); foreground.remove(); network.remove(); token.remove(); changed(); };
  }, [language, gita.ready, gita.completedDates, gita.streak, content.ready, content.snapshot.saved.length, owner.enabled]);
  useEffect(() => {
    if (Platform.OS === 'web' || !preferences) return;
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let revision = 0;
    const sync = async () => {
      const request = ++revision;
      if (!gita.ready || !tasks.ready || !ritual.alarmReady || !jaap.ready) return;
      const quiz = parseProgress(await AsyncStorage.getItem(QUIZ_STORAGE_KEY));
      const alarms = await listAlarms();
      if (!active || request !== revision) return;
      const today = localDateKey();
      const jaapGoal = todayTarget(latestJaap.current, dayKey(new Date(), jaap.timezone));
      await syncEngagementNotifications({
        practiceCompleted: gita.completedDates.has(today),
        quizCompleted: quiz.history.some(round => round.date === today),
        hasSavedTeaching: content.snapshot.saved.length > 0,
        tasks: tasks.tasks.map(task => ({ ...task, completedDates: tasks.completions?.[task.id] })),
        scheduledAlarms: alarms?.filter(alarm => alarm.enabled && alarm.scheduleStatus === 'scheduled').map(alarm => ({ time: configTime(alarm), days: alarm.weekdays })),
        alarmEnabled: ritual.alarmEnabled, alarmTime: ritual.alarmTime, alarmDays: ritual.alarmDays,
        preferences, language, horoscopeSign: horoscope.selectedSign, active: AppState.currentState === 'active',
        jaap: { enabled: jaap.state.preferences.reminderEnabled, minutes: jaap.state.preferences.reminderMinutes,
          completed: jaapGoal.count >= jaapGoal.target, language },
      });
    };
    const refresh = () => {
      clearTimeout(retry);
      void sync().catch(() => {
        if (active && AppState.currentState === 'active') {
          clearTimeout(retry);
          retry = setTimeout(refresh, 30000);
        }
      });
    };
    refresh();
    const app = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    const changed = onNotificationScheduleChanged(refresh);
    return () => { active = false; clearTimeout(retry); app.remove(); changed(); };
  }, [gita.ready, gita.completedDates, tasks.ready, tasks.tasks, tasks.completions, ritual.alarmReady,
    ritual.alarmEnabled, ritual.alarmTime, ritual.alarmDays, content.snapshot.saved.length,
    jaap.ready, jaap.state.preferences.reminderEnabled, jaap.state.preferences.reminderMinutes,
    jaapCompleted, jaap.timezone, language, horoscope.selectedSign, preferences]);

  const [reminderTaps] = useState(createReminderTapQueue);
  const routedOwner = useRef<string | undefined>(undefined);
  const acknowledgingOwner = useRef<string | undefined>(undefined);
  const enqueue = useCallback((id: string, url: string, expoId?: string) => {
    if (reminderTaps.enqueue(id, url, expoId)) setRoutingTick(n => n + 1);
  }, [reminderTaps]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const presented = getAlarmPresentationState();
    const blocked = deferOwnerNavigation(
      !!onboarding.record && !needsIntroduction(onboarding.record),
      alarm.active || alarm.loading || presented.active || presented.loading || updateGateVisible(),
      AppState.currentState === 'active',
    );

    for (const tap of reminderTaps.drain(!blocked)) {
      track('notification_opened', { feature: tap.url === '/' ? 'home' : tap.url.slice(1) });
      router.push(tap.url as never);
      if (tap.expoId && Notifications.getLastNotificationResponse()?.notification.request.identifier === tap.expoId) {
        void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
      }
    }
    if (blocked) return;
    const announcement = peekOwnerDestination();
    if (!announcement || acknowledgingOwner.current === announcement.id) return;
    if (routedOwner.current !== announcement.id) {
      routedOwner.current = announcement.id;
      track('notification_opened', { feature: announcement.destination });
      router.push(DESTINATIONS[announcement.destination] as never);
    }
    acknowledgingOwner.current = announcement.id;
    void takeOwnerDestination(announcement.id).then(() => {
      acknowledgingOwner.current = undefined;
      setRoutingTick(n => n + 1);
    }).catch(() => { acknowledgingOwner.current = undefined; });
  }, [alarm.active, alarm.loading, onboarding.record, reminderTaps, routingTick]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const wakeRouter = () => setRoutingTick(n => n + 1);
    const open = (response: Notifications.NotificationResponse) => {
      const request = response.notification.request;
      const data = request.content.data;
      const payload = parseOwnerPayload(data);
      if (payload) {
        void handleOwnerOpening(payload).then(() => {
          if (Notifications.getLastNotificationResponse()?.notification.request.identifier === request.identifier) {
            return Notifications.clearLastNotificationResponseAsync();
          }
        }).catch(() => undefined);
        return;
      }
      const url = reminderDestination(data);
      if (url) enqueue('expo:' + request.identifier, url, request.identifier);
    };
    const readNativeTap = () => {
      void nativeTaskReminders?.takeTaskReminderTap?.().then(id => {
        if (id?.startsWith('aarambh-task://reminder/')) enqueue('native:' + id, '/today');
      }).catch(() => undefined);
    };
    const native = nativeTaskReminders?.takeTaskReminderTap
      ? nativeTaskReminders.addListener('taskReminderTapped', readNativeTap) : undefined;
    readNativeTap();
    const latest = Notifications.getLastNotificationResponse();
    if (latest) open(latest);
    const response = Notifications.addNotificationResponseReceivedListener(open);
    const update = subscribeUpdateGate(wakeRouter);
    const foreground = AppState.addEventListener('change', state => {
      if (state === 'active') { readNativeTap(); wakeRouter(); }
    });
    return () => { response.remove(); native?.remove(); update(); foreground.remove(); };
  }, [enqueue]);
  return <>{children}</>;
}
