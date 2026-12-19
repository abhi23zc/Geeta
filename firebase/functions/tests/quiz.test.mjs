import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { compileBank, TOPICS } from '../../../src/features/quiz/bank.ts';

const project = 'demo-geeta';
const base = 'http://127.0.0.1:5001/demo-geeta/asia-south1/quizApi/api/quiz';
const sha256 = text => createHash('sha256').update(text).digest('hex');
async function authRequest(operation, body) {
  const response = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:${operation}?key=fake`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, returnSecureToken: true }),
  });
  const json = await response.json();
  assert.equal(response.status, 200, JSON.stringify(json));
  return json;
}
async function post(path, body, token) {
  const response = await fetch(`${base}/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text.startsWith('{') ? JSON.parse(text) : text };
}
function makeApp() {
  assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_STORAGE_EMULATOR_HOST,
    'Run this suite in the Firebase emulators.');
  return initializeApp({ projectId: project, storageBucket: `${project}.appspot.com` }, randomUUID());
}
function google() {
  const sub = randomUUID();
  return authRequest('signInWithIdp', {
    requestUri: 'http://localhost',
    postBody: new URLSearchParams({ providerId: 'google.com', id_token: JSON.stringify({ sub, email: `${sub}@example.test`, email_verified: true }) }).toString(),
  });
}

test('quiz publishing keeps drafts private and supports immutable release delivery and rollback', async () => {
  const app = makeApp();
  const auth = getAuth(app);
  const email = `${randomUUID()}@example.test`, password = 'test-Password1!';
  const editor = await auth.createUser({ email, password });
  await auth.setCustomUserClaims(editor.uid, { admin: true });
  const { idToken } = await authRequest('signInWithPassword', { email, password });
  const visitor = await google();
  const db = getFirestore(app);
  try {
    const files = Object.fromEntries(await Promise.all(TOPICS.map(async topic => [topic.id, JSON.parse(await readFile(
      new URL(`../../../src/features/quiz/content/${topic.id}.json`, import.meta.url),
    ))])));
    const draft = compileBank(files);
    assert.equal((await post('admin/load', {}, visitor.idToken)).status, 403);
    const seed = await post('admin/seed', { draft, expectedDraftId: null }, idToken);
    assert.equal(seed.status, 200, JSON.stringify(seed.body));
    assert.equal((await post('admin/seed', { draft, expectedDraftId: null }, idToken)).status, 409);
    assert.equal(await (await fetch(`${base}/manifest`)).json(), null);
    const expected = { expectedDraftId: seed.body.draftId, expectedReleaseId: null };
    const published = await post('admin/publish', expected, idToken);
    assert.equal(published.status, 200, JSON.stringify(published.body));
    const release = published.body.release;
    const manifest = await (await fetch(`${base}/manifest`)).json();
    assert.equal(manifest.id, release.id);
    assert.equal(manifest.actor, undefined);
    const text = await (await fetch(`${base}/package/${release.id}`)).text();
    assert.equal(sha256(text), release.digest);
    assert.deepEqual(JSON.parse(text).questions, draft.questions);
    assert.equal((await post('admin/publish', expected, idToken)).status, 409);

    draft.questions[0].correct = 'choice-1';
    const changed = await post('admin/save', { draft, expectedDraftId: seed.body.draftId }, idToken);
    assert.equal(changed.status, 200, JSON.stringify(changed.body));
    const request = { expectedDraftId: changed.body.draftId, expectedReleaseId: release.id };
    assert.equal((await post('admin/publish', request, idToken)).status, 400);
    assert.equal((await (await fetch(`${base}/manifest`)).json()).id, release.id);
    draft.questions[0].review = 'reviewed';
    draft.questions[0].revision = 'corrected-answer-v2';
    const saved = await post('admin/save', { draft, expectedDraftId: changed.body.draftId }, idToken);
    const second = await post('admin/publish', { ...request, expectedDraftId: saved.body.draftId }, idToken);
    assert.equal(second.status, 200, JSON.stringify(second.body));
    const restore = await post('admin/restore', { expectedDraftId: saved.body.draftId,
      expectedReleaseId: second.body.release.id, releaseId: release.id }, idToken);
    assert.equal(restore.status, 200, JSON.stringify(restore.body));
    assert.equal(restore.body.release.restoredFrom, release.id);
    const restored = await (await fetch(`${base}/package/${restore.body.release.id}`)).json();
    assert.deepEqual(restored.questions, draft.questions.map((q, i) => i ? q : JSON.parse(text).questions[0]));
  } finally {
    await db.recursiveDelete(db.collection('quizDelivery'));
    await db.recursiveDelete(db.collection('quizDraftParts'));
    await db.recursiveDelete(db.collection('quizReleases'));
    await auth.deleteUsers([editor.uid, visitor.localId]);
    await deleteApp(app);
  }
});

