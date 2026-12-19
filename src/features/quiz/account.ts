import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from 'firebase/auth';
import { applyQuizOperations, emptyQuizAccount, familyMode, masteryKey, privateRound, type QuizAccountData, type QuizOperation } from '../../../shared/quiz-progress';
import { dateKey, emptyProgress } from './engine';
import { QUIZ_SYNC_BATCH_SIZE } from './sync-schedule';
import { quizRequest } from './delivery';
import { quizKV } from './kv';
import { parseProgress, QUIZ_STORAGE_KEY } from './storage';
import type { QuizBank, QuizProgress } from './types';

const claimKey = 'geeta:quiz-guest-claim-v1';
const guestKey = 'geeta:quiz-guest-v2';
const key = (uid: string) => `geeta:quiz-account-v1:${uid}`;
export const newQuizId = () => `${Date.now().toString(36)}-${Array.from({ length: 4 }, () => Math.random().toString(36).slice(2)).join('')}`;

export type QuizLocal = {
  progress: QuizProgress;
  device: string;
  epoch: number | null;
  ack: number;
  lastSyncAttemptAt?: number;
  lastAttemptedResetId?: string;
  base: QuizAccountData;
  operations: QuizOperation[];
  importedGuest?: string;
  resetId?: string;
};

export async function readQuizLocal(uid?: string): Promise<QuizLocal> {
  const claim = uid ? null : await readGuestClaim();
  const raw = await quizKV.getItem(uid ? key(uid) : guestKey);
  if (raw) {
    const local = JSON.parse(raw) as QuizLocal;
    if (local.device !== claim?.guestId) {
      local.progress = parseProgress(JSON.stringify(local.progress));
      return local;
    }
  }
  const legacy = uid || claim ? null : await AsyncStorage.getItem(QUIZ_STORAGE_KEY);
  return newQuizLocal(parseProgress(legacy));
}

export function newQuizLocal(progress = emptyProgress()): QuizLocal {
  return { progress, device: newQuizId(), epoch: null, ack: 0, base: emptyQuizAccount(), operations: [] };
}

export async function saveQuizLocal(uid: string | undefined, state: QuizLocal) {
  await quizKV.setItem(uid ? key(uid) : guestKey, JSON.stringify(state));
}

export async function quizRewardInbox(uid?: string) {
  return (await readQuizLocal(uid)).progress.pendingRewards ?? [];
}

export function hasGuestQuizData(progress: QuizProgress) {
  return !!(progress.totals.soloRounds || progress.totals.familyRounds || progress.saved.length ||
    Object.keys(progress.questions).length || Object.keys(progress.lessons).length ||
    progress.active || progress.pendingRewards?.length);
}

type GuestClaim = { uid: string; guestId: string; progress: QuizProgress };
async function readGuestClaim(): Promise<GuestClaim | null> {
  const raw = await quizKV.getItem(claimKey);
  return raw ? JSON.parse(raw) as GuestClaim : null;
}

export async function quizImportAvailable(uid: string) {
  const claim = await readGuestClaim();
  if (claim) return claim.uid === uid;
  return hasGuestQuizData((await readQuizLocal()).progress);
}

export async function recoverQuizGuestClaim(uid: string, state: QuizLocal) {
  const claim = await readGuestClaim();
  return claim?.uid === uid ? claimQuizGuest(uid, state) : state;
}

