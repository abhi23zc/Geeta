import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { parseOwnerPayload } from '../shared/notifications.ts';
import { translate } from '../src/i18n/translations.ts';

// Exercise the actual services with native/storage boundaries replaced.
function load(path, dependencies, DateClass = Date) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } });
  const exports = {};
  vm.runInNewContext(outputText, { exports, require: name => dependencies[name] ?? {}, Date: DateClass, setTimeout, clearTimeout, setInterval, clearInterval });
  return exports;
}

const preferences = { gita: true, quiz: true, horoscope: true, evening: true, saved: true, returnToPractice: true, widgets: true };

test('task reminders migrate to an audible channel and schedule through the alarm quiet period', async () => {
  const events = [], scheduled = [], channels = new Map();
  const storage = new Map([['geeta:notification-ids-v1', '["old-task"]']]);
  // Local noon, with the selected reminder 30 minutes before the morning alarm.
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [2026, 9, 11, 12, 0])); }
    static now() { return new FixedDate().getTime(); }
  }
  const notifications = {
    AndroidImportance: { DEFAULT: 3, HIGH: 4, LOW: 2 },
    AndroidNotificationPriority: { HIGH: 'high' },
    AndroidNotificationVisibility: { PRIVATE: 0 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    getPermissionsAsync: async () => ({ granted: true }),
    setNotificationChannelAsync: async (id, config) => { events.push('channel'); channels.set(id, config); },
    getAllScheduledNotificationsAsync: async () => [{ identifier: 'old-task', content: { data: {} } }],
    cancelScheduledNotificationAsync: async id => { events.push(`cancel:${id}`); },
    scheduleNotificationAsync: async request => { events.push('schedule'); scheduled.push(request); return `new-${scheduled.length}`; },
  };
  const service = load('../src/services/engagement-notifications.ts', {
    '@/i18n/translations': { translate },
    'expo-notifications': notifications,
    'react-native': { Platform: { OS: 'android' } },
    '@react-native-async-storage/async-storage': { getItem: async key => storage.get(key) ?? null, setItem: async (key, value) => storage.set(key, value), removeItem: async key => storage.delete(key) },
  }, FixedDate);
  await service.syncEngagementNotifications({ practiceCompleted: false, quizCompleted: false, hasSavedTeaching: false, language: 'hi', active: true, preferences, alarmEnabled: true, alarmTime: '15:00', tasks: [
    { id: 'once', title: 'One-off', recurrence: 'once', timeMinutes: 870, reminderEnabled: true, done: false },
    { id: 'daily', title: 'Daily', recurrence: 'daily', timeMinutes: 870, reminderEnabled: true, done: false },
    { id: 'done', title: 'Completed', recurrence: 'once', timeMinutes: 870, reminderEnabled: true, done: true },
    { id: 'disabled', title: 'Disabled', recurrence: 'once', timeMinutes: 870, reminderEnabled: false, done: false },
  ] });
  assert.equal(service.TASK_CHANNEL, 'personal-tasks-v5');
  const channel = channels.get(service.TASK_CHANNEL);
  assert.equal(channel.name, 'कामों के रिमाइंडर');
  assert.equal(channel.importance, 4);
  assert.equal(channel.enableVibrate, true);
  assert.deepEqual(Array.from(channel.vibrationPattern), [0, 2000]);
  assert.equal(channel.lockscreenVisibility, 0);
  assert.equal(channel.bypassDnd, false);
  assert.equal(channel.sound, 'task_flute.mp3');
  assert.ok(events.indexOf('channel') < events.indexOf('schedule'));
  assert.ok(events.indexOf('cancel:old-task') < events.indexOf('schedule'));
  const tasks = scheduled.filter(request => request.content.data.kind === 'task-reminder');
  assert.equal(tasks.filter(request => request.content.title === 'One-off').length, 1);
  assert.equal(tasks.filter(request => request.content.title === 'Daily').length, 31);
  assert.equal(tasks.length, 32);
  for (const request of tasks) {
    assert.equal(request.content.body, 'आपके काम का समय हो गया है।');
    assert.equal(request.trigger.channelId, service.TASK_CHANNEL);
    assert.equal(request.content.sound, 'task_flute.mp3');
    assert.equal(request.content.data.url, '/today');
  }
  assert.equal(scheduled.some(request => request.content.data.url === '/quiz'), false);
  for (const id of [service.JAAP_CHANNEL, service.PRACTICE_CHANNEL, service.QUIZ_CHANNEL, service.HOROSCOPE_CHANNEL, service.PROGRESS_CHANNEL]) {
    assert.equal(channels.get(id).sound, 'task_flute.mp3');
  }
  assert.equal(storage.has('geeta:notification-ids-v1'), false);
  assert.equal(new Set(scheduled.map(request => request.identifier)).size, scheduled.length);
});

