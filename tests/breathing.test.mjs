import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BREATHING_PHASE_SECONDS, BREATHING_ROUNDS, BREATHING_SESSION_SECONDS, BREATHING_PREPARATION_SECONDS, breathingFrame } from '../src/services/breathing.ts';
import { breathingEntryState, parseRitualCheckpoint } from '../src/services/ritual-checkpoint.ts';

test('three complete 4–4–6 rounds take 42 seconds, excluding preparation', () => {
  assert.deepEqual(BREATHING_PHASE_SECONDS, [4, 4, 6]);
  assert.equal(BREATHING_ROUNDS, 3); assert.equal(BREATHING_SESSION_SECONDS, 42); assert.equal(BREATHING_PREPARATION_SECONDS, 3);
  for (let round = 0; round < 3; round++) {
    for (const [offset, phaseIndex, secondsLeft] of [[0, 0, 4], [3, 0, 1], [4, 1, 4], [7, 1, 1], [8, 2, 6], [13, 2, 1]]) {
      assert.deepEqual(breathingFrame(round * 14 + offset), { phaseIndex, secondsLeft, currentRound: round + 1, complete: false });
    }
  }
  for (const elapsed of [14, 28, 41]) assert.equal(breathingFrame(elapsed).complete, false);
  assert.equal(breathingFrame(42).complete, true); assert.equal(breathingFrame(42).currentRound, 3);
});
test('native completion guards use the same current and legacy duration boundaries', () => {
  const native = readFileSync(new URL('../modules/morning-alarm/android/src/main/java/expo/modules/morningalarm/AlarmPolicy.kt', import.meta.url), 'utf8');
  assert.match(native, new RegExp(`const val BREATHING_SESSION_SECONDS = ${BREATHING_SESSION_SECONDS}\\b`));
  assert.match(native, /const val LEGACY_BREATHING_SESSION_SECONDS = 70\b/);
});
const checkpoint = (elapsed, lifecycle = 'active') => ({ version: 1, sessionId: 'breathing-test', stage: 'breathe', elapsed, preparation: 0, lifecycle });
test('completed new and legacy sessions restore complete without changing their session identity', () => {
  for (const elapsed of [42, 70]) {
    const parsed = parseRitualCheckpoint(JSON.stringify(checkpoint(elapsed, 'complete')), 'breathing-test', 'breathe');
    assert.equal(parsed.elapsed, 42); assert.equal(parsed.sessionId, 'breathing-test');
    assert.deepEqual(breathingEntryState(parsed), { lifecycle: 'complete', elapsed: 42, preparation: 0 });
  }
});
test('partial legacy sessions never gain completion at the shorter boundary', () => {
  for (const elapsed of [0, 14, 28, 41, 42, 50, 69, 70]) for (const lifecycle of ['active', 'paused']) {
    const parsed = parseRitualCheckpoint(JSON.stringify(checkpoint(elapsed, lifecycle)), 'breathing-test', 'breathe');
    assert.ok(parsed); assert.deepEqual(breathingEntryState(parsed), { lifecycle: 'preparing', elapsed: 0, preparation: 3 });
  }
  for (const elapsed of [14, 28, 41, 50, 69]) assert.equal(parseRitualCheckpoint(JSON.stringify(checkpoint(elapsed, 'complete')), 'breathing-test', 'breathe'), null);
});
