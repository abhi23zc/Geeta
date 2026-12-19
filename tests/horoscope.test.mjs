import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_HOROSCOPE_PREFS,
  ZODIAC_SIGNS,
  parseHoroscopePrefs,
  periodBucketKey,
  readingBucketKey,
  salvageHoroscopePrefs,
} from '../src/features/horoscope/model.ts';
import {
  HoroscopeFetchError,
  createHoroscopeClient,
  localizedHoroscopeText,
  parseApiResponse,
} from '../src/features/horoscope/client.ts';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    async getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
  };
}

test('ZODIAC_SIGNS contains all 12 signs with localized labels', () => {
  assert.equal(ZODIAC_SIGNS.length, 12);
  for (const sign of ZODIAC_SIGNS) {
    assert.ok(sign.shortName.en && sign.shortName.hi && sign.shortName.hinglish);
    assert.ok(sign.label.en && sign.label.hi && sign.label.hinglish);
    assert.ok(sign.dateRange.en && sign.dateRange.hi && sign.dateRange.hinglish);
    assert.ok(sign.nameLetters.en && sign.nameLetters.hi && sign.nameLetters.hinglish);
  }
});

test('parseHoroscopePrefs and salvageHoroscopePrefs handle valid and corrupt payloads', () => {
  const valid = JSON.stringify({
    version: 1,
    sign: 'leo',
    updatedAt: 1700000000000,
  });
  assert.deepEqual(parseHoroscopePrefs(valid), {
    version: 1,
    sign: 'leo',
    updatedAt: 1700000000000,
  });

  assert.throws(() => parseHoroscopePrefs(JSON.stringify({ version: 1, sign: 'unknown' })));

  const salvaged = salvageHoroscopePrefs(JSON.stringify({ version: 99, sign: 'virgo' }));
  assert.equal(salvaged.sign, 'virgo');
  assert.deepEqual(salvageHoroscopePrefs('not-json'), EMPTY_HOROSCOPE_PREFS);
});

test('periodBucketKey produces daily, ISO weekly, and monthly keys', () => {
  const sample = new Date('2026-12-12T10:00:00Z');
  assert.equal(periodBucketKey('daily', sample, 'UTC'), '2026-12-12');
  assert.equal(periodBucketKey('weekly', sample, 'UTC'), '2026-W50');
  assert.equal(periodBucketKey('monthly', sample, 'UTC'), '2026-12');
});

test('createHoroscopeClient caches readings, deduplicates concurrent fetches, and falls back to stale cache', async () => {
  let now = new Date('2026-12-12T08:00:00Z');
  let fetchCount = 0;
  let nextMode = 'ok';
  const storage = memoryStorage();

  const client = createHoroscopeClient({
    storage,
    now: () => now,
    timezone: () => 'UTC',
    fetchImpl: async () => {
      fetchCount++;
      if (nextMode === 'server-error') {
        return { ok: false, status: 504, json: async () => ({ error: 'timeout' }) };
      }
      if (nextMode === 'invalid') {
        return { ok: true, status: 200, json: async () => ({ data: { sign: 'Aries' } }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            date: '2026-12-12',
            period: 'daily',
            sign: 'Aries',
            horoscope: 'Stay calm and focused today.',
          },
        }),
      };
    },
  });

  // Concurrent misses deduplicate into 1 network call
  const [first, second] = await Promise.all([
    client.fetchReading({ sign: 'aries', period: 'daily' }),
    client.fetchReading({ sign: 'aries', period: 'daily' }),
  ]);
  assert.equal(fetchCount, 1);
  assert.equal(first.fromCache, false);
  assert.equal(first.reading.horoscope, 'Stay calm and focused today.');
  assert.equal(second.reading.horoscope, 'Stay calm and focused today.');

  // Subsequent read hits local cache
  const third = await client.fetchReading({ sign: 'aries', period: 'daily' });
  assert.equal(fetchCount, 1);
  assert.equal(third.fromCache, true);
  assert.equal(third.stale, false);

  // Next day fails upstream -> returns stale reading from yesterday
  now = new Date('2026-12-13T08:00:00Z');
  nextMode = 'server-error';
  const fallback = await client.fetchReading({ sign: 'aries', period: 'daily' });
  assert.equal(fetchCount, 2);
  assert.equal(fallback.fromCache, true);
  assert.equal(fallback.stale, true);
  assert.equal(fallback.reading.horoscope, 'Stay calm and focused today.');

  // Uncached sign failing upstream throws HoroscopeFetchError
  await assert.rejects(
    () => client.fetchReading({ sign: 'taurus', period: 'daily' }),
    (err) => err instanceof HoroscopeFetchError && err.code === 'server' && err.status === 504,
  );

  nextMode = 'invalid';
  await assert.rejects(
    () => client.fetchReading({ sign: 'taurus', period: 'weekly' }),
    (err) => err instanceof HoroscopeFetchError && err.code === 'invalid',
  );
});

