import type { QuizDifficulty } from './quiz-content';

export type QuizMode = 'journey' | 'quick' | 'revision' | 'together' | 'turns';
export type QuizMastery = { revision: string; seen: number; wrong: number; lastSeen: string; stage: number; lastRecall: string | null; due: string; mastered: boolean };
export type QuizRound = { id: string; mode: QuizMode; topic: string; difficulty: QuizDifficulty | 'any'; score: number; total: number; date: string; completedAt?: string; playerScores: number[]; players: string[] };
type Lesson = { complete: boolean; best: number };
type Totals = { soloRounds: number; familyRounds: number; answered: number; correct: number };
export type QuizAccountData = {
  mastery: Record<string, QuizMastery>;
  bookmarks: Record<string, boolean>;
  lessons: Record<string, Lesson>;
  bests: Record<string, number>;
  history: QuizRound[];
  totals: Totals;
  legacyTotals?: Totals;
};
export type QuizOperation =
  | { type: 'answer'; id: string; revision: string; date: string; correct: boolean }
  | { type: 'bookmark'; id: string; saved: boolean }
  | { type: 'round'; round: QuizRound; lesson?: string }
  | { type: 'import'; data: QuizAccountData };

export function emptyQuizAccount(): QuizAccountData {
  return { mastery: {}, bookmarks: {}, lessons: {}, bests: {}, history: [],
    totals: { soloRounds: 0, familyRounds: 0, answered: 0, correct: 0 } };
}

export const masteryKey = (id: string, revision: string) => `${id}:${revision}`;
export const familyMode = (mode: QuizMode) => mode === 'together' || mode === 'turns';

function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
}

export function advanceMastery(previous: QuizMastery | undefined, revision: string, correct: boolean, date: string): QuizMastery {
  const old = previous?.revision === revision ? previous : undefined;
  let stage = old?.stage ?? 0;
  let recall = old?.lastRecall ?? null;
  let due = old?.due ?? date;
  if (!old || date >= old.lastSeen) {
    if (!correct) { stage = 0; due = shift(date, 1); }
    else if (recall === null || recall < date) {
      stage = Math.min(stage + 1, 3);
      recall = date;
      due = shift(date, [1, 3, 7][stage - 1]);
    }
  }
  return { revision, seen: (old?.seen ?? 0) + 1, wrong: (old?.wrong ?? 0) + Number(!correct),
    lastSeen: old && old.lastSeen > date ? old.lastSeen : date, stage, lastRecall: recall, due, mastered: stage >= 3 };
}

function bests(a: Record<string, number>, b: Record<string, number>) {
  return Object.fromEntries(Object.entries({ ...a, ...b }).map(([key]) => [key, Math.max(a[key] ?? 0, b[key] ?? 0)]));
}

function lessons(a: Record<string, Lesson>, b: Record<string, Lesson>) {
  return Object.fromEntries(Object.entries({ ...a, ...b }).map(([key]) => [key, {
    complete: !!(a[key]?.complete || b[key]?.complete),
    best: Math.max(a[key]?.best ?? 0, b[key]?.best ?? 0),
  }]));
}

function completionTime(round: QuizRound) {
  return (round.completedAt ? Date.parse(round.completedAt) : Number(round.id.split('-')[1])) || 0;
}

function history(rounds: QuizRound[]) {
  return [...new Map(rounds.map(round => [round.id, round])).values()]
    .sort((a, b) => b.date.localeCompare(a.date) || completionTime(b) - completionTime(a) || b.id.localeCompare(a.id)).slice(0, 50);
}

export function privateRound(round: QuizRound): QuizRound {
  return { ...round, players: round.playerScores.map((_, index) => `Player ${index + 1}`) };
}

export function applyQuizOperations(base: QuizAccountData, ops: QuizOperation[]): QuizAccountData {
  let next = base;
  for (const op of ops) {
    switch (op.type) {
      case 'answer': {
        const key = masteryKey(op.id, op.revision);
        const current = next.mastery[key];
        next = { ...next, mastery: { ...next.mastery, [key]: advanceMastery(current, op.revision, op.correct, op.date) } };
        break;
      }
      case 'bookmark':
        next = { ...next, bookmarks: { ...next.bookmarks, [op.id]: op.saved } };
        break;
      case 'round': {
        const round = privateRound(op.round);
        if (next.history.some(item => item.id === round.id)) break;
        const family = familyMode(round.mode);
        const key = `${round.mode}:${round.topic}:${round.difficulty}:${round.total}`;
        next = {
          ...next, history: history([...next.history, round]),
          totals: { soloRounds: next.totals.soloRounds + Number(!family),
            familyRounds: next.totals.familyRounds + Number(family),
            answered: next.totals.answered + (family ? 0 : round.total),
            correct: next.totals.correct + (family ? 0 : round.score) },
          lessons: op.lesson ? lessons(next.lessons, { [op.lesson]: { complete: true, best: round.score } }) : next.lessons,
          bests: round.mode === 'quick' ? bests(next.bests, { [key]: round.score }) : next.bests,
        };
        break;
      }
      case 'import': {
        const data = op.data;
        const mastery = { ...data.mastery, ...next.mastery };
        for (const [key, entry] of Object.entries(data.mastery)) {
          const old = mastery[key];
          if (entry.lastSeen > old.lastSeen || (entry.lastSeen === old.lastSeen && entry.seen > old.seen)) mastery[key] = entry;
        }
        const oldBaseline = next.legacyTotals ?? emptyQuizAccount().totals;
        const legacyTotals = {
          soloRounds: Math.max(oldBaseline.soloRounds, data.totals.soloRounds),
          familyRounds: Math.max(oldBaseline.familyRounds, data.totals.familyRounds),
          answered: Math.max(oldBaseline.answered, data.totals.answered),
          correct: Math.max(oldBaseline.correct, data.totals.correct),
        };
        next = { mastery, legacyTotals, bookmarks: { ...data.bookmarks, ...next.bookmarks },
          lessons: lessons(next.lessons, data.lessons), bests: bests(next.bests, data.bests),
          history: history([...data.history.map(privateRound), ...next.history]),
          totals: {
            soloRounds: next.totals.soloRounds - oldBaseline.soloRounds + legacyTotals.soloRounds,
            familyRounds: next.totals.familyRounds - oldBaseline.familyRounds + legacyTotals.familyRounds,
            answered: next.totals.answered - oldBaseline.answered + legacyTotals.answered,
            correct: next.totals.correct - oldBaseline.correct + legacyTotals.correct,
          } };
        break;
      }
    }
  }
  return next;
}