export async function claimQuizGuest(uid: string, state: QuizLocal) {
  let claim = await readGuestClaim();
  if (claim && claim.uid !== uid) return state;
  if (!claim) {
    const guest = await readQuizLocal();
    if (!hasGuestQuizData(guest.progress)) return state;
    claim = { uid, guestId: guest.device, progress: guest.progress };
    await quizKV.setItem(claimKey, JSON.stringify(claim));
  }
  if (state.importedGuest !== claim.guestId) {
    const p = claim.progress;
    const data = emptyQuizAccount();
    data.mastery = { ...p.previousRevisions,
      ...Object.fromEntries(Object.entries(p.questions).map(([id, q]) => [masteryKey(id, q.revision), q])) };
    data.bookmarks = Object.fromEntries(p.saved.map(id => [id, true]));
    data.lessons = p.lessons;
    data.bests = p.bests;
    data.history = p.history.map(privateRound);
    data.totals = p.totals;
    state = { ...state, importedGuest: claim.guestId, operations: [...state.operations, { type: 'import', data }],
      progress: { ...state.progress, active: state.progress.active ?? (p.active?.phase === 'results' ? null : p.active),
        pendingRewards: [...(state.progress.pendingRewards ?? []), ...(p.pendingRewards ?? [])] } };
    await saveQuizLocal(uid, state);
  }
  await AsyncStorage.removeItem(QUIZ_STORAGE_KEY);
  const remaining = await quizKV.getItem(guestKey);
  if (remaining && (JSON.parse(remaining) as QuizLocal).device === claim.guestId) await quizKV.removeItem(guestKey);
  await quizKV.removeItem(claimKey);
  return state;
}

export function quizOperations(before: QuizProgress, after: QuizProgress): QuizOperation[] {
  const changes: QuizOperation[] = [];
  const was = new Set(before.saved), now = new Set(after.saved);
  for (const id of new Set([...was, ...now])) {
    if (was.has(id) !== now.has(id)) changes.push({ type: 'bookmark', id, saved: now.has(id) });
  }
  const active = after.active;
  const previous = before.active;
  if (active && previous?.id === active.id && !familyMode(active.mode)) {
    const question = active.questions[active.index];
    if (previous.phase === 'question' && active.phase === 'feedback' &&
        question && !previous.answers[question.id] && active.answers[question.id]) {
      changes.push({ type: 'answer', id: question.id, revision: question.revision,
        date: after.questions[question.id]?.lastSeen ?? dateKey(), correct: active.answers[question.id] === question.correct });
    }
  }
  if (active?.phase === 'results' && previous?.phase === 'feedback' && previous.id === active.id) {
    const round = after.history.find(item => item.id === active.id);
    if (round && !before.history.some(item => item.id === round.id)) {
      changes.push({ type: 'round', round: privateRound(round), ...(active.lesson ? { lesson: active.lesson } : {}) });
    }
  }
  return changes;
}

export function materializeQuiz(local: QuizLocal, bank: QuizBank): QuizProgress {
  const data = applyQuizOperations(local.base, local.operations);
  const questions = Object.fromEntries(bank.questions.flatMap(q => {
    const entry = data.mastery[masteryKey(q.id, q.revision)];
    return entry ? [[q.id, entry]] : [];
  }));
  const localRounds = new Map(local.progress.history.map(round => [round.id, round]));
  const active = local.progress.active;
  return { ...local.progress,
    active: active?.phase === 'results' && !data.history.some(item => item.id === active.id) ? null : active,
    questions, saved: Object.keys(data.bookmarks).filter(id => data.bookmarks[id]),
    lessons: data.lessons, bests: data.bests, totals: data.totals,
    history: data.history.map(round => localRounds.get(round.id) ?? round) };
}

export type QuizSyncResponse = { data: QuizAccountData; epoch: number; ack: number };
export async function syncQuiz(user: User, local: QuizLocal) {
  const token = await user.getIdToken();
  const result = await quizRequest(local.resetId ? 'account/reset' : 'account/sync', {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ device: local.device, first: local.ack + 1, epoch: local.epoch,
      operations: local.resetId ? [] : local.operations.slice(0, QUIZ_SYNC_BATCH_SIZE), resetId: local.resetId }),
  });
  const response = JSON.parse(result) as QuizSyncResponse;
  if (!Number.isSafeInteger(response.epoch) || !Number.isSafeInteger(response.ack) ||
      !response.data?.mastery || !Array.isArray(response.data.history)) throw new Error('Invalid progress response.');
  return response;
}
