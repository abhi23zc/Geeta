import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGitaPlayback, alignedCues, validPracticeCues, automaticGitaTab } from '../src/services/gita-playback.ts';
import { canCompleteGita } from '../src/services/ritual-checkpoint.ts';
const narration = { audioSource: 1, completionMs: 1000, segments: [{ kind: 'sanskrit', text: 'line', startMs: 0, endMs: 1000 }] };
const flush = () => new Promise(resolve => setImmediate(resolve));
function harness(extra = {}) {
  let now = 0, eligible = true, loaded = true;
  const calls = [], views = [];
  const player = { get isLoaded() { return loaded; }, pause() { calls.push('pause'); }, play() { calls.push('play'); },
    seekTo: async seconds => { calls.push(['seek', seconds]); }, replace: source => { calls.push(['replace', source]); loaded = false; } };
  const controller = createGitaPlayback({ narration, eligible: () => eligible, player, prepare: async () => ({ narration, release: () => calls.push('release') }),
    repaired: async () => calls.push('persist'), changed: view => views.push(view), now: () => now, ...extra });
  const status = (position = 0, patch = {}) => controller.observe({ currentTime: position / 1000, duration: 1, playing: true, isLoaded: loaded, isBuffering: false, didJustFinish: false, ...patch });
  return { controller, calls, views, status, time(value) { now = value; }, visible(value) { eligible = value; }, loaded(value) { loaded = value; } };
}
test('natural end is latched once without an extra seek', async () => {
  const h = harness(); await h.controller.play(); h.status(0); h.time(500); h.status(500); h.time(1000);
  h.status(1000, { playing: false, didJustFinish: true }); const calls = h.calls.length;
  for (let i = 0; i < 100; i++) h.status(1000, { playing: false, didJustFinish: true });
  assert.equal(h.calls.length, calls); assert.equal(h.controller.getView().throughMs, 1000);
  assert.equal(h.controller.getView().state, 'finished'); assert.equal(h.controller.getView().readingAvailable, false);
  assert.equal(h.controller.getView().playbackFinished, true);
  assert.deepEqual(h.calls.filter(Array.isArray), [['seek', 0]]);
});
test('equal displayed status does not notify React repeatedly', async () => {
  const h = harness(); await h.controller.play(); h.status(0); const count = h.views.length;
  for (let i = 0; i < 100; i++) h.status(0);
  assert.equal(h.views.length, count);
});
test('pause/resume preserves contiguous evidence; natural end differs from pause', async () => {
  const h = harness(); await h.controller.play(); h.status(0); h.time(500); h.status(500);
  h.controller.cancel(); h.time(600); h.status(600, { playing: false });
  assert.equal(h.controller.getView().state, 'paused'); assert.equal(h.controller.getView().throughMs, 500);
  await h.controller.play(); h.status(500); h.time(1000); h.status(900); h.time(1100); h.status(1000, { playing: false, didJustFinish: true });
  assert.equal(h.controller.getView().throughMs, 1000); assert.equal(h.controller.getView().state, 'finished');
});
test('natural end enables completion even when JSON says the recording should last longer', async () => {
  const h = harness(); await h.controller.play(); h.status(0, { duration: 0.5 });
  assert.equal(h.controller.getView().readingAvailable, false);
  h.time(500); h.status(500, { duration: 0.5, playing: false, didJustFinish: true });
  assert.equal(h.controller.getView().state, 'finished');
  assert.equal(canCompleteGita(h.controller.getView().playbackFinished, false), true);
  assert.equal(h.controller.getView().durationMs, 500);
});
test('foreground watchdog excludes deliberate pauses and background time', async () => {
  const h = harness(); await h.controller.play(); h.controller.tick(); h.time(15000); h.controller.tick();
  assert.equal(h.controller.getView().state, 'unavailable');
  const paused = harness(); await paused.controller.play(); paused.controller.cancel(); paused.time(60000); paused.controller.tick();
  assert.equal(paused.controller.getView().readingAvailable, false);
  const background = harness(); await background.controller.play(); background.visible(false); background.time(60000); background.controller.tick(); background.visible(true); background.controller.tick();
  assert.equal(background.controller.getView().readingAvailable, false);
});
test('seek and background samples cannot add credit', async () => {
  const h = harness(); await h.controller.play(); h.status(0); h.time(10); h.status(800);
  assert.equal(h.controller.getView().throughMs, 0);
  h.visible(false); h.time(1000); h.status(1000); assert.equal(h.controller.getView().throughMs, 0);
});
test('stale seek success and failure cannot play or enable fallback after cancellation', async () => {
  for (const reject of [false, true]) {
    let finish; const h = harness();
    const delayed = harness({ player: { isLoaded: true, pause() {}, play() { h.calls.push('stale-play'); }, seekTo: () => new Promise((resolve, fail) => { finish = reject ? fail : resolve; }), replace() {} } });
    const command = delayed.controller.play(); await flush(); delayed.controller.cancel(); finish(); await command;
    assert.deepEqual(h.calls, []); assert.equal(delayed.controller.getView().readingAvailable, false);
  }
});
test('retry is single flight, persists before replace, waits for readiness, retains evidence and reading', async () => {
  const h = harness({ readingAvailable: true, throughMs: 500 });
  const first = h.controller.retry(); await h.controller.retry(); await flush();
  assert.equal(h.controller.getView().state, 'retrying'); assert.equal(h.controller.getView().readingAvailable, true);
  assert.ok(h.calls.indexOf('persist') < h.calls.findIndex(call => Array.isArray(call) && call[0] === 'replace'));
  assert.equal(h.calls.includes('play'), false);
  h.loaded(true); h.status(0); await first;
  assert.equal(h.controller.getView().throughMs, 500); assert.equal(h.calls.filter(call => call === 'play').length, 1);
  h.controller.dispose(); h.controller.dispose(); assert.equal(h.calls.filter(call => call === 'release').length, 1);
});
test('stale preparations release their own pins once on blur, background, unmount or session replacement', async () => {
  for (const cancel of ['blur', 'background', 'unmount', 'session']) {
    let finish, releases = 0;
    const h = harness({ prepare: () => new Promise(resolve => { finish = resolve; }) });
    const pending = h.controller.retry(); h.visible(false);
    cancel === 'unmount' ? h.controller.dispose() : h.controller.cancel();
    finish({ narration, release: () => releases++ }); await pending;
    assert.equal(releases, 1); assert.equal(h.calls.includes('persist'), false); assert.equal(h.calls.includes('play'), false);
  }
});
test('complete text requires exact cue coverage and line alignment; one cue cannot truncate several transliteration lines', () => {
  assert.equal(alignedCues('one\ntwo', [{ text: 'one\ntwo' }], 'first\nsecond'), false);
  assert.equal(alignedCues('one two', [{ text: 'one' }], 'first\nsecond'), false);
  assert.equal(alignedCues('one two', [], 'first\nsecond'), false);
  assert.equal(alignedCues('one\ntwo', [{ text: 'one' }, { text: 'two' }], 'first\nsecond'), true);
});
test('tab changes cannot recreate focus callbacks or status subscriptions; replay never clears completion', () => {
  const screen = readFileSync(new URL('../src/app/gita.tsx', import.meta.url), 'utf8');
  assert.match(screen, /controller.dispose\(\);[\s\S]*?subscription.remove\(\);[\s\S]*?\}, \[fromWidget, player, restored, sessionId, verse, persist\]\)/);
  const replay = screen.slice(screen.indexOf('const playFromStart'), screen.indexOf('const selectTab'));
  assert.doesNotMatch(replay, /setSessionComplete|setReadingAvailable|setReadingConfirmed|setViewTab/);
  assert.match(screen, /sessionComplete\s*\|\|\s*completingReward.current/);
});
test('restored readiness remains paused until Resume and seeks only to retained evidence', async () => {
  const h = harness({ positionMs: 400, throughMs: 400, initiallyPaused: true });
  h.status(0, { playing: false }); assert.equal(h.controller.getView().state, 'paused'); assert.deepEqual(h.calls, []);
  await h.controller.play(); assert.deepEqual(h.calls[0], ['seek', 0.4]);
});
test('a boundary pause synchronously emitting status cannot reenter boundary commands', async () => {
  let controller, pauses = 0, seeks = 0;
  const status = { currentTime: 1, duration: 1, playing: false, isLoaded: true, isBuffering: false, didJustFinish: true };
  controller = createGitaPlayback({ narration, eligible: () => true, player: { isLoaded: true, play() {}, pause() { pauses++; controller.observe(status); },
    seekTo: async () => { seeks++; }, replace() {} }, changed() {}, prepare: async () => ({ narration, release() {} }), repaired: async () => {} });
  await controller.play(); controller.observe({ ...status, currentTime: 0, playing: true, didJustFinish: false });
  controller.observe(status); assert.equal(pauses, 1); assert.equal(seeks, 1);
});
test('completion evidence survives replay and repeated decoder failure keeps reading eligible', async () => {
  const h = harness({ throughMs: 1000, playbackFinished: true, durationMs: 1000 }); await h.controller.play(true);
  assert.equal(canCompleteGita(h.controller.getView().playbackFinished, false), true);
  h.status(0, { error: 'decoder error' }); assert.equal(h.controller.getView().readingAvailable, true);
  const retry = h.controller.retry(); await flush(); h.loaded(true); h.status(0); await retry;
  h.status(0, { error: 'decoder error' }); assert.equal(h.controller.getView().readingAvailable, true);
  assert.equal(h.controller.getView().throughMs, 1000); h.controller.dispose();
  assert.equal(h.controller.getView().playbackFinished, true);
});
test('cancelled readiness waits settle and loading stalls cannot later play', async () => {
  const h = harness(); h.loaded(false); const command = h.controller.play();
  h.controller.tick(); h.time(15000); h.controller.tick(); await command;
  h.loaded(true); h.status(0); assert.equal(h.calls.includes('play'), false); assert.equal(h.controller.getView().state, 'unavailable');
});
test('failure is latched before native pause can synchronously emit the same decoder error', async () => {
  let controller, pauses = 0;
  const status = { currentTime: 0, duration: 1, playing: false, isLoaded: true, isBuffering: false, didJustFinish: false, error: 'decoder' };
  controller = createGitaPlayback({ narration, eligible: () => true, player: { isLoaded: true, play() {}, pause() { pauses++; controller.observe(status); },
    seekTo: async () => {}, replace() {} }, changed() {}, prepare: async () => ({ narration, release() {} }), repaired: async () => {} });
  await controller.play(); controller.observe(status);
  assert.equal(pauses, 1); assert.equal(controller.getView().state, 'unavailable');
});
test('preparation stays disabled through a watchdog failure and disposal prevents stale view updates', async () => {
  let finish;
  const h = harness({ prepare: () => new Promise(resolve => { finish = resolve; }) });
  const pending = h.controller.retry(); h.controller.tick(); h.time(15000); h.controller.tick();
  assert.equal(h.controller.getView().readingAvailable, true); assert.equal(h.controller.getView().preparing, true);
  h.controller.dispose(); const views = h.views.length;
  finish({ narration, release() {} }); await pending;
  assert.equal(h.views.length, views);
});
test('a newer Play settles an older readiness wait and only the newest command can play', async () => {
  const h = harness(); h.loaded(false);
  const first = h.controller.play(); const second = h.controller.play(); await first;
  h.loaded(true); h.status(0); await second;
  assert.equal(h.calls.filter(call => call === 'play').length, 1);
});
test('released native getters and methods cannot break blur or repeated disposal', async () => {
  let released = false, finishSeek, views = 0;
  const player = {
    get id() { if (released) throw new Error('Cannot use shared object that was already released'); return 'captured-id'; },
    get isLoaded() { if (released) throw new Error('released'); return true; },
    pause() { if (released) throw new Error('released'); },
    play() { assert.equal(released, false); },
    seekTo: () => new Promise(resolve => { finishSeek = resolve; }),
    replace() { assert.equal(released, false); },
  };
  const playerId = player.id, events = [];
  const controller = createGitaPlayback({ narration, player, eligible: () => true,
    changed: () => views++, diagnostic: event => events.push({ event, player: playerId }),
    prepare: async () => ({ narration, release() {} }), repaired: async () => {} });
  const pending = controller.play(); await flush(); released = true;
  assert.doesNotThrow(() => controller.cancel());
  const beforeDispose = views;
  assert.doesNotThrow(() => { controller.dispose(); controller.cancel(); controller.dispose(); });
  finishSeek(); await pending;
  assert.equal(views, beforeDispose); assert.ok(events.every(event => event.player === 'captured-id'));
  // A queued native event must be ignored before even inspecting its properties.
  assert.doesNotThrow(() => controller.observe(new Proxy({}, { get() { throw new Error('released event'); } })));
});
test('diagnostic exceptions cannot interrupt cancellation or single-owner pin release', async () => {
  let released = 0;
  const h = harness({ diagnostic() { throw new Error('logging failure'); }, prepare: async () => ({ narration, release() { released++; } }) });
  const pending = h.controller.retry(); await flush(); h.loaded(true); h.status(0); await pending;
  assert.doesNotThrow(() => h.controller.cancel()); assert.equal(h.controller.getView().state, 'paused');
  h.controller.dispose(); h.controller.dispose(); assert.equal(released, 1);
});
test('screen diagnostics use the captured ID and clear the controller before native teardown', () => {
  const screen = readFileSync(new URL('../src/app/gita.tsx', import.meta.url), 'utf8');
  assert.match(screen, /const playerId = player.id;/);
  assert.doesNotMatch(screen, /player:\s*player.id/);
  assert.match(screen, /if \(controllerRef.current === controller\) controllerRef.current = null;\s*controller.dispose\(\);/);
});

