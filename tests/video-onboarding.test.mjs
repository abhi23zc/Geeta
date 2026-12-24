import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  bootstrapVideoOnboarding,
  createVideoOnboardingWriter,
  emptyVideoOnboardingRecord,
  isVideoOnboardingSeen,
  markVideoOnboardingSeen,
  parseVideoOnboardingRecord,
  VIDEO_ONBOARDING_IDS,
  VIDEO_ONBOARDING_KEY,
} from '../src/features/video-onboarding/model.ts';
import { videoGuideMeta, videoGuideUiCopy } from '../src/features/video-onboarding/copy.ts';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    async getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    async setItem(key, value) {
      data.set(key, value);
    },
  };
}

test('video onboarding ids have localized copy in en, hi, and hinglish', () => {
  for (const id of VIDEO_ONBOARDING_IDS) {
    const meta = videoGuideMeta[id];
    assert.ok(meta, `missing meta for ${id}`);
    for (const locale of ['en', 'hi', 'hinglish']) {
      assert.ok(meta.badge[locale].trim().length > 0, `empty badge for ${id}.${locale}`);
      assert.ok(meta.title[locale].trim().length > 0, `empty title for ${id}.${locale}`);
      assert.ok(meta.subtitle[locale].trim().length > 0, `empty subtitle for ${id}.${locale}`);
    }
  }
  for (const [key, entry] of Object.entries(videoGuideUiCopy)) {
    for (const locale of ['en', 'hi', 'hinglish']) {
      assert.ok(entry[locale].trim().length > 0, `empty UI copy for ${key}.${locale}`);
    }
  }
});

test('bundled video onboarding MP4 assets exist on disk', () => {
  for (const id of VIDEO_ONBOARDING_IDS) {
    const file = path.resolve(`assets/videos/onboarding-${id}.mp4`);
    assert.ok(fs.existsSync(file), `missing video asset ${file}`);
    assert.ok(fs.statSync(file).size > 100_000, `video asset looks too small: ${file}`);
  }
});

test('video onboarding tracks home, quiz, and jaap independently and recovers from corrupt storage', async () => {
  const corrupt = memoryStorage({ [VIDEO_ONBOARDING_KEY]: '{not-json' });
  const loadedCorrupt = await bootstrapVideoOnboarding(corrupt);
  assert.deepEqual(loadedCorrupt, emptyVideoOnboardingRecord());

  const storage = memoryStorage();
  const initial = await bootstrapVideoOnboarding(storage);
  assert.equal(isVideoOnboardingSeen(initial, 'home'), false);
  assert.equal(isVideoOnboardingSeen(initial, 'quiz'), false);
  assert.equal(isVideoOnboardingSeen(initial, 'jaap'), false);

  const published = [];
  const write = createVideoOnboardingWriter(storage, initial, (rec) => published.push(rec));
  const afterHome = await write((r) => markVideoOnboardingSeen(r, 'home'));

  assert.equal(isVideoOnboardingSeen(afterHome, 'home'), true);
  assert.equal(isVideoOnboardingSeen(afterHome, 'quiz'), false);
  assert.equal(isVideoOnboardingSeen(afterHome, 'jaap'), false);

  const reloaded = parseVideoOnboardingRecord(await storage.getItem(VIDEO_ONBOARDING_KEY));
  assert.equal(isVideoOnboardingSeen(reloaded, 'home'), true);
  assert.equal(isVideoOnboardingSeen(reloaded, 'quiz'), false);
  assert.equal(isVideoOnboardingSeen(reloaded, 'jaap'), false);
  assert.equal(published.length, 1);
});