test('foreground reminders and announcements play sound while respecting owner opt-out', async () => {
  let handler, enabled = true;
  load('../src/state/notification-provider.tsx', {
    'react-native': { Platform: { OS: 'android' } },
    'expo-notifications': { setNotificationHandler: value => { handler = value; }, AndroidNotificationPriority: { HIGH: 'high' } },
    '../../shared/notifications': { parseOwnerPayload },
    '@/services/owner-notifications': { ownerPresentationEnabled: () => enabled },
  });
  const present = data => handler.handleNotification({ request: { content: { data, sound: 'default' } } });
  const task = await present({ kind: 'task-reminder', url: '/today' });
  assert.equal(task.shouldPlaySound, true);
  assert.equal(task.shouldShowBanner, true);
  assert.equal(task.shouldShowList, true);
  assert.equal((await present({ url: '/gita' })).shouldPlaySound, true);
  const owner = { kind: 'owner-announcement', version: 1, campaignId: 'c', deliveryId: 'u', destination: 'today', sound: true };
  assert.equal((await present(owner)).shouldPlaySound, true);
  assert.equal((await present({ ...owner, sound: false })).shouldPlaySound, true);
  enabled = false;
  assert.equal((await present(owner)).shouldShowBanner, false);
  assert.equal((await present({ kind: 'task-reminder', url: '/today' })).shouldPlaySound, true);
  assert.equal((await present({ kind: 'owner-announcement' })).shouldShowList, false);
});

function createScheduler({ native = false, hour = 12, minute = 0 } = {}) {
  const pending = new Map([
    ['legacy-task', { identifier: 'legacy-task', content: { data: { kind: 'task-reminder', url: '/today' } } }],
    ['widget', { identifier: 'widget', content: { data: { kind: 'widget-invitation', url: '/widgets' } } }],
  ]);
  const storage = new Map(), events = [];
  let failure;
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [2026, 9, 11, hour, minute])); }
    static now() { return new FixedDate().getTime(); }
  }
  const notifications = {
    AndroidImportance: { DEFAULT: 3, HIGH: 4, LOW: 2 },
    AndroidNotificationPriority: { HIGH: 'high' },
    AndroidNotificationVisibility: { PRIVATE: 0 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    getPermissionsAsync: async () => ({ granted: true }),
    getAllScheduledNotificationsAsync: async () => [...pending.values()],
    setNotificationChannelAsync: async () => undefined,
    cancelScheduledNotificationAsync: async id => { events.push(['cancel', id]); pending.delete(id); },
    scheduleNotificationAsync: async entry => {
      events.push(['schedule', entry.identifier]);
      if (entry.identifier === failure) { failure = undefined; throw Error('Native request failed'); }
      pending.set(entry.identifier, entry);
      return entry.identifier;
    },
  };
  const service = load('../src/services/engagement-notifications.ts', {
    '@/i18n/translations': { translate },
    'expo-notifications': notifications,
    'react-native': { Platform: { OS: 'android' } },
    './native-task-reminders': native ? {
      nativeTaskReminders: { setDailyTaskReminders() {} },
      setNativeTaskReminders: async tasks => { events.push(['native', JSON.parse(JSON.stringify(tasks))]); },
    } : {},
    '@react-native-async-storage/async-storage': {
      getItem: async key => storage.get(key) ?? null,
      setItem: async (key, value) => storage.set(key, value),
      removeItem: async key => storage.delete(key),
    },
  }, FixedDate);
  return { service, pending, events, storage, failOnce: id => { failure = id; } };
}

const completedDaily = { id: 'habit', title: 'Daily', recurrence: 'daily', timeMinutes: 1140,
  startDate: '2026-10-10', reminderEnabled: true, done: true, completedDates: ['2026-10-11'] };
const reminderSnapshot = { active: true, practiceCompleted: false, quizCompleted: false,
  hasSavedTeaching: false, tasks: [completedDaily], alarmEnabled: false, alarmTime: '06:30', preferences };

