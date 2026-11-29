import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import patch from '../scripts/patch-expo-router-mount.cjs';
const { DELIVERY_FACTORY, patchRouterSource, ORIGINAL_BLOCK, PATCHED_BLOCK } = patch;
const createDelivery = runInNewContext(`(${DELIVERY_FACTORY})`);

test('initial URL promise cannot schedule state before first commit', async () => {
  const updates = [], delivery = createDelivery(value => updates.push(value), () => '/');
  const initialURL = Promise.resolve('/reels');
  const initialState = await initialURL.then(url => { delivery.notify(url); return { path: url }; });
  assert.deepEqual(initialState, { path: '/reels' }); assert.deepEqual(updates, []);
  delivery.mount(); assert.deepEqual(updates, ['/reels']);
  delivery.mount(); assert.deepEqual(updates, ['/reels']);
  delivery.notify('/gita'); assert.deepEqual(updates, ['/reels', '/gita']);
});
test('sync initial URL, undefined paths and readiness clearing retain their semantics', () => {
  for (const value of [undefined, '/reels']) {
    const updates = [], delivery = createDelivery(v => updates.push(v), () => '/already-handled');
    delivery.notify(value); assert.deepEqual(updates, []); delivery.mount(); assert.deepEqual(updates, [value]);
  }
  const updates = [], delivery = createDelivery(v => updates.push(v), () => '/reels');
  delivery.notify('/reels'); delivery.mount(); assert.deepEqual(updates, [undefined]);
});
test('discarded/unmounted callbacks are safe; effect replay does not redeliver old links', async () => {
  const updates = [], delivery = createDelivery(value => updates.push(value), () => '/');
  delivery.mount(); delivery.notify('/reels'); delivery.unmount();
  await Promise.resolve().then(() => delivery.notify('/stale'));
  assert.deepEqual(updates, ['/reels']); delivery.mount(); assert.deepEqual(updates, ['/reels']);
  delivery.notify('/fresh'); assert.deepEqual(updates, ['/reels', '/fresh']);
  const discarded = createDelivery(() => { throw Error('Must never update an abandoned render'); }, () => '/');
  await Promise.resolve().then(() => discarded.notify('/abandoned'));
});
test('installed Router patch is version checked, idempotent and leaves unrelated code unchanged', () => {
  const source = readFileSync(new URL('../node_modules/expo-router/build/react-navigation/native/NavigationContainer.js', import.meta.url), 'utf8');
  const original = source.replace(PATCHED_BLOCK, ORIGINAL_BLOCK), patched = patchRouterSource(original, '57.0.25');
  assert.equal(patched, original.replace(ORIGINAL_BLOCK, PATCHED_BLOCK));
  assert.equal(patchRouterSource(patched, '57.0.25'), patched);
  assert.throws(() => patchRouterSource(original, '58.0.0'), /Review the upstream fix/);
  assert.throws(() => patchRouterSource('changed source', '57.0.25'), /source has changed/);
});