test('localizedHoroscopeText uses Hindi/Hinglish translations when present and falls back to English', () => {
  const translated = parseApiResponse(
    {
      data: {
        sign: 'leo',
        period: 'daily',
        date: '2026-12-12',
        horoscope: 'Stay patient and steady.',
        translations: {
          en: 'Stay patient and steady.',
          hi: 'धैर्य और स्थिरता बनाए रखें।',
          hinglish: 'Dhairya aur sthirta banaye rakhein.',
        },
      },
    },
    'leo',
    'daily',
    12345,
  );

  assert.deepEqual(localizedHoroscopeText(translated, 'hi'), {
    text: 'धैर्य और स्थिरता बनाए रखें।',
    isTranslated: true,
  });
  assert.deepEqual(localizedHoroscopeText(translated, 'hinglish'), {
    text: 'Dhairya aur sthirta banaye rakhein.',
    isTranslated: true,
  });
  assert.deepEqual(localizedHoroscopeText(translated, 'en'), {
    text: 'Stay patient and steady.',
    isTranslated: true,
  });

  const englishOnly = parseApiResponse(
    {
      data: {
        sign: 'leo',
        period: 'daily',
        date: '2026-12-12',
        horoscope: 'Stay patient and steady.',
      },
    },
    'leo',
    'daily',
    12345,
  );
  assert.deepEqual(localizedHoroscopeText(englishOnly, 'hi'), {
    text: 'Stay patient and steady.',
    isTranslated: false,
  });
});

test('createHoroscopeClient falls back to direct FreeHoroscopeAPI when proxy fails', async () => {
  const urls = [];
  const client = createHoroscopeClient({
    storage: memoryStorage(),
    now: () => new Date('2026-12-12T08:00:00Z'),
    timezone: () => 'UTC',
    proxyBase: 'https://example.web.app/api/horoscope',
    fetchImpl: async (url) => {
      urls.push(String(url));
      if (String(url).startsWith('https://example.web.app')) {
        return new Response(JSON.stringify({ error: 'Unavailable' }), { status: 502 });
      }
      return new Response(
        JSON.stringify({
          data: {
            sign: 'virgo',
            period: 'daily',
            date: '2026-12-12',
            horoscope: 'Direct reading fallback works.',
          },
        }),
        { status: 200 },
      );
    },
  });

  const result = await client.fetchReading({ sign: 'virgo', period: 'daily' });
  assert.equal(urls.length, 2);
  assert.match(urls[0], /^https:\/\/example\.web\.app\/api\/horoscope\?/);
  assert.match(urls[1], /^https:\/\/freehoroscopeapi\.com\/api\/v1\/get-horoscope\/daily\?sign=virgo$/);
  assert.equal(result.reading.horoscope, 'Direct reading fallback works.');
});

test('forecast dates use the service’s India boundary and reject invalid calendar values', () => {
  assert.equal(periodBucketKey('daily', new Date('2026-12-12T18:29:59Z')), '2026-12-12');
  assert.equal(periodBucketKey('daily', new Date('2026-12-12T18:30:00Z')), '2026-12-13');
  assert.equal(readingBucketKey('weekly', '2025-12-29'), '2026-W01');
  assert.equal(readingBucketKey('monthly', '2026-12'), '2026-12');
  assert.equal(readingBucketKey('daily', '2026-02-29'), null);
});

function dailyPayload(sign, date, horoscope = `Forecast for ${sign}`) {
  return { data: { sign, date, period: 'daily', horoscope } };
}

