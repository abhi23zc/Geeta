import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { quizId } from '../../shared/quiz-content';
import { applyQuizOperations, emptyQuizAccount, privateRound, type QuizAccountData, type QuizOperation, type QuizRound } from '../../shared/quiz-progress';

const shardCount = 16;
type State = Omit<QuizAccountData, 'mastery'>;
const natural = (value: unknown, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
const date = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value && value >= '2000-01-01' && value <= '9998-12-31';
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const modes = ['journey', 'quick', 'revision', 'together', 'turns'];

function parseRound(value: unknown): QuizRound {
  if (!object(value) || typeof value.id !== 'string' || !/^quiz-[a-zA-Z0-9:-]{1,300}$/.test(value.id) ||
      !modes.includes(String(value.mode)) || !quizId(value.topic) ||
      !['any', 'easy', 'medium', 'advanced'].includes(String(value.difficulty)) ||
      (value.completedAt !== undefined && (typeof value.completedAt !== 'string' || value.completedAt.length > 30 || !Number.isFinite(Date.parse(value.completedAt)))) ||
      !natural(value.total, 20) || value.total < 1 || !natural(value.score, value.total) || !date(value.date) ||
      !Array.isArray(value.playerScores) || !value.playerScores.every(score => natural(score, 5)) ||
      (value.mode === 'turns'
        ? value.playerScores.length < 2 || value.playerScores.length > 4 ||
          value.total !== 5 * value.playerScores.length || value.score !== value.playerScores.reduce((sum, score) => sum + score, 0)
        : value.playerScores.length !== 0) ||
      (value.mode === 'journey' && value.total !== 5) || (value.mode === 'together' && value.total !== 10) ||
      (['quick', 'revision'].includes(String(value.mode)) && value.total > 10)) throw new Error('Invalid quiz round.');
  const { id, mode, topic, difficulty, score, total, date: day, completedAt, playerScores } = value as unknown as QuizRound;
  return privateRound({ id, mode, topic, difficulty, score, total, date: day,
    ...(completedAt ? { completedAt } : {}), playerScores, players: [] });
}

function parseImport(value: unknown): QuizAccountData {
  if (!object(value)) throw new Error('Invalid quiz import.');
  const { mastery, bookmarks, lessons, bests, history, totals } = value;
  if (!object(mastery) || !object(bookmarks) || !object(lessons) || !object(bests) ||
      !object(totals) || !Array.isArray(history) || history.length > 50) throw new Error('Invalid quiz import.');
  const clean = emptyQuizAccount();
  for (const [key, item] of Object.entries(mastery)) {
    const [id, revision, extra] = key.split(':');
    if (extra || !quizId(id) || !quizId(revision) || !object(item) || item.revision !== revision ||
        !natural(item.seen) || !natural(item.wrong, item.seen) || !natural(item.stage, 3) ||
        !date(item.lastSeen) || !date(item.due) || !(item.lastRecall === null || date(item.lastRecall)) ||
        item.mastered !== (item.stage >= 3)) throw new Error('Invalid imported quiz mastery.');
    clean.mastery[key] = { revision, seen: item.seen, wrong: item.wrong, stage: item.stage,
      lastSeen: item.lastSeen, due: item.due, lastRecall: item.lastRecall, mastered: item.mastered };
  }
  for (const [key, item] of Object.entries(bookmarks)) {
    if (!quizId(key) || typeof item !== 'boolean') throw new Error('Invalid imported bookmark.');
    clean.bookmarks[key] = item;
  }
  for (const [key, item] of Object.entries(lessons)) {
    if (!quizId(key) || !object(item) || typeof item.complete !== 'boolean' || !natural(item.best, 5)) throw new Error('Invalid imported lesson.');
    clean.lessons[key] = { complete: item.complete, best: item.best };
  }
  for (const [key, item] of Object.entries(bests)) {
    if (!/^quick:[a-zA-Z0-9_-]{1,96}:(any|easy|medium|advanced):([1-9]|10)$/.test(key) || !natural(item, 10)) {
      throw new Error('Invalid imported personal best.');
    }
    clean.bests[key] = item;
  }
  clean.history = history.map(parseRound);
  const { soloRounds, familyRounds, answered, correct } = totals;
  if (!natural(soloRounds) || !natural(familyRounds) || !natural(answered) || !natural(correct, answered)) throw new Error('Invalid imported totals.');
  clean.totals = { soloRounds, familyRounds, answered, correct };
  return clean;
}

function parseOp(value: unknown): QuizOperation {
  if (!object(value)) throw new Error('Invalid quiz change.');
  if (value.type === 'import') return { type: 'import', data: parseImport(value.data) };
  if (value.type === 'round') {
    const round = parseRound(value.round);
    if (round.mode === 'journey' ? !quizId(value.lesson) : value.lesson !== undefined) throw new Error('Invalid completed lesson.');
    return { type: 'round', round, ...(typeof value.lesson === 'string' ? { lesson: value.lesson } : {}) };
  }
  if (quizId(value.id)) {
    if (value.type === 'bookmark' && typeof value.saved === 'boolean') return { type: 'bookmark', id: value.id, saved: value.saved };
    if (value.type === 'answer' && quizId(value.revision) && date(value.date) && typeof value.correct === 'boolean') {
      return { type: 'answer', id: value.id, revision: value.revision, date: value.date, correct: value.correct };
    }
  }
  throw new Error('Invalid quiz change.');
}

export async function syncQuizAccount(db: Firestore, uid: string, input: Record<string, unknown>, reset = false) {
  const { device, first, epoch, operations, resetId } = input;
  if (!quizId(device) || !natural(first) || first < 1 || !(epoch === null || natural(epoch)) ||
      !Array.isArray(operations) || operations.length > 100 || (reset && !quizId(resetId))) {
    throw new Error('Invalid quiz sync request.');
  }
  const ops = operations.map(parseOp);
  const ref = db.doc(`quizAccounts/${uid}`);
  const deletionRef = db.doc(`deletedProgressAccounts/${uid}`);
  const deviceRef = ref.collection('devices').doc(device);
  const shards = Array.from({ length: shardCount }, (_, i) => ref.collection('quizMastery').doc(String(i)));
  return db.runTransaction(async tx => {
    const [deletion, main, deviceDoc, ...parts] = await tx.getAll(deletionRef, ref, deviceRef, ...shards);
    if (deletion.exists) throw new Error('This progress account has been deleted.');
    const currentEpoch = (main.get('epoch') as number | undefined) ?? 0;
    const stored = (main.get('data') as State | undefined) ?? emptyQuizAccount();
    const data: QuizAccountData = { ...stored, mastery: Object.assign({}, ...parts.map(part => part.get('items') ?? {})) };
    const sameDeviceEpoch = deviceDoc.get('epoch') === currentEpoch;
    const ack = sameDeviceEpoch ? (deviceDoc.get('ack') as number) : 0;
    if (reset && deviceDoc.get('resetId') === resetId && resetId) return { data, epoch: currentEpoch, ack };
    if (epoch !== null && epoch !== currentEpoch) return { data, epoch: currentEpoch, ack };
    if (reset) {
      const next = emptyQuizAccount();
      tx.set(ref, { epoch: currentEpoch + 1, data: next });
      tx.set(deviceRef, { epoch: currentEpoch + 1, ack: 0, resetId });
      parts.forEach(part => { if (part.exists) tx.delete(part.ref); });
      return { data: next, epoch: currentEpoch + 1, ack: 0 };
    }
    if (!ops.length) return { data, epoch: currentEpoch, ack };
    if (first > ack + 1) throw new Error('Quiz sync sequence has a gap.');
    const pending = ops.slice(Math.max(0, ack + 1 - first));
    if (!pending.length) return { data, epoch: currentEpoch, ack };
    const next = applyQuizOperations(data, pending);
    const { mastery, ...summary } = next;
    const chunks: QuizAccountData['mastery'][] = Array.from({ length: shardCount }, () => ({}));
    for (const [key, value] of Object.entries(mastery)) {
      const index = createHash('sha256').update(key).digest()[0] % shardCount;
      chunks[index][key] = value;
    }
    if (Buffer.byteLength(JSON.stringify(summary)) > 790000 ||
        chunks.some(chunk => Buffer.byteLength(JSON.stringify(chunk)) > 790000)) throw new Error('Quiz account storage limit reached.');
    for (const [i, chunk] of chunks.entries()) {
      if (JSON.stringify(chunk) !== JSON.stringify(parts[i].get('items') ?? {})) tx.set(shards[i], { items: chunk });
    }
    const nextAck = first + ops.length - 1;
    tx.set(ref, { epoch: currentEpoch, data: summary });
    tx.set(deviceRef, { epoch: currentEpoch, ack: nextAck }, { merge: true });
    return { data: next, epoch: currentEpoch, ack: nextAck };
  });
}
