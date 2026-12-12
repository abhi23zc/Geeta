import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

type TaskReminder = {
  id: string;
  title: string;
  minutes: number;
  startDate?: string;
  completedDates: string[];
};

export const nativeTaskReminders = Platform.OS === 'android'
  ? requireOptionalNativeModule<{
    setDailyTaskReminders?: (json: string) => Promise<void>;
    takeTaskReminderTap?: () => Promise<string | null>;
    addListener: (event: 'taskReminderTapped', listener: () => void) => { remove(): void };
  }>('MorningAlarm')
  : null;

export function setNativeTaskReminders(tasks: TaskReminder[], body: string) {
  return nativeTaskReminders?.setDailyTaskReminders?.(JSON.stringify({ version: 1, tasks, body }));
}