test('short JSON boundaries do not stop playback or enable completion', async () => {
  const h = harness({ narration: { ...narration, completionMs: 200 } });
  await h.controller.play(); h.status(0); h.time(500); h.status(500);
  assert.equal(h.controller.getView().state, 'playing');
  assert.equal(h.controller.getView().positionMs, 500);
  assert.equal(h.controller.getView().playbackFinished, false);
  assert.equal(h.calls.includes('pause'), false);
  h.time(1000); h.status(1000, { playing: false, didJustFinish: true });
  assert.equal(h.controller.getView().playbackFinished, true);
});

test('only an active progressing recording can finish; cancellation and failures reject late ends', async () => {
  const stale = harness(); await stale.controller.play();
  stale.status(1000, { playing: false, didJustFinish: true });
  assert.equal(stale.controller.getView().playbackFinished, false);
  for (const stop of ['pause', 'background', 'error', 'dispose']) {
    const h = harness(); await h.controller.play(); h.status(0); h.time(500); h.status(500);
    if (stop === 'pause') h.controller.cancel();
    if (stop === 'background') h.visible(false);
    if (stop === 'error') h.status(500, { error: 'decoder' });
    if (stop === 'dispose') h.controller.dispose();
    h.status(1000, { playing: false, didJustFinish: true });
    assert.equal(h.controller.getView().playbackFinished, false, stop);
  }
  const buffered = harness(); await buffered.controller.play(); buffered.status(0);
  buffered.status(1000, { playing: false, isBuffering: true, didJustFinish: true });
  assert.equal(buffered.controller.getView().playbackFinished, false);
});

