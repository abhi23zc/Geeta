import type { AppLanguage } from '../../i18n/model.ts';

export const ZODIAC_SIGN_IDS = [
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
] as const;

export type ZodiacSignId = typeof ZODIAC_SIGN_IDS[number];

export const HOROSCOPE_PERIODS = ['daily', 'weekly', 'monthly'] as const;
export type HoroscopePeriod = typeof HOROSCOPE_PERIODS[number];

export type ZodiacElement = 'fire' | 'earth' | 'air' | 'water';

export interface ZodiacSignMeta {
  id: ZodiacSignId;
  symbol: string;
  element: ZodiacElement;
  shortName: Record<AppLanguage, string>;
  label: Record<AppLanguage, string>;
  nameLetters: Record<AppLanguage, string>;
  dateRange: Record<AppLanguage, string>;
}

export const ZODIAC_SIGNS: readonly ZodiacSignMeta[] = [
  {
    id: 'aries',
    symbol: '♈',
    element: 'fire',
    shortName: { en: 'Aries', hi: 'मेष', hinglish: 'Mesh' },
    label: { en: 'Aries · Mesh', hi: 'मेष (Aries)', hinglish: 'Mesh · Aries' },
    nameLetters: { en: 'A, L, E', hi: 'अ, ल, इ', hinglish: 'A, L, E' },
    dateRange: { en: 'Mar 21 – Apr 19', hi: '21 मार्च – 19 अप्रैल', hinglish: '21 Mar – 19 Apr' },
  },
  {
    id: 'taurus',
    symbol: '♉',
    element: 'earth',
    shortName: { en: 'Taurus', hi: 'वृषभ', hinglish: 'Vrishabh' },
    label: { en: 'Taurus · Vrishabh', hi: 'वृषभ (Taurus)', hinglish: 'Vrishabh · Taurus' },
    nameLetters: { en: 'B, V, U', hi: 'ब, व, उ', hinglish: 'B, V, U' },
    dateRange: { en: 'Apr 20 – May 20', hi: '20 अप्रैल – 20 मई', hinglish: '20 Apr – 20 May' },
  },
  {
    id: 'gemini',
    symbol: '♊',
    element: 'air',
    shortName: { en: 'Gemini', hi: 'मिथुन', hinglish: 'Mithun' },
    label: { en: 'Gemini · Mithun', hi: 'मिथुन (Gemini)', hinglish: 'Mithun · Gemini' },
    nameLetters: { en: 'K, Chh, Gh', hi: 'क, छ, घ', hinglish: 'K, Chh, Gh' },
    dateRange: { en: 'May 21 – Jun 20', hi: '21 मई – 20 जून', hinglish: '21 May – 20 Jun' },
  },
  {
    id: 'cancer',
    symbol: '♋',
    element: 'water',
    shortName: { en: 'Cancer', hi: 'कर्क', hinglish: 'Kark' },
    label: { en: 'Cancer · Kark', hi: 'कर्क (Cancer)', hinglish: 'Kark · Cancer' },
    nameLetters: { en: 'D, H', hi: 'ड, ह', hinglish: 'D, H' },
    dateRange: { en: 'Jun 21 – Jul 22', hi: '21 जून – 22 जुलाई', hinglish: '21 Jun – 22 Jul' },
  },
  {
    id: 'leo',
    symbol: '♌',
    element: 'fire',
    shortName: { en: 'Leo', hi: 'सिंह', hinglish: 'Singh' },
    label: { en: 'Leo · Singh', hi: 'सिंह (Leo)', hinglish: 'Singh · Leo' },
    nameLetters: { en: 'M, T', hi: 'म, ट', hinglish: 'M, T' },
    dateRange: { en: 'Jul 23 – Aug 22', hi: '23 जुलाई – 22 अगस्त', hinglish: '23 Jul – 22 Aug' },
  },
  {
    id: 'virgo',
    symbol: '♍',
    element: 'earth',
    shortName: { en: 'Virgo', hi: 'कन्या', hinglish: 'Kanya' },
    label: { en: 'Virgo · Kanya', hi: 'कन्या (Virgo)', hinglish: 'Kanya · Virgo' },
    nameLetters: { en: 'P, Th, N', hi: 'प, ठ, ण', hinglish: 'P, Th, N' },
    dateRange: { en: 'Aug 23 – Sep 22', hi: '23 अगस्त – 22 सितंबर', hinglish: '23 Aug – 22 Sep' },
  },
  {
    id: 'libra',
    symbol: '♎',
    element: 'air',
    shortName: { en: 'Libra', hi: 'तुला', hinglish: 'Tula' },
    label: { en: 'Libra · Tula', hi: 'तुला (Libra)', hinglish: 'Tula · Libra' },
    nameLetters: { en: 'R, T', hi: 'र, त', hinglish: 'R, T' },
    dateRange: { en: 'Sep 23 – Oct 22', hi: '23 सितंबर – 22 अक्टूबर', hinglish: '23 Sep – 22 Oct' },
  },
  {
    id: 'scorpio',
    symbol: '♏',
    element: 'water',
    shortName: { en: 'Scorpio', hi: 'वृश्चिक', hinglish: 'Vrishchik' },
    label: { en: 'Scorpio · Vrishchik', hi: 'वृश्चिक (Scorpio)', hinglish: 'Vrishchik · Scorpio' },
    nameLetters: { en: 'N, Y', hi: 'न, य', hinglish: 'N, Y' },
    dateRange: { en: 'Oct 23 – Nov 21', hi: '23 अक्टूबर – 21 नवंबर', hinglish: '23 Oct – 21 Nov' },
  },
  {
    id: 'sagittarius',
    symbol: '♐',
    element: 'fire',
    shortName: { en: 'Sagittarius', hi: 'धनु', hinglish: 'Dhanu' },
    label: { en: 'Sagittarius · Dhanu', hi: 'धनु (Sagittarius)', hinglish: 'Dhanu · Sagittarius' },
    nameLetters: { en: 'Bh, Dh, Ph', hi: 'भ, ध, फ, ढ', hinglish: 'Bh, Dh, Ph' },
    dateRange: { en: 'Nov 22 – Dec 21', hi: '22 नवंबर – 21 दिसंबर', hinglish: '22 Nov – 21 Dec' },
  },
  {
    id: 'capricorn',
    symbol: '♑',
    element: 'earth',
    shortName: { en: 'Capricorn', hi: 'मकर', hinglish: 'Makar' },
    label: { en: 'Capricorn · Makar', hi: 'मकर (Capricorn)', hinglish: 'Makar · Capricorn' },
    nameLetters: { en: 'Kh, J', hi: 'ख, ज', hinglish: 'Kh, J' },
    dateRange: { en: 'Dec 22 – Jan 19', hi: '22 दिसंबर – 19 जनवरी', hinglish: '22 Dec – 19 Jan' },
  },
  {
    id: 'aquarius',
    symbol: '♒',
    element: 'air',
    shortName: { en: 'Aquarius', hi: 'कुंभ', hinglish: 'Kumbh' },
    label: { en: 'Aquarius · Kumbh', hi: 'कुंभ (Aquarius)', hinglish: 'Kumbh · Aquarius' },
    nameLetters: { en: 'G, S, Sh', hi: 'ग, स, श, ष', hinglish: 'G, S, Sh' },
    dateRange: { en: 'Jan 20 – Feb 18', hi: '20 जनवरी – 18 फ़रवरी', hinglish: '20 Jan – 18 Feb' },
  },
  {
    id: 'pisces',
    symbol: '♓',
    element: 'water',
    shortName: { en: 'Pisces', hi: 'मीन', hinglish: 'Meen' },
    label: { en: 'Pisces · Meen', hi: 'मीन (Pisces)', hinglish: 'Meen · Pisces' },
    nameLetters: { en: 'D, Ch, Jh, Th', hi: 'द, च, झ, थ', hinglish: 'D, Ch, Jh, Th' },
    dateRange: { en: 'Feb 19 – Mar 20', hi: '19 फ़रवरी – 20 मार्च', hinglish: '19 Feb – 20 Mar' },
  },
] as const;

