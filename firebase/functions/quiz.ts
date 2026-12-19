import { createHash, randomUUID } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type DocumentReference } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { onRequest } from 'firebase-functions/v2/https';
import { publishQuizDraft, questionMeaning, quizId, readQuiz, type QuizDraft, type QuizRelease } from '../../shared/quiz-content';
import { syncQuizAccount } from './quiz-account';

const db = () => getFirestore();
const current = () => db().doc('quizDelivery/current');
const draftRef = () => db().doc('quizDelivery/draft');
const releaseRef = (id: string) => db().doc(`quizReleases/${id}`);
const packageFile = (id: string) => getStorage().bucket().file(`quiz-releases/${id}.json`);
const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

type DraftPointer = { id: string; chunks: number; seed?: Record<string, string> };
class Conflict extends Error {}

function draftPart(id: string, part: number): DocumentReference {
  return db().doc(`quizDraftParts/${id}-${part}`);
}
async function readDraft(pointer: DraftPointer | undefined) {
  if (!pointer) return null;
  const refs = Array.from({ length: pointer.chunks }, (_, i) => draftPart(pointer.id, i));
  const docs = await db().getAll(...refs);
  if (docs.some(d => !d.exists)) throw new Conflict('Draft changed. Reload and retry.');
  return JSON.parse(docs.map(d => d.get('text')).join('')) as QuizDraft;
}

async function saveDraft(input: Record<string, unknown>, actor: string, seed: boolean) {
  const bank = readQuiz(input.draft, false) as QuizDraft;
  if (seed) publishQuizDraft(bank, bank.revision);
  const raw = JSON.stringify(bank);
  if (Buffer.byteLength(raw) > 5_000_000) throw new Error('Quiz draft exceeds the package size limit.');
  const id = randomUUID();
  const parts = raw.match(/[\s\S]{1,64000}/gu)!;
  await db().runTransaction(async tx => {
    const [existingDraft, live] = await tx.getAll(draftRef(), current());
    const previous = existingDraft.data() as DraftPointer | undefined;
    if ((previous?.id ?? null) !== input.expectedDraftId || (seed && (previous || live.exists))) {
      throw new Conflict('Another admin saved first. Reload the draft.');
    }
    const baseline = seed
      ? Object.fromEntries(bank.questions.map(q => [q.id, digest(`${q.revision}:${questionMeaning(q)}`)]))
      : previous?.seed;
    for (const [i, part] of parts.entries()) tx.create(draftPart(id, i), { text: part });
    if (previous) for (let i = 0; i < previous.chunks; i++) tx.delete(draftPart(previous.id, i));
    tx.set(draftRef(), { id, chunks: parts.length, actor, ...(baseline ? { seed: baseline } : {}) });
  });
  return { draftId: id };
}

async function publish(input: Record<string, unknown>, actor: string, restore: boolean) {
  const [liveSnap, draftSnap] = await db().getAll(current(), draftRef());
  const live = liveSnap.data() as QuizRelease | undefined;
  const pointer = draftSnap.data() as DraftPointer | undefined;
  if ((live?.id ?? null) !== input.expectedReleaseId || (pointer?.id ?? null) !== input.expectedDraftId) {
    throw new Conflict('The quiz changed. Reload and retry.');
  }
  const id = randomUUID();
  let bank;
  if (restore) {
    if (!quizId(input.releaseId) || !(await releaseRef(input.releaseId).get()).exists) throw new Error('Release not found.');
    const [raw] = await packageFile(input.releaseId).download();
    bank = readQuiz(JSON.parse(raw.toString()));
    bank.revision = id;
  } else {
    const draft = await readDraft(pointer);
    if (!draft) throw new Error('Create a quiz draft first.');
    bank = publishQuizDraft(draft, id);
    const prev = live ? readQuiz(JSON.parse((await packageFile(live.id).download())[0].toString())) : undefined;
    const previous = new Map(prev?.questions.map(q => [q.id, q]));
    for (const question of bank.questions) {
      const last = previous.get(question.id);
      if (last && last.correct !== question.correct && last.revision === question.revision) {
        throw new Error(`Mark the corrected answer as a change to the tested fact: ${question.id}`);
      }
      if (question.review !== 'reviewed' &&
          (pointer?.seed?.[question.id] !== digest(`${question.revision}:${questionMeaning(question)}`) || (last && last.revision !== question.revision)) &&
          (!last || last.revision !== question.revision || questionMeaning(last) !== questionMeaning(question))) {
        throw new Error(`Review question before publishing: ${question.id}`);
      }
    }
  }
  const raw = JSON.stringify(bank);
  if (Buffer.byteLength(raw) > 5_000_000) throw new Error('Quiz package exceeds the size limit.');
  const file = packageFile(id);
  const release: QuizRelease = { id, digest: digest(raw), publishedAt: new Date().toISOString(), actor,
    questions: bank.questions.length, lessons: bank.lessons.length,
    ...(restore && typeof input.releaseId === 'string' ? { restoredFrom: input.releaseId } : {}) };
  await file.save(raw, { contentType: 'application/json', resumable: false, validation: 'crc32c',
    preconditionOpts: { ifGenerationMatch: 0 } });
  const [verified] = await file.download();
  if (digest(verified) !== release.digest) throw new Error('Quiz package verification failed.');
  await db().runTransaction(async tx => {
    const [latest, latestDraft] = await tx.getAll(current(), draftRef());
    if ((latest.get('id') ?? null) !== input.expectedReleaseId ||
        (latestDraft.get('id') ?? null) !== input.expectedDraftId) throw new Conflict('Another admin saved or published first.');
    tx.create(releaseRef(id), release);
    tx.set(current(), release);
  });
  return { release };
}

