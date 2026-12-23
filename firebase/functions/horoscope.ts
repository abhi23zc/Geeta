import { getFirestore } from 'firebase-admin/firestore';
import { onRequest, type Request } from 'firebase-functions/v2/https';
import type { Response } from 'express';

const FREE_HOROSCOPE_BASE = 'https://freehoroscopeapi.com';
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
const COLLECTION = 'horoscope_cache';
const UPSTREAM_TIMEOUT_MS = 10_000;
const GEMINI_TIMEOUT_MS = 12_000;
const STYLE_VERSION = 2;

const VALID_SIGNS = new Set([
  'aries',
  'taurus',
  'gemini',
  'cancer',
  'leo',
  'virgo',
  'libra',
  'scorpio',
  'sagittarius',
  'capricorn',
  'aquarius',
  'pisces',
]);

const VALID_PERIODS = new Set(['daily', 'weekly', 'monthly']);

type Translations = {
  en: string;
  hi?: string;
  hinglish?: string;
};

type CachedHoroscopeDoc = {
  sign: string;
  period: string;
  date: string;
  translations: Translations;
  styleVersion?: number;
  updatedAt: string;
};

const inflight = new Map<string, Promise<CachedHoroscopeDoc>>();

function istDateParts(now = new Date()): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { year: pick('year'), month: pick('month'), day: pick('day') };
}

function serverBucketKey(period: string, now = new Date()): string {
  const { year, month, day } = istDateParts(now);
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  if (period === 'daily') return `${year}-${mm}-${dd}`;
  if (period === 'monthly') return `${year}-${mm}`;

  const d = new Date(Date.UTC(year, month - 1, day));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

async function fetchFreeHoroscope(
  sign: string,
  period: string,
): Promise<{ date: string; horoscope: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const url = `${FREE_HOROSCOPE_BASE}/api/v1/get-horoscope/${period}?sign=${encodeURIComponent(sign)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Upstream horoscope failed (${res.status})`);
    }
    const json = (await res.json()) as {
      data?: { date?: unknown; horoscope?: unknown };
    };
    const date = typeof json?.data?.date === 'string' ? json.data.date.trim() : '';
    const horoscope =
      typeof json?.data?.horoscope === 'string' ? json.data.horoscope.trim() : '';
    if (!date || !horoscope) {
      throw new Error('Invalid upstream horoscope payload');
    }
    return { date, horoscope };
  } finally {
    clearTimeout(timer);
  }
}

async function translateHoroscope(
  englishText: string,
): Promise<{ en?: string; hi?: string; hinglish?: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return {};

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const prompt = [
      'Rewrite the following horoscope reading into 3 VERY simple, warm, human-friendly versions that anyone can read easily:',
      '1. "en": Simple, everyday, friendly English using short sentences. Avoid stiff, formal, or robotic phrasing.',
      '2. "hi": Simple everyday spoken Hindi (सरल बोलचाल की हिंदी) in Devanagari script. Avoid heavy Sanskritized or formal words.',
      '3. "hinglish": Natural, warm, conversational Hinglish (Hindi written in English/Latin letters), like a friend explaining your day.',
      'Keep the exact original meaning. Do NOT invent new predictions, lucky numbers, or extra claims.',
      'Return ONLY JSON with keys "en", "hi", and "hinglish".',
      '',
      `Text: ${JSON.stringify(englishText)}`,
    ].join('\n');

    const res = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.3,
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) return {};
    const payload = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return {};

    const parsed = JSON.parse(rawText) as {
      en?: unknown;
      hi?: unknown;
      hinglish?: unknown;
    };
    const en = typeof parsed.en === 'string' ? parsed.en.trim() : '';
    const hi = typeof parsed.hi === 'string' ? parsed.hi.trim() : '';
    const hinglish = typeof parsed.hinglish === 'string' ? parsed.hinglish.trim() : '';
    return {
      ...(en ? { en } : {}),
      ...(hi ? { hi } : {}),
      ...(hinglish ? { hinglish } : {}),
    };
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

