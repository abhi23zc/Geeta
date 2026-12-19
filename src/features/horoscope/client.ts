import type { AppLanguage } from '../../i18n/model.ts';
import {
  HOROSCOPE_PERIODS,
  HOROSCOPE_TIME_ZONE,
  isZodiacSign,
  periodBucketKey,
  readingBucketKey,
  type HoroscopePeriod,
  type ZodiacSignId,
} from './model.ts';

export const HOROSCOPE_API_BASE = 'https://freehoroscopeapi.com';
export const HOROSCOPE_ATTRIBUTION_URL = 'https://freehoroscopeapi.com';
export const HOROSCOPE_PROXY_URL = process.env.EXPO_PUBLIC_HOROSCOPE_API_URL?.trim() ?? '';
export const HOROSCOPE_CACHE_KEY = 'geeta:horoscope-cache-v2';
const REQUEST_TIMEOUT_MS = 10_000;
const PROXY_TIMEOUT_MS = 25_000;
const MAX_CACHE_ENTRIES = 48;

export type HoroscopeTranslations = Partial<Record<AppLanguage, string>>;

export interface HoroscopeReading {
  sign: ZodiacSignId;
  period: HoroscopePeriod;
  date: string;
  horoscope: string;
  translations?: HoroscopeTranslations;
  bucketKey: string;
  fetchedAt: number;
}

export function localizedHoroscopeText(
  reading: Pick<HoroscopeReading, 'horoscope' | 'translations'>,
  language: AppLanguage,
): { text: string; isTranslated: boolean } {
  const translated = reading.translations?.[language]?.trim();
  if (translated) return { text: translated, isTranslated: true };
  return { text: reading.horoscope, isTranslated: language === 'en' };
}

export interface HoroscopeFetchResult {
  reading: HoroscopeReading;
  fromCache: boolean;
  stale: boolean;
}

export type HoroscopeErrorCode = 'offline' | 'timeout' | 'server' | 'invalid';

export class HoroscopeFetchError extends Error {
  readonly code: HoroscopeErrorCode;
  readonly status?: number;

  constructor(code: HoroscopeErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'HoroscopeFetchError';
    this.code = code;
    this.status = status;
  }
}

export interface HoroscopeStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

type CacheStore = Record<string, HoroscopeReading>;

function cacheEntryId(sign: ZodiacSignId, period: HoroscopePeriod, bucketKey: string): string {
  return `${sign}:${period}:${bucketKey}`;
}

function latestPrefix(sign: ZodiacSignId, period: HoroscopePeriod): string {
  return `${sign}:${period}:`;
}

function isValidReading(value: unknown): value is HoroscopeReading {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<HoroscopeReading>;
  return (
    isZodiacSign(v.sign) &&
    typeof v.period === 'string' &&
    (HOROSCOPE_PERIODS as readonly string[]).includes(v.period) &&
    typeof v.date === 'string' &&
    v.date.trim().length > 0 &&
    typeof v.horoscope === 'string' &&
    v.horoscope.trim().length > 0 &&
    typeof v.bucketKey === 'string' &&
    v.bucketKey.length > 0 &&
    typeof v.fetchedAt === 'number' &&
    Number.isFinite(v.fetchedAt)
  );
}

function parseCache(raw: string | null): CacheStore {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const next: CacheStore = {};
    for (const v of Object.values(parsed)) {
      if (!isValidReading(v)) continue;
      const bucketKey = readingBucketKey(v.period, v.date);
      if (!bucketKey) continue;
      const key = cacheEntryId(v.sign, v.period, bucketKey);
      if (!next[key] || v.fetchedAt >= next[key].fetchedAt) {
        next[key] = { ...v, bucketKey, translations: parseTranslations(v.translations) };
      }
    }
    return next;
  } catch {
    return {};
  }
}

function pruneCache(cache: CacheStore): CacheStore {
  const entries = Object.entries(cache);
  if (entries.length <= MAX_CACHE_ENTRIES) return cache;
  entries.sort((a, b) => b[1].fetchedAt - a[1].fetchedAt);
  return Object.fromEntries(entries.slice(0, MAX_CACHE_ENTRIES));
}

