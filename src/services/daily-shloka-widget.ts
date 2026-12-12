import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import { dailyShlokaWindow } from '@/data/daily-practice';
import type { GitaVerse } from '@/data/gita-verses';

const widget = Platform.OS === 'android' ? requireOptionalNativeModule<{
  setDailyShlokaWindow?: (json: string, readStartedAt: number) => Promise<void>;
  getDailyShloka?: (key: string) => Promise<string | null>;
  requestDailyShlokaWidget?: () => Promise<boolean>;
}>('MorningAlarm') : null;

export async function requestDailyShlokaWidget(): Promise<boolean> {
  if (!widget?.requestDailyShlokaWidget) return false;
  return widget.requestDailyShlokaWidget();
}

export async function publishDailyShlokaWindow(days: Record<string, GitaVerse>, readStartedAt: number) {
  if (!widget?.setDailyShlokaWindow) return;
  await widget.setDailyShlokaWindow(JSON.stringify(dailyShlokaWindow(days, new Date())), readStartedAt);
}

export async function readWidgetShloka(key: string): Promise<GitaVerse | null> {
  if (!widget?.getDailyShloka || !/^[a-f0-9]{64}$/.test(key)) return null;
  const practice = await widget.getDailyShloka(key);
  return practice ? JSON.parse(practice) as GitaVerse : null;
}
