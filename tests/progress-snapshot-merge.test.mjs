import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyDailyProgress, applyReceipts } from '../src/features/progress/model.ts';
import { mergeProgressSnapshots } from '../src/features/progress/snapshot-merge.ts';

const at = value => new Date(value);
const start = at('2026-01-01T00:00:00Z');
const quiz = { id: 'q1', kind: 'quiz', completedAt: '2026-01-01T01:00:00Z' };
const ritual = { id: 'r1', kind: 'ritual', startedAt: '2026-01-01T01:00:00Z', breathingAt: '2026-01-01T01:05:00Z', completedAt: '2026-01-01T01:10:00Z' };

test('recognizes identical and safely extended snapshots', () => {
  const initial = emptyDailyProgress(start, 'UTC');
  const next = applyReceipts(initial, [quiz], at('2026-01-01T02:00:00Z'));
  assert.deepEqual(mergeProgressSnapshots(next, initial), next);
  assert.deepEqual(mergeProgressSnapshots(next, next), next);
});

test('combines diverging same-day histories and awards each activity once', () => {
  const initial = emptyDailyProgress(start, 'UTC');
  const left = applyReceipts(initial, [quiz], at('2026-01-01T02:00:00Z'));
  const right = applyReceipts(initial, [ritual], at('2026-01-01T02:00:00Z'));
  const merged = mergeProgressSnapshots(left, right);
  assert.equal(merged.balance, 20);
  assert.equal(merged.total, 1);
  assert.equal(merged.tree.level, 1);
  assert.deepEqual(mergeProgressSnapshots(merged, right), merged);
  assert.deepEqual(mergeProgressSnapshots(merged, left), merged);
  assert.equal(left.days['2026-01-01'].quiz, true);
  assert.equal(right.days['2026-01-01'].ritual, true);
});

test('a late offline activity removes the same day deduction from the account ledger', () => {
  const initial = emptyDailyProgress(start, 'UTC');
  const first = applyReceipts(initial, [quiz, ritual], at('2026-01-01T02:00:00Z'));
  const offline = applyReceipts(first, [{ ...quiz, id: 'q2', completedAt: '2026-01-02T02:00:00Z' }], at('2026-01-02T03:00:00Z'));
  const account = applyReceipts(first, [], at('2026-01-03T03:00:00Z'));
  assert.equal(account.balance, 10);
  const merged = mergeProgressSnapshots(account, offline);
  assert.equal(merged.balance, 30);
  assert.equal(merged.ledger.some(e => e.kind === 'missed'), false);
  assert.equal(merged.days['2026-01-02'].quiz, true);
});

test('an empty returning device restores the account snapshot as saved', () => {
  const account = applyReceipts(emptyDailyProgress(start, 'UTC'), [quiz, ritual], at('2026-01-01T02:00:00Z'));
  const fresh = emptyDailyProgress(at('2026-01-08T00:00:00Z'), 'Asia/Kolkata');
  assert.deepEqual(mergeProgressSnapshots(account, fresh), account);
});

test('retains earned legacy and modern points on different days', async () => {
  const legacyModel = await import('../src/features/progress/legacy-model.ts');
  const model = await import('../src/features/progress/model.ts');
  const triple = day => ({
    id: `ritual-${day}`, kind: 'ritual', startedAt: `${day}T01:00:00Z`,
    breathingAt: `${day}T01:01:00Z`, completedAt: `${day}T01:02:00Z`,
  });
  const old = legacyModel.applyReceipts(legacyModel.emptyDailyProgress(start, 'UTC'),
    [{ ...quiz, completedAt: '2026-01-03T01:00:00Z' }, triple('2026-01-03')], at('2026-01-03T02:00:00Z'));
  const account = model.migrateDailyProgress(old, [], at('2026-01-04T02:00:00Z'), 'UTC');
  const incoming = applyReceipts(emptyDailyProgress(start, 'UTC'), [quiz], at('2026-01-03T02:00:00Z'));
  const merged = mergeProgressSnapshots(account, incoming);
  assert.equal(merged.balance, 30);
  assert.deepEqual(merged.ledger.filter(e => e.amount > 0).map(e => e.id), ['quiz:2026-01-01', 'daily:2026-01-03']);
});

test('guest adoption survives interruption and never transfers to a different account', async () => {
  const { accountProgressKey, selectProgressStorage } = await import('../src/features/progress/account-storage.ts');
  const { PROGRESS_KEY } = await import('../src/features/progress/model.ts');
  const now = at('2026-01-01T02:00:00Z');
  const guest = applyReceipts(emptyDailyProgress(start, 'UTC'), [quiz], now);
  const data = new Map([[PROGRESS_KEY, JSON.stringify(guest)]]);
  let fail = true;
  const storage = {
    async getItem(key) { return data.get(key) ?? null; },
    async setItem(key, value) {
      if (key === accountProgressKey('first') && fail) throw Error('interrupted');
      data.set(key, value);
    },
    async removeItem(key) { data.delete(key); },
  };
  const select = uid => selectProgressStorage(storage, uid, now, 'UTC');
  await assert.rejects(select('first'), /interrupted/);
  await select('second');
  assert.equal(data.has(accountProgressKey('second')), false);
  fail = false;
  assert.equal(await select('first'), accountProgressKey('first'));
  assert.deepEqual(JSON.parse(data.get(accountProgressKey('first'))), guest);
  assert.equal(await select(), accountProgressKey('first'));
  assert.equal(await select('second'), accountProgressKey('second'));
  assert.equal(data.has(accountProgressKey('second')), false);
  assert.equal(data.has(PROGRESS_KEY), false);
});
