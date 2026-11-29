import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { appUpdatesHandler } from '../lib/firebase/functions/app-updates.js';
import { emptyAppUpdate } from '../lib/shared/app-updates.js';
test('update API public reads, claims, validation, isolation, and concurrent revision protection', async () => {
  assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? '', /^(127\.0\.0\.1|localhost):/, 'Local emulator required');
  const app = initializeApp({ projectId: 'demo-geeta' }), db = getFirestore(app), auth = getAuth(app), original = auth.verifyIdToken;
  auth.verifyIdToken = async token => { if (token === 'admin') return { uid: 'update-admin', admin: true }; if (token === 'user') return { uid: 'user' }; throw Error('bad token'); };
  const ref = db.doc('appUpdates/current');
  async function call(path, method = 'GET', body = {}, token = '') {
    const result = { status: 200, body: null, headers: {} };
    const res = { set(k,v) { result.headers[k] = v; return this; }, status(n) { result.status = n; return this; }, json(value) { result.body = value; return this; } };
    await appUpdatesHandler({ path, method, body, headers: { authorization: token ? `Bearer ${token}` : undefined } }, res);
    return result;
  }
  try {
    await ref.delete();
    const initial = await call('/api/app-updates'); assert.deepEqual(initial.body, emptyAppUpdate()); assert.equal(initial.headers['Cache-Control'], 'no-store');
    assert.equal((await call('/api/admin/app-updates')).status, 403);
    const form = { ...emptyAppUpdate(), enabled: true, targetBuild: 99, displayVersion: '2.0', title: 'Update', message: 'Get the new version' };
    for (const token of ['', 'bad', 'user']) assert.equal((await call('/api/admin/app-updates', 'POST', form, token)).status, 403);
    for (const patch of [{ targetBuild: '99' }, { targetBuild: 0 }, { message: '' }, { revision: -1 }]) assert.equal((await call('/api/admin/app-updates', 'POST', { ...form, ...patch }, 'admin')).status, 400);
    const results = await Promise.all([call('/api/admin/app-updates', 'POST', form, 'admin'), call('/api/admin/app-updates', 'POST', { ...form, title: 'Concurrent edit' }, 'admin')]);
    assert.deepEqual(results.map(r => r.status).sort(), [200,409]);
    const publicRead = await call('/api/app-updates'); assert.equal(publicRead.body.revision, 1); assert.equal(publicRead.body.actor, undefined);
    assert.deepEqual((await call('/api/admin/app-updates', 'GET', {}, 'admin')).body, publicRead.body);
    const disabled = await call('/api/admin/app-updates', 'POST', { ...publicRead.body, enabled: false }, 'admin'); assert.equal(disabled.status, 200); assert.equal(disabled.body.revision, 2);
    assert.equal((await call('/api/app-updates')).body.enabled, false);
  } finally { auth.verifyIdToken = original; await ref.delete(); await deleteApp(app); }
});
