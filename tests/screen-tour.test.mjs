import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  SCREEN_TOUR_IDS,
  SCREEN_TOUR_KEY,
  SCREEN_TOUR_VERSIONS,
  bootstrapScreenTours,
  createScreenTourWriter,
  emptyScreenTourRecord,
  isScreenTourCompleted,
  markScreenTourCompleted,
  parseScreenTourRecord,
} from '../src/features/screen-tour/model.ts';
import { tourStepCopy, tourUiCopy, formatStepOf } from '../src/features/screen-tour/copy.ts';
import { SCREEN_TOURS } from '../src/features/screen-tour/tours.ts';

const srcRoot = fileURLToPath(new URL('../src/', import.meta.url));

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

test('all screen tour ids have definitions and valid localized copy in en/hi/hinglish', () => {
  for (const screenId of SCREEN_TOUR_IDS) {
    const def = SCREEN_TOURS[screenId];
    assert.ok(def && def.steps.length > 0, `Missing steps for ${screenId}`);
    for (const step of def.steps) {
      const title = tourStepCopy[step.titleKey];
      const body = tourStepCopy[step.bodyKey];
      assert.ok(title && title.en && title.hi && title.hinglish, `Missing title copy for ${step.titleKey}`);
      assert.ok(body && body.en && body.hi && body.hinglish, `Missing body copy for ${step.bodyKey}`);
    }
  }
  for (const key of Object.keys(tourUiCopy)) {
    const val = tourUiCopy[key];
    assert.ok(val.en && val.hi && val.hinglish, `Missing UI copy for ${key}`);
  }
  assert.equal(formatStepOf(2, 5, 'en'), 'Step 2 of 5');
  assert.equal(formatStepOf(2, 5, 'hi'), 'चरण 2, कुल 5');
  assert.equal(formatStepOf(2, 5, 'hinglish'), 'Step 2 / 5');
});

test('screen tour persistence tracks screens independently and recovers from corrupt storage', async () => {
  assert.deepEqual(parseScreenTourRecord(null), emptyScreenTourRecord());
  assert.deepEqual(parseScreenTourRecord('{bad-json'), emptyScreenTourRecord());
  assert.deepEqual(parseScreenTourRecord(JSON.stringify({ version: 99 })), emptyScreenTourRecord());

  const storage = memoryStorage();
  const initial = await bootstrapScreenTours(storage);
  assert.equal(isScreenTourCompleted(initial, 'home'), false);
  assert.equal(isScreenTourCompleted(initial, 'jaap-hub'), false);

  let published = initial;
  const write = createScreenTourWriter(storage, initial, (next) => {
    published = next;
  });

  await Promise.all([
    write((cur) => markScreenTourCompleted(cur, 'home')),
    write((cur) => markScreenTourCompleted(cur, 'quiz-hub')),
  ]);

  assert.equal(isScreenTourCompleted(published, 'home'), true);
  assert.equal(isScreenTourCompleted(published, 'quiz-hub'), true);
  assert.equal(isScreenTourCompleted(published, 'jaap-hub'), false);
  assert.equal(published.completed.home, SCREEN_TOUR_VERSIONS.home);

  const reloaded = await bootstrapScreenTours(storage);
  assert.equal(isScreenTourCompleted(reloaded, 'home'), true);
  assert.equal(isScreenTourCompleted(reloaded, 'quiz-hub'), true);
  assert.equal(isScreenTourCompleted(reloaded, 'jaap-hub'), false);
  assert.ok(await storage.getItem(SCREEN_TOUR_KEY));
});

test('updating a guide replays only that screen once for returning users', () => {
  const saved = parseScreenTourRecord(JSON.stringify({
    version: 1,
    completed: { home: 1, 'jaap-hub': 1, 'jaap-practice': 1 },
  }));

  // The home guide gained two cards, so returning users see the new version once.
  assert.equal(isScreenTourCompleted(saved, 'home'), false);
  assert.equal(isScreenTourCompleted(markScreenTourCompleted(saved, 'home'), 'home'), true);

  for (const id of ['jaap-hub', 'jaap-practice']) {
    assert.equal(isScreenTourCompleted(saved, id), false);
    assert.ok(SCREEN_TOURS[id].steps.some(step => step.bodyKey === 'jaap.sound.body'));
    assert.equal(isScreenTourCompleted(markScreenTourCompleted(saved, id), id), true);
  }
});

test('every tour step targets a mounted TourTarget in the app source', () => {
  const source = appSourceFiles(srcRoot)
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');

  for (const [screenId, def] of Object.entries(SCREEN_TOURS)) {
    for (const step of def.steps) {
      const mounted =
        source.includes(`id="${step.targetId}"`) || source.includes(`id='${step.targetId}'`);
      assert.ok(mounted, `Tour "${screenId}" references missing target "${step.targetId}"`);
    }
  }
});

function appSourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules') return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return appSourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}