test('Replay and repair start at zero regardless of JSON cue start', async () => {
  const h = harness({ narration: { ...narration, segments: [{ ...narration.segments[0], startMs: 400 }] } });
  await h.controller.play(true); assert.deepEqual(h.calls[0], ['seek', 0]);
  const pending = h.controller.retry(); await flush(); h.loaded(true); h.status(0); await pending;
  assert.deepEqual(h.calls.filter(Array.isArray).at(-1), ['seek', 0]);
});

test('cue validation rejects impossible timing and incomplete text without affecting playback', () => {
  const text = { sanskrit: 'line', transliteration: 'line', meaning: 'meaning' };
  const valid = { ...narration, segments: [
    { kind: 'sanskrit', text: 'line', startMs: 0, endMs: 400 },
    { kind: 'meaning', text: 'meaning', startMs: 500, endMs: 1000 },
  ] };
  assert.equal(validPracticeCues(valid, 1000, text), true);
  assert.equal(validPracticeCues(valid, 0, text), false);
  for (const segments of [[], undefined, [valid.segments[0]],
    [valid.segments[0], { ...valid.segments[1], startMs: 300 }],
    [valid.segments[0], { ...valid.segments[1], endMs: 1100 }],
    [valid.segments[0], { ...valid.segments[1], startMs: NaN }],
    [valid.segments[0], { ...valid.segments[1], text: 'wrong' }],
    [null],
  ]) assert.equal(validPracticeCues({ ...valid, segments }, 1000, text), false);
  assert.equal(validPracticeCues(valid, 1000, { ...text, meaning: '' }), false);
});