function findLatestForSignPeriod(
  cache: CacheStore,
  sign: ZodiacSignId,
  period: HoroscopePeriod,
  bucket: string,
): HoroscopeReading | null {
  const prefix = latestPrefix(sign, period);
  let latest: HoroscopeReading | null = null;
  for (const [key, value] of Object.entries(cache)) {
    if (!key.startsWith(prefix) || value.bucketKey > bucket) continue;
    if (!latest || value.bucketKey > latest.bucketKey) {
      latest = value;
    }
  }
  return latest;
}

function parseTranslations(value: unknown): HoroscopeTranslations | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const out: HoroscopeTranslations = {};
  for (const lang of ['en', 'hi', 'hinglish'] as const) {
    const item = raw[lang];
    if (typeof item === 'string' && item.trim()) {
      out[lang] = item.trim();
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function parseApiResponse(
  payload: unknown,
  expectedSign: ZodiacSignId,
  expectedPeriod: HoroscopePeriod,
  fetchedAt: number,
): HoroscopeReading {
  if (!payload || typeof payload !== 'object') {
    throw new HoroscopeFetchError('invalid', 'Invalid horoscope payload');
  }
  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== 'object') {
    throw new HoroscopeFetchError('invalid', 'Missing horoscope data wrapper');
  }
  const record = data as {
    date?: unknown;
    period?: unknown;
    sign?: unknown;
    horoscope?: unknown;
    translations?: unknown;
  };
  const horoscope = typeof record.horoscope === 'string' ? record.horoscope.trim() : '';
  const date = typeof record.date === 'string' ? record.date.trim() : '';
  const signRaw = typeof record.sign === 'string' ? record.sign.trim().toLowerCase() : '';
  const periodRaw = typeof record.period === 'string' ? record.period.trim().toLowerCase() : '';
  const translations = parseTranslations(record.translations);
  const bucketKey = readingBucketKey(expectedPeriod, date);

  if (!horoscope || !bucketKey || signRaw !== expectedSign || periodRaw !== expectedPeriod) {
    throw new HoroscopeFetchError('invalid', 'Unexpected horoscope response fields');
  }

  return {
    sign: expectedSign,
    period: expectedPeriod,
    date,
    horoscope,
    ...(translations ? { translations } : {}),
    bucketKey,
    fetchedAt,
  };
}

export function createHoroscopeClient({
  storage,
  fetchImpl = globalThis.fetch,
  now = () => new Date(),
  timezone = () => HOROSCOPE_TIME_ZONE,
  timeoutMs,
  proxyBase = HOROSCOPE_PROXY_URL,
}: {
  storage: HoroscopeStorage;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  timezone?: () => string;
  timeoutMs?: number;
  proxyBase?: string;
}) {
  const inflight = new Map<string, Promise<HoroscopeFetchResult>>();
  let writes = Promise.resolve();

  async function readCache(): Promise<CacheStore> {
    try {
      return parseCache(await storage.getItem(HOROSCOPE_CACHE_KEY));
    } catch {
      return {};
    }
  }

  function saveReading(reading: HoroscopeReading): Promise<HoroscopeReading> {
    const write = writes.then(async () => {
      const cache = await readCache();
      const key = cacheEntryId(reading.sign, reading.period, reading.bucketKey);
      const previous = cache[key];
      if (previous && previous.fetchedAt > reading.fetchedAt) return previous;
      const next = previous?.horoscope === reading.horoscope
        ? { ...reading, translations: { ...previous.translations, ...reading.translations } }
        : reading;
      cache[key] = next;
      if (JSON.stringify(next) !== JSON.stringify(previous)) {
        await storage.setItem(HOROSCOPE_CACHE_KEY, JSON.stringify(pruneCache(cache))).catch(() => undefined);
      }
      return next;
    });
    writes = write.then(() => undefined, () => undefined);
    return write;
  }

  function isFreshForLocale(entry: HoroscopeReading | undefined, language: AppLanguage): entry is HoroscopeReading {
    if (!entry) return false;
    return language === 'en' || !proxyBase || !!entry.translations?.[language];
  }

  async function seedDailyReading(sign: ZodiacSignId, payload: unknown, fetchedAt: number) {
    if (!Number.isFinite(fetchedAt)) return;
    const reading = parseApiResponse(payload, sign, 'daily', fetchedAt);
    if (reading.bucketKey <= periodBucketKey('daily', now(), timezone())) await saveReading(reading);
  }

  async function getCached(
    sign: ZodiacSignId,
    period: HoroscopePeriod,
    language: AppLanguage = 'en',
  ): Promise<HoroscopeReading | null> {
    const cache = await readCache();
    const bucket = periodBucketKey(period, now(), timezone());
    const entry = cache[cacheEntryId(sign, period, bucket)];
    return isFreshForLocale(entry, language) ? entry : null;
  }

  async function fetchReading({
    sign,
    period,
    language = 'en',
    forceRefresh = false,
  }: {
    sign: ZodiacSignId;
    period: HoroscopePeriod;
    language?: AppLanguage;
    forceRefresh?: boolean;
  }): Promise<HoroscopeFetchResult> {
    const currentNow = now();
    const bucket = periodBucketKey(period, currentNow, timezone());
    const entryKey = cacheEntryId(sign, period, bucket);
    const cache = await readCache();

    if (!forceRefresh && isFreshForLocale(cache[entryKey], language)) {
      return { reading: cache[entryKey], fromCache: true, stale: false };
    }

    const dedupeKey = `${entryKey}:${forceRefresh ? 'force' : 'normal'}`;
    const existing = inflight.get(dedupeKey);
    if (existing) return existing;

    const task = (async (): Promise<HoroscopeFetchResult> => {
      const directUrl = `${HOROSCOPE_API_BASE}/api/v1/get-horoscope/${period}?sign=${encodeURIComponent(sign)}`;
      const proxyUrl = proxyBase
        ? `${proxyBase.replace(/\/$/, '')}?period=${period}&sign=${encodeURIComponent(sign)}${forceRefresh ? '&refresh=1' : ''}`
        : null;

      const fetchReadingFrom = async (url: string, viaProxy = false): Promise<HoroscopeReading> => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs ?? (viaProxy ? PROXY_TIMEOUT_MS : REQUEST_TIMEOUT_MS));
        try {
          const response = await fetchImpl(url, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
          if (!response.ok) {
            throw new HoroscopeFetchError(
              'server',
              `Horoscope request failed (${response.status})`,
              response.status,
            );
          }
          const json: unknown = await response.json();
          const reading = parseApiResponse(json, sign, period, currentNow.getTime());
          if (reading.bucketKey > periodBucketKey(period, now(), timezone())) {
            throw new HoroscopeFetchError('invalid', 'Forecast date is ahead of the current period');
          }
          return reading;
        } finally {
          clearTimeout(timer);
        }
      };

      try {
        let reading: HoroscopeReading;
        if (proxyUrl) {
          try {
            reading = await fetchReadingFrom(proxyUrl, true);
          } catch {
            reading = await fetchReadingFrom(directUrl);
          }
        } else {
          reading = await fetchReadingFrom(directUrl);
        }
        const saved = await saveReading(reading);
        const latestBucket = periodBucketKey(period, now(), timezone());
        if (saved.bucketKey === latestBucket) return { reading: saved, fromCache: false, stale: false };
        const fallback = findLatestForSignPeriod(await readCache(), sign, period, latestBucket);
        const useFallback = fallback && fallback.bucketKey > saved.bucketKey;
        return useFallback
          ? { reading: fallback, fromCache: true, stale: fallback.bucketKey !== latestBucket }
          : { reading: saved, fromCache: false, stale: true };
      } catch (err) {
        const latestBucket = periodBucketKey(period, now(), timezone());
        const staleReading = findLatestForSignPeriod(await readCache(), sign, period, latestBucket);
        if (staleReading) {
          return { reading: staleReading, fromCache: true, stale: staleReading.bucketKey !== latestBucket };
        }
        if (err instanceof HoroscopeFetchError) throw err;
        if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
          throw new HoroscopeFetchError('timeout', 'Horoscope request timed out');
        }
        throw new HoroscopeFetchError('offline', 'Could not reach horoscope service');
      }
    })().finally(() => {
      inflight.delete(dedupeKey);
    });

    inflight.set(dedupeKey, task);
    return task;
  }

  return {
    getCached,
    fetchReading,
    seedDailyReading,
  };
}
