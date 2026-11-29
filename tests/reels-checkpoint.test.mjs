import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { emptyReels } from '../shared/reels.ts';
import { checkpointFor, parseReelsCheckpoint, resolveReelsCheckpoint } from '../src/features/reels/checkpoint.ts';

const KEY = '@aarambh_reels_checkpoint_v1';
const videoIds = ['M7lc1UVf-VE', 'abcdefghijk', '12345678901'];
const reels = videoIds.map((videoId, i) => ({ id: `reel-${i}`, videoId, categoryId: i === 0 ? 'gita' : 'stories', visible: true, summary: '', youtube: { videoId, title: `Wisdom ${i}`, channel: 'Teacher', thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`, durationSeconds: 60, embeddable: true, fetchedAt: new Date().toISOString() } }));
const catalog = { ...emptyReels(), reels };
const cp = (i = 1, feed = 'all', completed = false) => checkpointFor(reels[i], i, feed, completed);
const flush = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
let counter = 0;
globalThis.__checkpointStores = {};
async function repository(storage) {
  const id = ++counter;
  globalThis.__checkpointStores[id] = storage;
  const hook = registerHooks({ resolve(specifier, context, next) {
    if (specifier === '@react-native-async-storage/async-storage') return { url: `data:text/javascript,export default globalThis.__checkpointStores[${id}]`, shortCircuit: true };
    if (specifier === '../../../shared/reels') return next('../../../shared/reels.ts', context);
    if (specifier === './checkpoint') return next('./checkpoint.ts', context);
    return next(specifier, context);
  } });
  try { return await import(`../src/features/reels/repository.ts?checkpoint-test=${id}`); }
  finally { hook.deregister(); }
}
function storage(raw = JSON.stringify(cp())) {
  const data = new Map([['@aarambh_reels_v1', JSON.stringify(catalog)], ['@aarambh_reels_saved_v1', '["reel-1"]'], [KEY, raw]]);
  return { data, getItem: async key => data.get(key) ?? null, setItem: async (key, value) => { data.set(key, value); } };
}

test('checkpoint rejects corrupt, missing, future, and malformed fields', () => {
  assert.deepEqual(parseReelsCheckpoint(JSON.stringify(cp())), cp());
  for (const raw of [null, '{bad', 'null', '[]', '{}', JSON.stringify({ ...cp(), version: 2 }), ...['reelId', 'videoId', 'feed'].map(k => JSON.stringify({ ...cp(), [k]: '' })), ...[-1, 0.5, 1000, '1'].map(index => JSON.stringify({ ...cp(), index })), JSON.stringify({ ...cp(), completed: 'true' })]) assert.equal(parseReelsCheckpoint(raw), null);
});
test('unfinished visits restart the remembered stable ID, including reordering', () => {
  const old = cp();
  assert.equal(resolveReelsCheckpoint(catalog, [], old).checkpoint.reelId, reels[1].id);
  const reordered = resolveReelsCheckpoint({ ...catalog, reels: [reels[1], reels[2], reels[0]] }, [], old);
  assert.equal(reordered.checkpoint.index, 0);
  assert.equal(reordered.checkpoint.reelId, reels[1].id);
  assert.equal(reordered.checkpoint.completed, false);
  assert.equal('position' in reordered.checkpoint, false);
});
test('removed/hidden/unavailable targets use the previous feed index or first reel', () => {
  const removed = { ...catalog, reels: [reels[0], reels[2]] };
  assert.equal(resolveReelsCheckpoint(removed, [], cp()).checkpoint.reelId, reels[2].id);
  assert.equal(resolveReelsCheckpoint(removed, [], { ...cp(2), reelId: 'deleted' }).checkpoint.reelId, reels[0].id);
});
test('restores category and Saved; missing or empty feeds fall back to All', () => {
  const category = resolveReelsCheckpoint(catalog, [], cp(2, 'stories'));
  assert.deepEqual(category.reels.map(r => r.id), ['reel-1', 'reel-2']);
  assert.equal(category.checkpoint.feed, 'stories');
  assert.equal(category.checkpoint.index, 1);
  const saved = resolveReelsCheckpoint(catalog, ['reel-1'], cp(1, 'saved'));
  assert.equal(saved.checkpoint.feed, 'saved');
  assert.equal(saved.checkpoint.reelId, 'reel-1');
  for (const feed of ['deleted', 'saved', 'motivation']) assert.equal(resolveReelsCheckpoint(catalog, [], cp(1, feed)).checkpoint.feed, 'all');
});
test('final completion restores Replay; changed video, replacement, or new successor clears completion', () => {
  const final = cp(2, 'all', true);
  assert.equal(resolveReelsCheckpoint(catalog, [], final).checkpoint.completed, true);
  const changed = { ...catalog, reels: [...reels.slice(0, 2), { ...reels[2], videoId: 'ZYXWVUTSRQP' }] };
  assert.equal(resolveReelsCheckpoint(changed, [], final).checkpoint.completed, false);
  assert.equal(resolveReelsCheckpoint({ ...catalog, reels: [reels[2], reels[0]] }, [], final).checkpoint.completed, false);
  assert.equal(resolveReelsCheckpoint({ ...catalog, reels: [reels[0], reels[1]] }, [], final).checkpoint.completed, false);
  assert.equal(checkpointFor(reels[2], 2, 'all').completed, false);
});
test('empty catalog retains the checkpoint until a later usable catalog', async () => {
  const device = storage(); device.data.set('@aarambh_reels_v1', JSON.stringify({ ...catalog, reels: [] }));
  const repo = await repository(device); await repo.hydrateReels();
  assert.equal(resolveReelsCheckpoint(repo.reelsSnapshot().catalog, [], repo.reelsSnapshot().checkpoint), null);
  assert.deepEqual(repo.reelsSnapshot().checkpoint, cp());
  assert.deepEqual(resolveReelsCheckpoint(catalog, [], repo.reelsSnapshot().checkpoint).checkpoint, cp());
});
test('delayed checkpoint hydration holds ready false even after catalog and bookmarks arrive', async () => {
  const device = storage(), gate = deferred(), read = device.getItem;
  device.getItem = key => key === KEY ? gate.promise : read(key);
  const repo = await repository(device), first = repo.hydrateReels();
  assert.equal(repo.hydrateReels(), first);
  await flush();
  assert.equal(repo.reelsSnapshot().ready, false);
  assert.equal(repo.reelsSnapshot().catalog.reels.length, 3);
  gate.resolve(JSON.stringify(cp(2, 'saved', true))); await first;
  assert.equal(repo.reelsSnapshot().ready, true);
  assert.deepEqual(repo.reelsSnapshot().checkpoint, cp(2, 'saved', true));
});
test('corrupt and failed checkpoint reads do not interfere with bookmarks/catalog', async () => {
  for (const raw of [null, '{bad', JSON.stringify({ ...cp(), version: 2 }), 'fail']) {
    const device = storage(raw), read = device.getItem;
    if (raw === 'fail') device.getItem = async key => { if (key === KEY) throw Error('read failed'); return read(key); };
    const repo = await repository(device); await repo.hydrateReels();
    assert.equal(repo.reelsSnapshot().ready, true);
    assert.equal(repo.reelsSnapshot().checkpoint, null);
    assert.deepEqual(repo.reelsSnapshot().saved, ['reel-1']);
    assert.equal(repo.reelsSnapshot().catalog.reels.length, 3);
    assert.equal(repo.reelsSnapshot().error, null);
    if (raw === 'fail') assert.match(repo.reelsSnapshot().checkpointError, /remember your place/);
  }
});
test('serialized writes preserve latest navigation, recover after failure, and survive a fresh repository', async () => {
  const device = storage(), repo = await repository(device); await repo.hydrateReels();
  const gate = deferred(), original = device.setItem; let active = 0, maximum = 0, calls = 0;
  device.setItem = async (key, value) => {
    if (key !== KEY) return original(key, value);
    active++; maximum = Math.max(maximum, active); calls++;
    try { if (calls === 1) { await gate.promise; throw Error('disk full'); } await original(key, value); }
    finally { active--; }
  };
  const a = repo.saveReelsCheckpoint(cp(0)), b = repo.saveReelsCheckpoint(cp(1)), c = repo.saveReelsCheckpoint(cp(2, 'all', true));
  assert.deepEqual(repo.reelsSnapshot().checkpoint, cp(2, 'all', true));
  await flush(); assert.equal(calls, 1); gate.resolve(); await Promise.all([a, b, c]);
  assert.equal(maximum, 1); assert.equal(repo.reelsSnapshot().checkpointError, null);
  assert.deepEqual(JSON.parse(device.data.get(KEY)), cp(2, 'all', true));
  const restarted = await repository(device); await restarted.hydrateReels();
  assert.deepEqual(restarted.reelsSnapshot().checkpoint, cp(2, 'all', true));
  device.setItem = async () => { throw Error('disk full'); };
  await repo.saveReelsCheckpoint(cp()); assert.match(repo.reelsSnapshot().checkpointError, /remember your place/);
  assert.deepEqual(repo.reelsSnapshot().saved, ['reel-1']);
  device.setItem = original; await repo.saveReelsCheckpoint(cp(0)); assert.equal(repo.reelsSnapshot().checkpointError, null);
});
