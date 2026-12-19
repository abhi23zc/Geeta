import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useLanguage } from '@/i18n/provider';
import { fetchHoroscope, HoroscopeFetchError, type HoroscopeFetchResult } from '@/services/horoscope';
import { periodBucketKey, type HoroscopePeriod, type ZodiacSignId } from './model';

const DAY_MS = 86_400_000;
const INDIA_OFFSET_MS = 330 * 60_000;

export function useHoroscopeDay() {
  const [day, setDay] = useState(() => periodBucketKey('daily'));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      const now = new Date();
      setDay(periodBucketKey('daily', now));
      const untilTomorrow = DAY_MS - ((now.getTime() + INDIA_OFFSET_MS) % DAY_MS);
      timer = setTimeout(refresh, untilTomorrow + 250);
    }
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    refresh();
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, []);

  return day;
}

type LoadingMode = 'initial' | 'refresh';
type ErrorCode = 'offline' | 'timeout' | 'server';
type ReadingState = {
  key: string;
  result?: HoroscopeFetchResult;
  pending?: LoadingMode;
  error?: ErrorCode;
};

export function useHoroscopeReading(sign: ZodiacSignId | null, period: HoroscopePeriod, day: string) {
  const { language } = useLanguage();
  const bucket = periodBucketKey(period, new Date(`${day}T12:00:00Z`));
  const key = sign ? `${sign}:${period}:${bucket}` : '';
  const [state, setState] = useState<ReadingState>();
  const request = useRef(0);
  const invalidate = useCallback(() => { request.current++; }, []);

  const refresh = useCallback(async (force = true) => {
    if (!sign) return;
    const id = ++request.current;
    setState(previous => ({
      key,
      result: previous?.key === key ? previous.result : undefined,
      pending: force ? 'refresh' : 'initial',
    }));
    try {
      const result = await fetchHoroscope({ sign, period, language, forceRefresh: force });
      if (request.current === id) setState({ key, result });
    } catch (error) {
      if (request.current !== id) return;
      const code = error instanceof HoroscopeFetchError ? error.code : 'offline';
      setState(previous => ({
        key,
        result: previous?.key === key ? previous.result : undefined,
        error: code === 'invalid' ? 'server' : code,
      }));
    }
  }, [key, language, period, sign]);

  useEffect(() => {
    const current = request.current;
    void Promise.resolve().then(() => {
      if (request.current === current) return refresh(false);
    });
    return invalidate;
  }, [invalidate, refresh]);

  const current = state?.key === key ? state : undefined;
  return {
    reading: current?.result?.reading ?? null,
    stale: current?.result?.stale ?? false,
    loading: !!sign && (!current || current.pending === 'initial'),
    refreshing: current?.pending === 'refresh',
    error: current?.error ?? null,
    refresh,
  };
}
