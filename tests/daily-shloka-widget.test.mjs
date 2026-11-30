import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const exports = {};
const source = readFileSync(new URL('../src/data/daily-practice.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS,
  target: ts.ScriptTarget.ES2022,
} }).outputText;

function localDateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

runInNewContext(compiled, {
  exports,
  require(name) {
    if (name === '../../shared/content') return require('../shared/content.ts');
    if (name === './gita-verses') return {
      localDateKey,
      getDailyGitaVerse: date => ({ id: localDateKey(date), meaning: 'First sentence. Second sentence.' }),
    };
    throw new Error(`Unexpected dependency ${name}`);
  },
});

const { dailyShlokaWindow, selectDailyPractice } = exports;

test('the widget and Morning Ritual choose the same cached release for each day', () => {
  const old = { id: 'old', narration: {}, meaning: 'पहला वाक्य।दूसरा वाक्य।' };
  const today = { id: 'today', narration: {}, meaning: 'Today.' };
  const upcoming = { id: 'upcoming', narration: {}, meaning: 'Upcoming.' };
  const days = {
    '2026-12-29': old,
    '2026-12-30': { id: 'text-only', meaning: 'Text only.' },
    '2027-01-01': today,
    '2027-01-03': upcoming,
  };
  const window = dailyShlokaWindow(days, new Date(2027, 0, 1));

  assert.equal(window[0].day, '2026-12-31');
  assert.equal(window[0].practice.id, old.id);
  assert.equal(window[0].summary, 'पहला वाक्य।');
  assert.equal(window[0].practice.meaning, old.meaning);
  assert.equal(window[1].practice.id, today.id);
  assert.equal(window[2].practice.id, today.id);
  assert.equal(window[3].practice.id, upcoming.id);
  assert.equal(window.at(-1).day, '2027-01-07');
  for (const entry of window) {
    assert.equal(entry.practice.id, selectDailyPractice(days, entry.day).id);
    assert.equal('narration' in entry.practice, false);
  }
});

test('an empty cache uses the bundled fallback for each local date', () => {
  const window = dailyShlokaWindow({}, new Date(2028, 1, 29));
  assert.equal(window[1].practice.id, '2028-02-29');
  assert.equal(window[2].practice.id, '2028-03-01');
  assert.equal(window[2].summary, 'First sentence.');
});