test('quiz sync isolates Google accounts and handles two devices, retries, and stale writes after reset', async () => {
  const app = makeApp();
  const first = await google(), second = await google();
  const round = { id: 'quiz-100-first', mode: 'journey', topic: 'ramayana', difficulty: 'any', score: 4, total: 5,
    date: '2026-12-02', playerScores: [], players: [] };
  const sync = (input, token = first.idToken) => post('account/sync', {
    device: 'first-device', first: 1, epoch: 0, operations: [], ...input,
  }, token);
  try {
    assert.equal((await post('account/sync', {})).status, 401);
    const changes = [{ type: 'answer', id: 'q-1', revision: 'rev-1', date: '2026-12-02', correct: true },
      { type: 'bookmark', id: 'q-1', saved: true }, { type: 'round', round, lesson: 'ramayana-lesson-1' }];
    const saved = await sync({ operations: changes });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    assert.equal(saved.body.ack, 3);
    assert.equal((await sync({ operations: changes })).body.data.totals.soloRounds, 1);
    const restored = await sync({ device: 'second-device', epoch: null });
    assert.equal(restored.body.data.lessons['ramayana-lesson-1'].best, 4);
    assert.equal(restored.body.data.bookmarks['q-1'], true);
    assert.equal(restored.body.data.mastery['q-1:rev-1'].stage, 1);
    assert.equal((await sync({}, second.idToken)).body.data.history.length, 0);
    const [removed, another] = await Promise.all([
      sync({ device: 'second-device', operations: [{ type: 'bookmark', id: 'q-1', saved: false }] }),
      sync({ first: 4, operations: [{ type: 'round', round: { ...round, id: 'quiz-101-second' }, lesson: 'ramayana-lesson-2' }] }),
    ]);
    assert.equal(removed.status, 200); assert.equal(another.status, 200);
    const combined = await sync({});
    assert.equal(combined.body.data.totals.soloRounds, 2);
    assert.equal(combined.body.data.bookmarks['q-1'], false);
    const reset = { device: 'first-device', first: 5, epoch: 0, operations: [], resetId: 'reset-1' };
    assert.equal((await post('account/reset', reset, first.idToken)).body.epoch, 1);
    assert.equal((await post('account/reset', reset, first.idToken)).body.epoch, 1);
    assert.equal((await sync({ device: 'second-device', first: 2, operations: changes })).body.data.history.length, 0);
    const deleted = getFirestore(app).doc(`deletedProgressAccounts/${first.localId}`);
    await deleted.set({ requestedAt: new Date() });
    try {
      assert.equal((await sync({ epoch: 1, operations: changes })).status, 400);
    } finally {
      await deleted.delete();
    }
  } finally {
    await Promise.all([first.localId, second.localId].map(uid => getFirestore(app).recursiveDelete(getFirestore(app).doc(`quizAccounts/${uid}`))));
    await getAuth(app).deleteUsers([first.localId, second.localId]);
    await deleteApp(app);
  }
});

test('quiz account records are reachable only through the authenticated quiz API', async () => {
  const { initializeTestEnvironment, assertFails } = await import('@firebase/rules-unit-testing');
  const { doc, getDoc, setDoc } = await import('firebase/firestore');
  const rules = await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const env = await initializeTestEnvironment({ projectId: project, firestore: { rules } });
  try {
    await env.withSecurityRulesDisabled(context =>
      setDoc(doc(context.firestore(), 'quizAccounts', 'sample-owner'), { epoch: 0 }));
    for (const client of [
      env.authenticatedContext('sample-owner', { firebase: { sign_in_provider: 'google.com' } }),
      env.authenticatedContext('other-owner', { firebase: { sign_in_provider: 'google.com' } }),
      env.authenticatedContext('admin', { admin: true }),
      env.unauthenticatedContext(),
    ]) {
      const ref = doc(client.firestore(), 'quizAccounts', 'sample-owner');
      await assertFails(getDoc(ref));
      await assertFails(setDoc(ref, { epoch: 99 }));
    }
  } finally {
    await env.cleanup();
  }
});
