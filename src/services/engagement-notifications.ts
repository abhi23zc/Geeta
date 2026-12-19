import { getTranslationLanguage, translate } from '@/i18n/translations';
import type { AppLanguage } from '@/i18n/model';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { AlarmDayId } from './alarm';
import type { ReminderPreferences } from './reminder-preferences';
import { nativeTaskReminders, setNativeTaskReminders } from './native-task-reminders';
import { getZodiacSignMeta, type ZodiacSignId } from '@/features/horoscope/model';

export const JAAP_CHANNEL = 'jaap-reminders-v3';
export const PRACTICE_CHANNEL = 'daily-practice-v3';
export const QUIZ_CHANNEL = 'daily-quiz-v3';
export const HOROSCOPE_CHANNEL = 'daily-horoscope-v3';
// A new ID migrates installations whose original task channel was silent.
export const TASK_CHANNEL = 'personal-tasks-v5';
const TASK_SOUND = Platform.OS === 'ios' ? 'task_flute_ios.caf' : 'task_flute.mp3';
export const PROGRESS_CHANNEL = 'progress-reminders-v3';
const IDS_KEY = 'geeta:notification-ids-v1';
const LAST_OPEN_KEY = 'geeta:last-opened-v1';
const PREFIX = 'aarambh-reminder:';
const DAYS: AlarmDayId[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const RETURN_OFFSETS = [3, 6, 9, 12, 16, 21, 28];

export type ReminderTask = {
  id: string;
  title: string;
  timeMinutes?: number;
  recurrence: 'daily' | 'once';
  done: boolean;
  reminderEnabled?: boolean;
  startDate?: string;
  completedDates?: string[];
};
export type NotificationSnapshot = {
  practiceCompleted: boolean;
  quizCompleted: boolean;
  hasSavedTeaching: boolean;
  tasks: ReminderTask[];
  scheduledAlarms?: { time: string; days: readonly AlarmDayId[] }[];
  alarmEnabled: boolean;
  alarmTime: string;
  alarmDays?: readonly AlarmDayId[];
  language?: AppLanguage;
  horoscopeSign?: ZodiacSignId | null;
  preferences: ReminderPreferences;
  active: boolean;
  jaap?: { enabled: boolean; minutes: number; completed: boolean; language: AppLanguage };
};

const listeners = new Set<() => void>();
export function notificationScheduleChanged() { listeners.forEach(listener => listener()); }
export function onNotificationScheduleChanged(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); }

function dateAt(base: Date, days: number, minutes: number) {
  const date = new Date(base);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + days);
  date.setHours(Math.floor(minutes / 60), minutes % 60);
  return date;
}

function dayKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function dateFromKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function inAlarmQuietWindow(date: Date, snapshot: NotificationSnapshot) {
  const alarms = snapshot.scheduledAlarms ?? (snapshot.alarmEnabled ? [{ time: snapshot.alarmTime, days: snapshot.alarmDays }] : []);
  return alarms.some(schedule => [-1, 0, 1].some(offset => {
    const [hour, minute] = schedule.time.split(':').map(Number);
    const alarm = dateAt(date, offset, hour * 60 + minute);
    if (schedule.days && !schedule.days.includes(DAYS[alarm.getDay()])) return false;
    const difference = date.getTime() - alarm.getTime();
    return difference >= -60 * 60_000 && difference <= 90 * 60_000;
  }));
}
function notification(title: string, body: string, url: string, channelId: string) {
  const task = channelId === TASK_CHANNEL;
  const jaap = channelId === JAAP_CHANNEL;
  return { title, body, sound: TASK_SOUND, data: { url, ...(task ? { kind: 'task-reminder' } : {}), ...(jaap ? { kind: 'jaap-reminder' } : {}) }, ...(task ? { priority: Notifications.AndroidNotificationPriority.HIGH } : {}), ...(Platform.OS === 'android' ? { channelId } : {}) };
}

export async function configureEngagementNotifications(language = getTranslationLanguage()) {
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.setNotificationChannelAsync(JAAP_CHANNEL, { name: translate('Jaap reminders', undefined, language), importance: Notifications.AndroidImportance.DEFAULT, sound: TASK_SOUND }),
    Notifications.setNotificationChannelAsync(PRACTICE_CHANNEL, { name: translate('Daily practice reminders', undefined, language), importance: Notifications.AndroidImportance.DEFAULT, sound: TASK_SOUND }),
    Notifications.setNotificationChannelAsync(QUIZ_CHANNEL, { name: translate('Quiz reminders', undefined, language), importance: Notifications.AndroidImportance.DEFAULT, sound: TASK_SOUND }),
    Notifications.setNotificationChannelAsync(HOROSCOPE_CHANNEL, { name: translate('Daily Rashifal', undefined, language), importance: Notifications.AndroidImportance.DEFAULT, sound: TASK_SOUND }),
    Notifications.setNotificationChannelAsync(TASK_CHANNEL, { name: translate('Task reminders', undefined, language), importance: Notifications.AndroidImportance.HIGH, sound: TASK_SOUND, enableVibrate: true, vibrationPattern: [0, 2000], lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE, bypassDnd: false }),
    Notifications.setNotificationChannelAsync(PROGRESS_CHANNEL, { name: translate('Progress reminders', undefined, language), importance: Notifications.AndroidImportance.DEFAULT, sound: TASK_SOUND }),
  ]);
}

