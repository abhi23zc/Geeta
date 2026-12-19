import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compileBank, TOPICS } from '../src/features/quiz/bank.ts';
import { publishQuizDraft, readQuiz } from '../shared/quiz-content.ts';
import { applyQuizOperations, emptyQuizAccount, masteryKey } from '../shared/quiz-progress.ts';
import { reconcileBank, startSession, submitAnswer, emptyProgress } from '../src/features/quiz/engine.ts';

const source = Object.fromEntries(await Promise.all(TOPICS.map(async topic => [
  topic.id, JSON.parse(await readFile(new URL(`../src/features/quiz/content/${topic.id}.json`, import.meta.url))),
])));
const bank = compileBank(source);

test('first release preserves all compiled questions and accepts additional lessons', () => {
  const first = publishQuizDraft(bank, 'first');
  assert.deepEqual(first.questions, bank.questions);
  assert.deepEqual(first.lessons, bank.lessons);
  const draft = structuredClone(bank);
  const original = draft.lessons[0];
  const id = 'ramayana-extra';
  const extra = original.questionIds.map((old, i) => {
    const q = draft.questions.find(item => item.id === old);
    return { ...q, id: `extra-${i}`, lesson: id, prompt: Object.fromEntries(Object.entries(q.prompt).map(([lang, text]) => [lang, `${text} extra`])) };
  });
  draft.questions.push(...extra);
  draft.lessons.push({ id, topic: original.topic, number: 21, questionIds: extra.map(q => q.id) });
  assert.equal(publishQuizDraft(draft, 'second').questions.length, 605);
  extra[0].lesson = '';
  assert.throws(() => publishQuizDraft(draft, 'bad'), /Assign question/);
  assert.throws(() => readQuiz({ ...bank, version: 2 }), /format/);
});

test('rollback restores earlier mastery and archival retains bookmarks and frozen rounds', () => {
  const active = startSession(bank, emptyProgress(), { mode: 'journey', lesson: bank.lessons[0].id });
  const question = active.questions[0];
  const progress = submitAnswer({ ...emptyProgress(), active, saved: [question.id] }, question.correct, '2026-12-01');
  const draft = structuredClone(bank);
  draft.topics[0].archived = true;
  const next = reconcileBank(progress, publishQuizDraft(draft, 'archived'));
  assert.deepEqual(next.saved, [question.id]);
  assert.equal(next.questions[question.id], undefined);
  assert.deepEqual(next.active, progress.active);
  assert.deepEqual(reconcileBank(next, bank).questions[question.id], progress.questions[question.id]);
});

test('progress retains revisions and lifetime totals, evicts old summaries, and strips family names', () => {
  const ops = [
    { type: 'answer', id: 'q1', revision: 'r1', date: '2026-12-01', correct: true },
    { type: 'answer', id: 'q1', revision: 'r2', date: '2026-12-02', correct: false },
    { type: 'bookmark', id: 'q1', saved: true },
    { type: 'bookmark', id: 'q1', saved: false },
  ];
  for (let i = 1; i <= 53; i++) ops.push({ type: 'round', round: {
    id: `quiz-${i}`, mode: 'quick', score: 3, total: 5, date: '2026-12-02', topic: 'all', difficulty: 'any',
    players: [], playerScores: [],
  }});
  ops.push({ type: 'round', round: { id: 'quiz-family', mode: 'turns', score: 8, total: 10, date: '2026-12-03',
    topic: 'all', difficulty: 'any', players: ['Local name 1', 'Local name 2'], playerScores: [5, 3] } });
  const next = applyQuizOperations(emptyQuizAccount(), ops);
  assert.equal(next.history.length, 50);
  assert.deepEqual(next.history[0].players, ['Player 1', 'Player 2']);
  assert.deepEqual(next.totals, { soloRounds: 53, familyRounds: 1, answered: 265, correct: 159 });
  assert.equal(next.bookmarks.q1, false);
  assert.equal(next.mastery[masteryKey('q1', 'r1')].stage, 1);
  assert.equal(next.mastery[masteryKey('q1', 'r2')].stage, 0);
});