test('rollover keeps old forecasts dated and rejects a future or wrong-sign response', async () => {
  const storage = memoryStorage();
  let payload = dailyPayload('aries', '2026-12-12');
  const client = createHoroscopeClient({
    storage,
    proxyBase: '',
    now: () => new Date('2026-12-12T18:45:00Z'),
    fetchImpl: async () => Response.json(payload),
  });
  const request = { sign: 'aries', period: 'daily' };
  const previous = await client.fetchReading(request);
  assert.equal(previous.stale, true);
  assert.equal(previous.reading.bucketKey, '2026-12-12');
  assert.equal(await client.getCached('aries', 'daily'), null);

  payload = dailyPayload('aries', '2026-12-14');
  assert.equal((await client.fetchReading(request)).reading.date, '2026-12-12');
  payload = dailyPayload('taurus', '2026-12-13');
  assert.equal((await client.fetchReading(request)).reading.sign, 'aries');
  payload = dailyPayload('aries', '2026-12-13');
  assert.equal((await client.fetchReading(request)).stale, false);
  assert.equal((await client.getCached('aries', 'daily')).date, '2026-12-13');
});

test('concurrent forecasts persist both entries and preserve a newer same-sign result', async () => {
  const pending = new Map();
  let now = new Date('2026-12-12T08:00:00Z');
  const client = createHoroscopeClient({
    storage: memoryStorage(),
    proxyBase: '',
    now: () => now,
    fetchImpl: url => new Promise(resolve => {
      const sign = new URL(url).searchParams.get('sign');
      const requests = pending.get(sign) ?? [];
      requests.push(resolve);
      pending.set(sign, requests);
    }),
  });
  const aries = { sign: 'aries', period: 'daily' };
  const older = client.fetchReading(aries);
  const taurus = client.fetchReading({ sign: 'taurus', period: 'daily' });
  await new Promise(setImmediate);
  now = new Date('2026-12-12T08:00:01Z');
  const newer = client.fetchReading({ ...aries, forceRefresh: true });
  await new Promise(setImmediate);

  pending.get('aries')[1](Response.json(dailyPayload('aries', '2026-12-12', 'Latest reading')));
  pending.get('taurus')[0](Response.json(dailyPayload('taurus', '2026-12-12')));
  await Promise.all([newer, taurus]);
  pending.get('aries')[0](Response.json(dailyPayload('aries', '2026-12-12', 'Earlier reading')));
  assert.equal((await older).reading.horoscope, 'Latest reading');
  assert.equal((await client.getCached('aries', 'daily')).horoscope, 'Latest reading');
  assert.equal((await client.getCached('taurus', 'daily')).sign, 'taurus');
});

test('a proxy timeout gives the direct fallback an independent request', async () => {
  const requests = [];
  const client = createHoroscopeClient({
    storage: memoryStorage(),
    now: () => new Date('2026-12-12T08:00:00Z'),
    proxyBase: 'https://example.web.app/api/horoscope',
    timeoutMs: 10,
    fetchImpl: async (url, { signal }) => {
      requests.push(signal);
      if (url.startsWith('https://example.web.app')) {
        return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
      }
      assert.equal(signal.aborted, false);
      return Response.json(dailyPayload('aries', '2026-12-12'));
    },
  });
  assert.equal((await client.fetchReading({ sign: 'aries', period: 'daily' })).stale, false);
  assert.equal(requests.length, 2);
  assert.notEqual(requests[0], requests[1]);
});

test('a reading fetched by the launcher is available in the app offline', async () => {
  const client = createHoroscopeClient({
    storage: memoryStorage(),
    now: () => new Date('2026-12-12T08:00:00Z'),
    proxyBase: '',
    fetchImpl: async () => { throw new Error('offline'); },
  });
  await client.seedDailyReading('aries', dailyPayload('aries', '2026-12-12'), 500);
  assert.equal((await client.fetchReading({ sign: 'aries', period: 'daily' })).stale, false);
  await assert.rejects(() => client.seedDailyReading('taurus', dailyPayload('aries', '2026-12-12'), 500));
  await client.seedDailyReading('taurus', dailyPayload('taurus', '2026-12-13'), 500);
  assert.equal(await client.getCached('taurus', 'daily'), null);
});