export async function requestEngagementNotificationPermission() {
  if (Platform.OS === 'web') return false;
  await configureEngagementNotifications();
  const current = await Notifications.getPermissionsAsync();
  return current.granted || (await Notifications.requestPermissionsAsync()).granted;
}

type Entry = { id: string; date: Date; content: ReturnType<typeof notification>; personal: boolean };

function legacyReminder(request: Notifications.NotificationRequest, tracked: Set<string>) {
  const data = request.content.data;
  if (data?.kind === 'widget-invitation') return false;
  if (tracked.has(request.identifier)) return true;
  const url = data?.url;
  if (data?.kind === 'task-reminder') return url === '/today';
  if (data?.kind === 'jaap-reminder') return url === '/jaap';
  return !!data && Object.keys(data).length === 1 &&
    (url === '/gita' || url === '/quiz' || url === '/saved' || url === '/');
}

async function reconcile(entries: Entry[], afterMigration?: () => Promise<void> | undefined) {
  let legacyIds: string[] = [];
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(IDS_KEY)) ?? '[]');
    if (Array.isArray(saved)) legacyIds = saved.filter(id => typeof id === 'string');
  } catch { /* Older untracked reminders can still be identified by their payload. */ }
  const tracked = new Set(legacyIds);
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const existing = new Map(scheduled.map(request => [request.identifier, request]));
  const upcoming = entries.filter(entry => entry.date.getTime() > Date.now())
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const desired = Platform.OS === 'ios'
    ? [...upcoming.filter(entry => entry.personal), ...upcoming.filter(entry => !entry.personal)].slice(0, 60)
    : upcoming;
  const desiredIds = new Set(desired.map(entry => entry.id));

  // Finish removing old task requests before starting the native replacements.
  for (const request of scheduled) {
    const id = request.identifier;
    if (id.startsWith(PREFIX) ? !desiredIds.has(id) : legacyReminder(request, tracked)) {
      await Notifications.cancelScheduledNotificationAsync(id);
    }
  }
  if (legacyIds.length) await AsyncStorage.removeItem(IDS_KEY);
  await afterMigration?.();

  const failures: unknown[] = [];
  for (const entry of desired) {
    if (entry.date.getTime() <= Date.now()) continue;
    const { channelId, ...content } = entry.content;
    const signature = JSON.stringify([entry.date.getTime(), channelId, content.title, content.body, content.sound, content.priority]);
    if (existing.get(entry.id)?.content.data?.reminderSignature === signature) continue;
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: entry.id,
        content: { ...content, data: { ...content.data, reminderSignature: signature } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: entry.date, channelId },
      });
    } catch (error) { failures.push(error); }
  }
  return failures;
}

let queued: NotificationSnapshot | undefined;
let synchronization: Promise<void> | undefined;

export function syncEngagementNotifications(snapshot: NotificationSnapshot) {
  queued = snapshot;
  return synchronization ??= drain().finally(() => {
    synchronization = undefined;
    if (queued) return syncEngagementNotifications(queued);
  });
}

async function drain() {
  let failure: unknown;
  while (queued) {
    const snapshot = queued;
    queued = undefined;
    try { await syncNow(snapshot); failure = undefined; }
    catch (error) { failure = error; }
  }
  if (failure) throw failure;
}

