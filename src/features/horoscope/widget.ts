import { requireOptionalNativeModule } from 'expo-modules-core';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useLanguage } from '@/i18n/provider';
import { HOROSCOPE_API_BASE, HOROSCOPE_PROXY_URL, type HoroscopeReading } from './client';
import { getZodiacSignMeta, type ZodiacSignId } from './model';

export const HOROSCOPE_WIDGET_COPY = {
  en: {
    title: 'Daily Rashifal',
    description: 'Read your saved sign’s daily horoscope on your home screen.',
    choose: 'Choose your sign ↗',
    load: 'Open to load forecast ↗',
    read: 'Read full forecast ↗',
    last: 'Last available reading',
    english: 'In English',
  },
  hi: {
    title: 'दैनिक राशिफल',
    description: 'अपनी चुनी हुई राशि का दैनिक राशिफल फ़ोन की मुख्य स्क्रीन पर पढ़ें।',
    choose: 'अपनी राशि चुनें ↗',
    load: 'राशिफल देखने के लिए खोलें ↗',
    read: 'पूरा राशिफल पढ़ें ↗',
    last: 'पिछला उपलब्ध राशिफल',
    english: 'अंग्रेज़ी में',
  },
  hinglish: {
    title: 'Daily Rashifal',
    description: 'Apni saved rashi ka daily rashifal phone ki home screen par padhein.',
    choose: 'Apni rashi chunein ↗',
    load: 'Rashifal load karne ke liye kholein ↗',
    read: 'Poora rashifal padhein ↗',
    last: 'Pichhla available rashifal',
    english: 'English mein',
  },
};

const bridge = Platform.OS === 'android' ? requireOptionalNativeModule<{
  setHoroscopeWidgetSnapshot?: (configuration: string, reading: string | null) => Promise<void>;
}>('MorningAlarm') : null;
let publishQueue = Promise.resolve();

export function useHoroscopeWidgetSnapshot(ready: boolean, sign: ZodiacSignId | null, reading: HoroscopeReading | null) {
  const { language, busy } = useLanguage();
  useEffect(() => {
    if (!bridge?.setHoroscopeWidgetSnapshot || !ready || busy) return;
    const meta = sign ? getZodiacSignMeta(sign) : null;
    const configuration = JSON.stringify({
      sign: sign ?? '',
      language,
      name: meta?.shortName[language],
      glyph: meta?.symbol,
      proxyUrl: HOROSCOPE_PROXY_URL,
      directUrl: HOROSCOPE_API_BASE,
      copy: HOROSCOPE_WIDGET_COPY[language],
    });
    const readingJson = reading && reading.sign === sign && reading.period === 'daily' ? JSON.stringify(reading) : null;
    let active = true;
    const publish = () => {
      publishQueue = publishQueue.then(async () => {
        if (active) await bridge.setHoroscopeWidgetSnapshot?.(configuration, readingJson);
      }).catch(() => undefined);
    };
    publish();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') publish();
    });
    return () => {
      active = false;
      listener.remove();
    };
  }, [busy, language, reading, ready, sign]);
}
