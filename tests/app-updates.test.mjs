import test from 'node:test';
import assert from 'node:assert/strict';
import { androidBuild, emptyAppUpdate, parseAppUpdate, updateRequired, PLAY_URL, PLAY_NATIVE_URL } from '../shared/app-updates.ts';
import { createUpdateController, openUpdateStore, UPDATE_CACHE_KEY } from '../src/features/app-updates/controller.ts';
import { updateCopy } from '../src/features/app-updates/copy.ts';
const announcement = (patch = {}) => ({ ...emptyAppUpdate(), enabled: true, revision: 1, targetBuild: 20, displayVersion: '1.2', title: 'Update Aarambh', message: 'A newer version is ready.', ...patch });
function setup() {
  const values = new Map(); let remote = announcement(), offline = false, failWrites = false, failReads = false;
  const storage = { getItem: async key => { if (failReads) throw Error('read'); return values.get(key) ?? null; }, setItem: async (key, value) => { if (failWrites) throw Error('disk'); values.set(key, value); } };
  const create = (build = 10) => createUpdateController(storage, build, async () => { if (offline) throw Error('offline'); return remote; });
  return { values, create, setRemote: value => remote = value, offline: value => offline = value, failWrites: value => failWrites = value, failReads: value => failReads = value };
}
test('strict settings and numeric build comparisons ignore display versions and reject invalid input', () => {
  assert.equal(androidBuild('123'), 123);
  for (const value of [null, '', '1.2', 0, -1, 1.5, Infinity, 2100000001]) assert.equal(androidBuild(value), null);
  for (const patch of [{ enabled: 1 }, { targetBuild: '20' }, { revision: -1 }, { targetBuild: 1.2 }, { title: '' }, { message: 'a'.repeat(4001) }]) assert.throws(() => parseAppUpdate(announcement(patch)));
  assert.equal(updateRequired(announcement(), 19), true);
  for (const build of [20, 21, null]) assert.equal(updateRequired(announcement(), build), false);
  assert.equal(updateRequired(announcement({ enabled: false }), 1), false);
  assert.equal(parseAppUpdate({ ...announcement(), url: 'https://evil.test' }).url, undefined);
});
test('one skip persists per build; same process foregrounds/remounts stay allowed, fresh launch is mandatory', async () => {
  const f = setup(), c = f.create(); await c.refresh(); assert.equal(c.snapshot().canSkip, true);
  await c.skip(); assert.equal(c.snapshot().required, false);
  await c.refresh(); assert.equal(c.snapshot().required, false);
  f.offline(true); const fresh = f.create(); await fresh.refresh();
  assert.equal(fresh.snapshot().required, true); assert.equal(fresh.snapshot().canSkip, false);
  assert.equal(fresh.snapshot().error, 'connection');
  f.offline(false); f.setRemote(announcement({ revision: 2, message: 'Edited' })); await fresh.refresh(); assert.equal(fresh.snapshot().canSkip, false);
  f.setRemote(announcement({ enabled: false, revision: 3 })); await fresh.refresh(); assert.equal(fresh.snapshot().required, false);
  f.setRemote(announcement({ revision: 4 })); await fresh.refresh(); assert.equal(fresh.snapshot().canSkip, false);
  f.setRemote(announcement({ targetBuild: 21, revision: 5 })); await fresh.refresh(); assert.equal(fresh.snapshot().canSkip, true);
});
test('offline first install is allowed; invalid server responses retain cached requirements; authoritative disable releases', async () => {
  const f = setup(); f.offline(true); const c = f.create(); await c.refresh(); assert.equal(c.snapshot().required, false);
  f.offline(false); await c.refresh(); await c.skip();
  const fresh = f.create(); f.setRemote({ enabled: false }); await fresh.refresh(); assert.equal(fresh.snapshot().required, true);
  f.setRemote(announcement({ enabled: false })); await fresh.refresh(); assert.equal(fresh.snapshot().required, false);
  f.offline(true); const afterDisable = f.create(); await afterDisable.refresh(); assert.equal(afterDisable.snapshot().required, false);
});
test('failed skip persistence keeps popup open, retry succeeds; unreadable history cannot grant another skip', async () => {
  const f = setup(), c = f.create(); await c.refresh(); f.failWrites(true); await c.skip();
  assert.equal(c.snapshot().required, true); assert.equal(c.snapshot().error, 'storage');
  f.failWrites(false); await c.skip(); assert.equal(c.snapshot().required, false);
  f.failReads(true); const fresh = f.create(); await fresh.refresh(); assert.equal(fresh.snapshot().required, true); assert.equal(fresh.snapshot().canSkip, false);
});
test('skip must persist the requirement as well as history when initial cache write fails', async () => {
  const f = setup(); f.failWrites(true); const c = f.create(); await c.refresh(); await c.skip(); assert.equal(c.snapshot().required, true);
  f.failWrites(false); await c.skip(); assert.ok(f.values.get(UPDATE_CACHE_KEY));
  f.offline(true); const fresh = f.create(); await fresh.refresh(); assert.equal(fresh.snapshot().required, true); assert.equal(fresh.snapshot().canSkip, false);
});
test('installed target releases the requirement, opening Play never releases it, fallback failure is retryable', async () => {
  const f = setup(), c = f.create(); await c.refresh(); const urls = [];
  await openUpdateStore(async url => { urls.push(url); if (url === PLAY_NATIVE_URL) throw Error('no store'); }, PLAY_NATIVE_URL, PLAY_URL);
  assert.deepEqual(urls, [PLAY_NATIVE_URL, PLAY_URL]); assert.equal(c.snapshot().required, true);
  await c.refresh(); assert.equal(c.snapshot().required, true);
  await assert.rejects(openUpdateStore(async () => { throw Error('no handler'); }, PLAY_NATIVE_URL, PLAY_URL));
  const upgraded = f.create(20); await upgraded.refresh(); assert.equal(upgraded.snapshot().required, false);
});
test('all supported languages contain button, explanation and failure copy', () => {
  for (const lang of ['en', 'hi', 'hinglish']) for (const key of ['update', 'skip', 'retry', 'optional', 'mandatory', 'storage', 'store', 'connection']) assert.ok(updateCopy[lang][key]);
});
