import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

export const REMINDER_CATEGORIES = ['gita', 'quiz', 'horoscope', 'evening', 'saved', 'returnToPractice', 'widgets'] as const;
export type ReminderCategory = typeof REMINDER_CATEGORIES[number];
export type ReminderPreferences = Record<ReminderCategory, boolean>;

const KEY = 'geeta:reminder-preferences-v1';
const defaults: ReminderPreferences = {
  gita: true, quiz: true, horoscope: true, evening: true, saved: true, returnToPractice: true, widgets: true,
};
const listeners = new Set<() => void>();
let current: ReminderPreferences | undefined;
let reading: Promise<ReminderPreferences> | undefined;
let writes: Promise<unknown> = Promise.resolve();

export function loadReminderPreferences(): Promise<ReminderPreferences> {
  if (current) return Promise.resolve(current);
  return reading ??= AsyncStorage.getItem(KEY).then(raw => {
    let saved: Partial<ReminderPreferences> = {};
    try { saved = JSON.parse(raw ?? '{}') ?? {}; } catch { /* Use existing defaults. */ }
    current = { ...defaults };
    for (const category of REMINDER_CATEGORIES) {
      if (typeof saved[category] === 'boolean') current[category] = saved[category];
    }
    return current;
  }).finally(() => { reading = undefined; });
}

export function setReminderPreference(category: ReminderCategory, enabled: boolean) {
  const update = writes.catch(() => undefined).then(async () => {
    const next = { ...await loadReminderPreferences(), [category]: enabled };
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    current = next;
    listeners.forEach(listener => listener());
  });
  writes = update;
  return update;
}

export function useReminderPreferences() {
  const [preferences, setPreferences] = useState(current);
  useEffect(() => {
    let active = true;
    const refresh = () => { void loadReminderPreferences().then(value => {
      if (active) setPreferences(value);
    }).catch(() => undefined); };
    listeners.add(refresh);
    refresh();
    return () => { active = false; listeners.delete(refresh); };
  }, []);
  return preferences;
}
