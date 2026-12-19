import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import {
  createHoroscopeClient,
  HOROSCOPE_ATTRIBUTION_URL,
  HoroscopeFetchError,
  localizedHoroscopeText,
  type HoroscopeFetchResult,
  type HoroscopeReading,
} from '@/features/horoscope/client';
import type { HoroscopePeriod, ZodiacSignId } from '@/features/horoscope/model';
import type { AppLanguage } from '@/i18n/model';

const client = createHoroscopeClient({
  storage: AsyncStorage,
});
const widget = Platform.OS === 'android' ? requireOptionalNativeModule<{
  getHoroscopeWidgetReading?: (sign: ZodiacSignId) => Promise<string | null>;
}>('MorningAlarm') : null;

export { HOROSCOPE_ATTRIBUTION_URL, HoroscopeFetchError, localizedHoroscopeText };
export type { HoroscopeFetchResult, HoroscopeReading };

export async function fetchHoroscope(params: {
  sign: ZodiacSignId;
  period: HoroscopePeriod;
  language?: AppLanguage;
  forceRefresh?: boolean;
}) {
  if (params.period === 'daily' && widget?.getHoroscopeWidgetReading) {
    try {
      const raw = await widget.getHoroscopeWidgetReading(params.sign);
      if (raw) {
        const data = JSON.parse(raw);
        await client.seedDailyReading(params.sign, { data }, data?.fetchedAt);
      }
    } catch {
      // A missing or invalid launcher snapshot does not block the app cache or network.
    }
  }
  return client.fetchReading(params);
}