test('daily completion preserves future reminders and scheduling repairs only failed requests', async () => {
  const { service, pending, events, failOnce } = createScheduler();
  const failed = 'aarambh-reminder:task:habit:2026-10-12';
  failOnce(failed);
  await assert.rejects(service.syncEngagementNotifications(reminderSnapshot), /could not be scheduled/);
  assert.ok(!pending.has('aarambh-reminder:task:habit:2026-10-11'));
  assert.ok(pending.has('aarambh-reminder:task:habit:2026-10-13'));
  assert.ok(pending.has('widget'));
  events.length = 0;
  await service.syncEngagementNotifications(reminderSnapshot);
  assert.deepEqual(events, [['schedule', failed]]);
  assert.ok(pending.has(failed));
});

test('native migration removes legacy requests before handing off enabled daily tasks', async () => {
  const { service, pending, events } = createScheduler({ native: true });
  await service.syncEngagementNotifications(reminderSnapshot);
  const migration = events.findIndex(([action, id]) => action === 'cancel' && id === 'legacy-task');
  const native = events.findIndex(([action]) => action === 'native');
  assert.ok(migration >= 0 && migration < native);
  assert.deepEqual(events[native][1], [{ id: 'habit', title: 'Daily', minutes: 1140,
    startDate: '2026-10-10', completedDates: ['2026-10-11'] }]);
  assert.ok(![...pending.keys()].some(id => id.includes('task:habit')));
});

test('quiet window checks the selected alarm weekday across midnight', async () => {
  const { service, pending } = createScheduler({ hour: 0, minute: 0 });
  const snapshot = { ...reminderSnapshot, tasks: [], alarmEnabled: true, alarmTime: '23:45',
    alarmDays: ['sun'], jaap: { enabled: true, minutes: 45, completed: false, language: 'en' } };
  await service.syncEngagementNotifications(snapshot);
  assert.ok(pending.has('aarambh-reminder:jaap:2026-10-11'));
  assert.ok(!pending.has('aarambh-reminder:jaap:2026-10-12'));
  assert.ok(pending.has('aarambh-reminder:jaap:2026-10-13'));
  await service.syncEngagementNotifications({ ...snapshot, preferences: { ...preferences, quiz: false } });
  assert.ok(![...pending.keys()].some(id => id.includes(':quiz:')));
  assert.ok(pending.has('aarambh-reminder:gita:2026-10-11'));
});


test('each scheduled alarm suppresses its own reminder window', async () => {
  const { service, pending } = createScheduler({ hour: 0, minute: 0 });
  const snapshot = { ...reminderSnapshot, tasks: [], scheduledAlarms: [
    { time: '08:00', days: ['sun'] },
    { time: '15:00', days: ['mon'] },
  ] };
  await service.syncEngagementNotifications(snapshot);
  assert.ok(!pending.has('aarambh-reminder:gita:2026-10-11'));
  assert.ok(pending.has('aarambh-reminder:quiz:2026-10-11'));
  assert.ok(pending.has('aarambh-reminder:gita:2026-10-12'));
  assert.ok(!pending.has('aarambh-reminder:quiz:2026-10-12'));
  await service.syncEngagementNotifications({ ...snapshot, scheduledAlarms: snapshot.scheduledAlarms.slice(1) });
  assert.ok(pending.has('aarambh-reminder:gita:2026-10-11'));
  assert.ok(!pending.has('aarambh-reminder:quiz:2026-10-12'));
});

test('a background sync does not move return-to-practice dates', async () => {
  const { service, pending, storage } = createScheduler();
  storage.set('geeta:last-opened-v1', '2026-10-09');
  await service.syncEngagementNotifications({ ...reminderSnapshot, active: false, tasks: [] });
  assert.ok(pending.has('aarambh-reminder:return:2026-10-12'));
  assert.equal(storage.get('geeta:last-opened-v1'), '2026-10-09');

  await service.syncEngagementNotifications({ ...reminderSnapshot, active: true, tasks: [] });
  assert.ok(!pending.has('aarambh-reminder:return:2026-10-12'));
  assert.ok(pending.has('aarambh-reminder:return:2026-10-14'));
});

test('notification categories keep current defaults and remember individual changes', async () => {
  const storage = new Map();
  const setup = () => load('../src/services/reminder-preferences.ts', {
    '@react-native-async-storage/async-storage': {
      getItem: async key => storage.get(key) ?? null,
      setItem: async (key, value) => storage.set(key, value),
    },
  });
  const settings = setup();
  assert.deepEqual({ ...await settings.loadReminderPreferences() }, preferences);
  await Promise.all([settings.setReminderPreference('quiz', false), settings.setReminderPreference('widgets', false)]);
  assert.deepEqual({ ...await setup().loadReminderPreferences() }, { ...preferences, quiz: false, widgets: false });
});