async function resolveHoroscope(
  sign: string,
  period: string,
  forceRefresh: boolean,
): Promise<CachedHoroscopeDoc> {
  const bucket = serverBucketKey(period);
  const docId = `${period}_${sign}_${bucket}`;
  const dedupeKey = `${docId}:${forceRefresh ? 'refresh' : 'normal'}`;
  const pending = inflight.get(dedupeKey);
  if (pending) return pending;

  const task = (async (): Promise<CachedHoroscopeDoc> => {
    const ref = getFirestore().collection(COLLECTION).doc(docId);

    if (!forceRefresh) {
      const snap = await ref.get();
      if (snap.exists) {
        const existing = snap.data() as Partial<CachedHoroscopeDoc>;
        if (existing?.translations?.en && existing.date && (period !== 'daily' || existing.date === bucket)) {
          const hasAllTranslations =
            Boolean(existing.translations.hi) && Boolean(existing.translations.hinglish);
          const isCurrentStyle = existing.styleVersion === STYLE_VERSION;
          if ((hasAllTranslations && isCurrentStyle) || !process.env.GEMINI_API_KEY?.trim()) {
            return {
              sign,
              period,
              date: existing.date,
              translations: existing.translations,
              styleVersion: existing.styleVersion,
              updatedAt: existing.updatedAt ?? new Date().toISOString(),
            };
          }
          // Backfill or simplify cached reading when GEMINI_API_KEY is configured.
          const translated = await translateHoroscope(existing.translations.en);
          if (translated.en || translated.hi || translated.hinglish) {
            const updated: CachedHoroscopeDoc = {
              sign,
              period,
              date: existing.date,
              translations: {
                ...existing.translations,
                ...translated,
              },
              styleVersion: STYLE_VERSION,
              updatedAt: new Date().toISOString(),
            };
            await ref.set(updated).catch(() => undefined);
            return updated;
          }
          return {
            sign,
            period,
            date: existing.date,
            translations: existing.translations,
            styleVersion: existing.styleVersion,
            updatedAt: existing.updatedAt ?? new Date().toISOString(),
          };
        }
      }
    }

    const upstream = await fetchFreeHoroscope(sign, period);
    const translated = await translateHoroscope(upstream.horoscope);
    const doc: CachedHoroscopeDoc = {
      sign,
      period,
      date: upstream.date,
      translations: {
        en: upstream.horoscope,
        ...translated,
      },
      ...(translated.en || translated.hi || translated.hinglish
        ? { styleVersion: STYLE_VERSION }
        : {}),
      updatedAt: new Date().toISOString(),
    };

    if (period !== 'daily' || upstream.date === bucket) {
      await ref.set(doc).catch(() => undefined);
    }
    return doc;
  })().finally(() => {
    inflight.delete(dedupeKey);
  });

  inflight.set(dedupeKey, task);
  return task;
}

export async function horoscopeHandler(req: Request, res: Response) {
  res.set('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'GET required' });
    return;
  }

  const sign = String(req.query.sign ?? '')
    .trim()
    .toLowerCase();
  const period = String(req.query.period ?? 'daily')
    .trim()
    .toLowerCase();
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

  if (!VALID_SIGNS.has(sign) || !VALID_PERIODS.has(period)) {
    res.status(400).json({ error: 'Invalid sign or period' });
    return;
  }

  try {
    const result = await resolveHoroscope(sign, period, forceRefresh);
    if (!forceRefresh && (period !== 'daily' || result.date === serverBucketKey(period))) {
      res.set('Cache-Control', 'public, max-age=300');
    }
    res.json({
      data: {
        sign: result.sign,
        period: result.period,
        date: result.date,
        horoscope: result.translations.en,
        translations: result.translations,
      },
    });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Horoscope service unavailable',
    });
  }
}

export const horoscopeApi = onRequest(
  { region: 'asia-south1', cors: true, maxInstances: 10 },
  horoscopeHandler,
);
