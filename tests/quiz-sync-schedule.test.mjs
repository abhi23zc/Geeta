import test from 'node:test';
import assert from 'node:assert/strict';
import { canStartQuizSync, QUIZ_SYNC_INTERVAL_MS } from '../src/features/quiz/sync-schedule.ts';

test('automatic quiz sync uses a rolling hour even after restarting the app', () => {
  const now = Date.parse('2026-12-16T16:00:00Z');
  assert.equal(canStartQuizSync(undefined, now, 'automatic'), true);
  const stored = JSON.parse(JSON.stringify({ lastSyncAttemptAt: now }));
  assert.equal(canStartQuizSync(stored.lastSyncAttemptAt, now + 1, 'automatic'), false);
  assert.equal(canStartQuizSync(stored.lastSyncAttemptAt, now + QUIZ_SYNC_INTERVAL_MS - 1, 'automatic'), false);
  assert.equal(canStartQuizSync(stored.lastSyncAttemptAt, now + QUIZ_SYNC_INTERVAL_MS, 'automatic'), true);
  assert.equal(canStartQuizSync(stored.lastSyncAttemptAt, now + 1, 'retry'), true);
  assert.equal(canStartQuizSync(stored.lastSyncAttemptAt, now + 1, 'reset'), true);
});