test('automatic tabs use valid timing, fall back at natural end, and respect manual selection', () => {
  assert.equal(automaticGitaTab(false, false, true, true, 200, 500), 'shloka');
  assert.equal(automaticGitaTab(false, false, true, true, 500, 500), 'meaning');
  assert.equal(automaticGitaTab(false, false, true, false, 900, 500), null);
  assert.equal(automaticGitaTab(false, true, false, false, 1000), 'meaning');
  assert.equal(automaticGitaTab(true, true, false, false, 1000), null);
  assert.equal(automaticGitaTab(false, false, false, true, 600, 500), null);
});

test('queued paused seek statuses before native playback starts cannot cancel Play', async () => {
  const h = harness(); await h.controller.play();
  h.status(0, { playing: false });
  h.status(0); h.time(1000); h.status(1000, { playing: false, didJustFinish: true });
  assert.equal(h.controller.getView().playbackFinished, true);
  assert.equal(h.controller.getView().state, 'finished');
});

test('restoring at actual EOF restarts playback, and shorter duration clamps old checkpoint positions', async () => {
  const h = harness({ positionMs: 1000, throughMs: 1000, durationMs: 1000 });
  await h.controller.play(); assert.deepEqual(h.calls[0], ['seek', 0]);
  const shortened = harness({ positionMs: 1500, throughMs: 1500 });
  shortened.status(0, { duration: 1, playing: false });
  assert.equal(shortened.controller.getView().positionMs, 1000);
  assert.equal(shortened.controller.getView().throughMs, 1000);
});
