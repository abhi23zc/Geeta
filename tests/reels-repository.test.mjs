import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { emptyReels } from '../shared/reels.ts';

const data = new Map(), writes = [];
let failWrite = false;
globalThis.__reelsTestStorage = {
  getItem: async key => data.get(key) ?? null,
  setItem: async (key, value) => { writes.push([key, value]); if (failWrite) { failWrite = false; throw Error('disk full'); } data.set(key, value); },
};
process.env.EXPO_PUBLIC_REELS_API_URL = 'https://reels.test/api/reels';
const hook = registerHooks({ resolve(specifier, context, next) {
  if (specifier === '@react-native-async-storage/async-storage') return { url: 'data:text/javascript,export default globalThis.__reelsTestStorage', shortCircuit: true };
  if (specifier === './checkpoint') return next('./checkpoint.ts', context);
  if (specifier === '../../../shared/reels') return next('../../../shared/reels.ts', context);
  return next(specifier, context);
} });
const repository = await import('../src/features/reels/repository.ts'); hook.deregister();
const videoId = 'M7lc1UVf-VE', catalog = { ...emptyReels(), releaseId: 'live', reels: [{ id: 'one', videoId, categoryId: 'gita', visible: true, summary: '', youtube: { videoId, title: 'Wisdom', channel: 'Teacher', thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`, durationSeconds: 60, embeddable: true, fetchedAt: new Date().toISOString() } }] };

test('Reels cache survives offline/bad responses, deduplicates refresh and serializes bookmark recovery', async () => {
  const originalFetch = global.fetch;
  data.set('@aarambh_reels_v1', JSON.stringify(catalog)); data.set('@aarambh_reels_saved_v1', JSON.stringify(['one']));
  try {
    await repository.hydrateReels(); assert.equal(repository.reelsSnapshot().ready, true); assert.deepEqual(repository.reelsSnapshot().saved, ['one']);
    global.fetch = async () => { throw Error('Offline'); };
    await repository.refreshReels(); assert.equal(repository.reelsSnapshot().catalog.releaseId, 'live'); assert.match(repository.reelsSnapshot().error, /Offline/);
    global.fetch = async () => new Response('{bad');
    await repository.refreshReels(); assert.equal(repository.reelsSnapshot().catalog.releaseId, 'live');
    let resolveResponse, requests = 0;
    global.fetch = async () => { requests++; return new Promise(resolve => { resolveResponse = resolve; }); };
    const first = repository.refreshReels(), second = repository.refreshReels(); assert.equal(first, second);
    await new Promise(resolve => setImmediate(resolve)); assert.equal(requests, 1);
    resolveResponse(new Response(JSON.stringify({ ...catalog, enabled: false })));
    await first; assert.equal(repository.reelsSnapshot().catalog.enabled, false); assert.deepEqual(repository.reelsSnapshot().catalog.reels, []);
    assert.deepEqual(repository.reelsSnapshot().saved, ['one']);
    failWrite = true; await repository.toggleSavedReel('one'); assert.match(repository.reelsSnapshot().error, /bookmarks/);
    const a = repository.toggleSavedReel('two'), b = repository.toggleSavedReel('three'); await Promise.all([a, b]);
    assert.deepEqual(JSON.parse(data.get('@aarambh_reels_saved_v1')), ['two', 'three']);
    assert.ok(writes.length >= 4);
  } finally { global.fetch = originalFetch; delete globalThis.__reelsTestStorage; }
});