async function syncNow(snapshot: NotificationSnapshot) {
  if (Platform.OS === 'web') return;
  const now = new Date();
  const today = dayKey(now);
  const savedActivity = await AsyncStorage.getItem(LAST_OPEN_KEY);
  const legacyDate = savedActivity?.includes('T') ? new Date(savedActivity) : null;
  const previousDay = legacyDate && Number.isFinite(legacyDate.getTime()) ? dayKey(legacyDate) : savedActivity;
  const activeDay = snapshot.active || !previousDay || !/^\d{4}-\d{2}-\d{2}$/.test(previousDay) || previousDay > today
    ? today : previousDay;
  if (savedActivity !== activeDay) await AsyncStorage.setItem(LAST_OPEN_KEY, activeDay);

  const permission = await Notifications.getPermissionsAsync();
  const language = snapshot.language ?? snapshot.jaap?.language ?? 'en';
  const t = (key: Parameters<typeof translate>[0]) => translate(key, undefined, language);
  const hasNativeTasks = !!nativeTaskReminders?.setDailyTaskReminders;
  const dailyTasks = snapshot.tasks.filter(task => task.recurrence === 'daily' && task.reminderEnabled && task.timeMinutes !== undefined);
  const entries: Entry[] = [];
  const add = (kind: string, date: Date, content: Entry['content'], personal = false) => {
    entries.push({ id: PREFIX + kind + ':' + dayKey(date), date, content, personal });
  };
  const preferences = snapshot.preferences;
  await configureEngagementNotifications(language);
  if (permission.granted) {
    for (let day = 0; day < 31; day++) {
      const jaap = snapshot.jaap;
      if (jaap?.enabled && !(day === 0 && jaap.completed)) {
        const at = dateAt(now, day, jaap.minutes);
        if (!inAlarmQuietWindow(at, snapshot)) {
          add('jaap', at, notification(translate('A moment for your jaap', undefined, jaap.language),
            translate('Your mala is ready whenever you are.', undefined, jaap.language), '/jaap', JAAP_CHANNEL), true);
        }
      }
      const horoscopeAt = dateAt(now, day, 6 * 60);
      const practiceAt = dateAt(now, day, 8 * 60);
      const quizAt = dateAt(now, day, 15 * 60);
      const eveningAt = dateAt(now, day, 20 * 60 + 45);
      const practiceComplete = day === 0 && snapshot.practiceCompleted;
      if (preferences.horoscope && !inAlarmQuietWindow(horoscopeAt, snapshot)) {
        const signMeta = snapshot.horoscopeSign ? getZodiacSignMeta(snapshot.horoscopeSign) : null;
        const horoscopeTitle = signMeta
          ? translate("Today's {sign} Rashifal", { sign: signMeta.shortName[language] }, language)
          : t("Today's Rashifal");
        const horoscopeBody = signMeta
          ? t('Your daily guidance is ready. Tap to read.')
          : t('Choose your Rashi to read your daily guidance.');
        add('horoscope', horoscopeAt, notification(horoscopeTitle, horoscopeBody, '/horoscope', HOROSCOPE_CHANNEL));
      }
      if (preferences.gita && !practiceComplete && !inAlarmQuietWindow(practiceAt, snapshot)) {
        add('gita', practiceAt, notification(t("Today's Gita is ready"), t('Take a moment to read or listen.'), '/gita', PRACTICE_CHANNEL));
      }
      if (preferences.quiz && !(day === 0 && snapshot.quizCompleted) && !inAlarmQuietWindow(quizAt, snapshot)) {
        add('quiz', quizAt, notification(t("Today's quiz is ready"), t('Try a short quiz when you have time.'), '/quiz', QUIZ_CHANNEL));
      }
      if (preferences.evening && !practiceComplete && !inAlarmQuietWindow(eveningAt, snapshot)) {
        add('evening', eveningAt, notification(t("Time for today's practice"), t('Come back whenever you are ready.'), '/gita', PROGRESS_CHANNEL));
      }
      for (const task of snapshot.tasks) {
        if (!task.reminderEnabled || task.timeMinutes === undefined) continue;
        if (task.recurrence === 'once' ? day !== 0 || task.done : hasNativeTasks) continue;
        const at = dateAt(now, day, task.timeMinutes);
        const key = dayKey(at);
        if ((task.startDate && key < task.startDate) || task.completedDates?.includes(key) || (day === 0 && task.done)) continue;
        add('task:' + task.id, at, notification(task.title, t("It's time for your task."), '/today', TASK_CHANNEL), true);
      }
      const savedAt = dateAt(now, day, 18 * 60 + 30);
      if (preferences.saved && snapshot.hasSavedTeaching && savedAt.getDay() === 1) {
        add('saved', savedAt, notification(t('Read a saved teaching'), t('A teaching you saved is waiting for you.'), '/saved', PROGRESS_CHANNEL));
      }
    }
    if (preferences.returnToPractice) {
      for (const offset of RETURN_OFFSETS) {
        add('return', dateAt(dateFromKey(activeDay), offset, 18 * 60 + 30),
          notification(t('Your daily practice'), t('Come back whenever you are ready.'), '/', PROGRESS_CHANNEL));
      }
    }
  }
  const failures = await reconcile(entries, hasNativeTasks ? () => {
    // Keep the native snapshot even while permission is off so task edits remain authoritative.
    return setNativeTaskReminders(dailyTasks.map(task => ({
      id: task.id, title: task.title, minutes: task.timeMinutes!, startDate: task.startDate,
      completedDates: task.completedDates ?? (task.done ? [today] : []),
    })), t("It's time for your task."));
  } : undefined);
  if (failures.length) throw new AggregateError(failures, 'Some reminders could not be scheduled.');
}
