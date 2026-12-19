import React, { createContext, useCallback, useContext, type PropsWithChildren } from 'react';
import {
  EMPTY_HOROSCOPE_PREFS,
  HOROSCOPE_PREFS_KEY,
  parseHoroscopePrefs,
  salvageHoroscopePrefs,
  type HoroscopePrefs,
  type ZodiacSignId,
} from '@/features/horoscope/model';
import { useHoroscopeDay, useHoroscopeReading } from './use-reading';
import { useHoroscopeWidgetSnapshot } from './widget';
import { useRecoverableStore } from '@/state/use-recoverable-store';

interface HoroscopeContextValue {
  ready: boolean;
  prefs: HoroscopePrefs;
  selectedSign: ZodiacSignId | null;
  day: string;
  daily: ReturnType<typeof useHoroscopeReading>;
  setSign: (sign: ZodiacSignId) => void;
  clearSign: () => void;
}

const HoroscopeContext = createContext<HoroscopeContextValue | null>(null);

export function HoroscopeProvider({ children }: PropsWithChildren) {
  const store = useRecoverableStore<HoroscopePrefs>(
    HOROSCOPE_PREFS_KEY,
    EMPTY_HOROSCOPE_PREFS,
    parseHoroscopePrefs,
    salvageHoroscopePrefs,
  );
  const day = useHoroscopeDay();
  const selectedSign = store.ready ? store.data.sign : null;
  const daily = useHoroscopeReading(selectedSign, 'daily', day);
  useHoroscopeWidgetSnapshot(store.ready, selectedSign, daily.reading);

  const setSign = useCallback(
    (sign: ZodiacSignId) => {
      store.update((current) => ({
        ...current,
        version: 1,
        sign,
        updatedAt: Date.now(),
      }));
    },
    [store],
  );

  const clearSign = useCallback(() => {
    store.update(() => ({
      version: 1,
      sign: null,
      updatedAt: Date.now(),
    }));
  }, [store]);

  return (
    <HoroscopeContext.Provider
      value={{
        ready: store.ready,
        prefs: store.data,
        selectedSign,
        day,
        daily,
        setSign,
        clearSign,
      }}
    >
      {children}
    </HoroscopeContext.Provider>
  );
}

export function useHoroscope() {
  const ctx = useContext(HoroscopeContext);
  if (!ctx) throw new Error('Missing HoroscopeProvider');
  return ctx;
}