const SIGN_BY_ID = new Map<ZodiacSignId, ZodiacSignMeta>(
  ZODIAC_SIGNS.map((item) => [item.id, item]),
);

export function isZodiacSign(value: unknown): value is ZodiacSignId {
  return typeof value === 'string' && SIGN_BY_ID.has(value as ZodiacSignId);
}

export function getZodiacSignMeta(id: ZodiacSignId): ZodiacSignMeta {
  return SIGN_BY_ID.get(id)!;
}

export const HOROSCOPE_PREFS_KEY = 'geeta:horoscope-prefs-v1';

export interface HoroscopePrefs {
  version: 1;
  sign: ZodiacSignId | null;
  updatedAt: number;
}

export const EMPTY_HOROSCOPE_PREFS: HoroscopePrefs = {
  version: 1,
  sign: null,
  updatedAt: 0,
};

export function parseHoroscopePrefs(raw: string): HoroscopePrefs {
  const parsed = JSON.parse(raw) as Partial<HoroscopePrefs> | null;
  if (!parsed || parsed.version !== 1) {
    throw new Error('Invalid horoscope preferences');
  }
  const sign = parsed.sign === null ? null : isZodiacSign(parsed.sign) ? parsed.sign : undefined;
  if (sign === undefined) {
    throw new Error('Invalid zodiac sign');
  }
  const updatedAt = typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : 0;
  return {
    version: 1,
    sign,
    updatedAt,
  };
}

export function salvageHoroscopePrefs(raw: string): HoroscopePrefs {
  try {
    return parseHoroscopePrefs(raw);
  } catch {
    try {
      const parsed = JSON.parse(raw) as Partial<HoroscopePrefs> | null;
      const sign = parsed && isZodiacSign(parsed.sign) ? parsed.sign : null;
      return {
        version: 1,
        sign,
        updatedAt: Date.now(),
      };
    } catch {
      return { ...EMPTY_HOROSCOPE_PREFS };
    }
  }
}

function localDateParts(now: Date, timezone: string): { year: number; month: number; day: number } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(now);
  const num = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');
  return { year: num('year'), month: num('month'), day: num('day') };
}

export const HOROSCOPE_TIME_ZONE = 'Asia/Kolkata';

/** Calendar bucket used by the forecast service. */
export function periodBucketKey(
  period: HoroscopePeriod,
  now: Date = new Date(),
  timezone: string = HOROSCOPE_TIME_ZONE,
): string {
  const { year, month, day } = localDateParts(now, timezone);
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  if (period === 'daily') return `${year}-${mm}-${dd}`;
  if (period === 'monthly') return `${year}-${mm}`;

  // Compute ISO week key from local calendar date treated in UTC to avoid DST shifts.
  const utc = new Date(Date.UTC(year, month - 1, day));
  const weekday = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - weekday);
  const isoYear = utc.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${isoYear}-W${String(weekNo).padStart(2, '0')}`;
}

export function readingBucketKey(period: HoroscopePeriod, date: string): string | null {
  const day = period === 'monthly' && /^\d{4}-\d{2}$/.test(date) ? `${date}-01` : date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const parsed = new Date(`${day}T12:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) return null;
  return periodBucketKey(period, parsed, 'UTC');
}