export const quizApi = onRequest({ region: 'asia-south1', invoker: 'public', cors: true, maxInstances: 8 }, async (req, res) => {
  const path = req.path.replace(/^\/api\/quiz\//, '');
  try {
    if (req.method === 'GET' && path === 'manifest') {
      const release = (await current().get()).data() as QuizRelease | undefined;
      const publicRelease = release && { id: release.id, digest: release.digest, publishedAt: release.publishedAt };
      res.set('Cache-Control', 'public, max-age=60').json(publicRelease ?? null);
      return;
    }
    if (req.method === 'GET' && path.startsWith('package/')) {
      const id = path.slice('package/'.length);
      if (!quizId(id) || !(await releaseRef(id).get()).exists) { res.sendStatus(404); return; }
      const [raw] = await packageFile(id).download();
      res.set('Cache-Control', 'public, max-age=31536000, immutable').type('json').send(raw);
      return;
    }

    res.set('Cache-Control', 'no-store');
    if (req.method !== 'POST') { res.sendStatus(405); return; }
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    const user = token ? await getAuth().verifyIdToken(token, true).catch(() => null) : null;
    if (!user) { res.sendStatus(401); return; }
    const input = req.body;
    if (!input || typeof input !== 'object' || Array.isArray(input) || (req.rawBody?.length ?? 0) > 5_100_000) {
      res.status(400).json({ error: 'Invalid request.' });
      return;
    }
    if (path === 'account/sync' || path === 'account/reset') {
      if (user.firebase.sign_in_provider !== 'google.com') { res.sendStatus(403); return; }
      res.json(await syncQuizAccount(db(), user.uid, input, path === 'account/reset'));
      return;
    }
    if (user.admin !== true) { res.sendStatus(403); return; }
    if (path === 'admin/load') {
      const [pointer, live, history] = await Promise.all([
        draftRef().get(), current().get(), db().collection('quizReleases').orderBy('publishedAt', 'desc').limit(50).get(),
      ]);
      const data = pointer.data() as DraftPointer | undefined;
      res.json({ draft: await readDraft(data), draftId: data?.id ?? null, release: live.data() ?? null,
        history: history.docs.map(doc => doc.data()) });
      return;
    }
    if (path === 'admin/save' || path === 'admin/seed') { res.json(await saveDraft(input, user.uid, path.endsWith('/seed'))); return; }
    if (path === 'admin/publish' || path === 'admin/restore') { res.json(await publish(input, user.uid, path.endsWith('/restore'))); return; }
    res.sendStatus(404);
  } catch (cause) {
    if (path.startsWith('admin/') || path.startsWith('account/')) {
      res.status(cause instanceof Conflict ? 409 : 400).json({ error: cause instanceof Error ? cause.message : 'Quiz request failed.' });
    } else {
      console.error('Quiz delivery failure', cause);
      res.status(503).json({ error: 'Quiz delivery unavailable.' });
    }
  }
});
