import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createJaapAudio } from '../src/features/jaap/audio-controller.ts';
import { MANTRAS } from '../src/features/jaap/model.ts';
import { translate } from '../src/i18n/translations.ts';

function player() {
  const listeners = new Set();
  return {
    playing: false,
    currentTime: 0,
    duration: 2,
    currentStatus: { isLoaded: true, didJustFinish: false },
    calls: [],
    replace(source) { this.calls.push(['prepare', source]); this.currentTime = 0; },
    play() { this.calls.push('play'); this.playing = true; },
    pause() { this.calls.push('pause'); this.playing = false; },
    async seekTo(seconds) { this.calls.push(['seek', seconds]); this.currentTime = seconds; },
    addListener(_event, listener) {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
  };
}

function setup() {
  const music = player();
  const voice = player();
  const bell = player();
  let deviceReady = true;
  const audio = createJaapAudio(music, voice, bell, () => deviceReady);
  const state = { sessionId: 'first', enabled: true, voiceSource: 'radha', bellEnabled: true };
  return { music, voice, bell, audio, state, block: () => { deviceReady = false; } };
}

test('one loop is shared across counts, preserves its position on pause, and rewinds on finish', async () => {
  const { audio, music, voice, state } = setup();
  audio.update({ ...state, enabled: false });
  assert.deepEqual(voice.calls.filter(Array.isArray), [['prepare', 'radha']]);
  assert.equal(music.playing, false);
  audio.update(state);
  audio.update(state);
  assert.equal(music.calls.filter(value => value === 'play').length, 1);
  music.currentTime = 17;
  audio.update({ ...state, enabled: false });
  assert.equal(music.playing, false);
  audio.update(state);
  assert.equal(music.currentTime, 17);
  audio.update({ ...state, sessionId: null, enabled: false });
  assert.equal(music.playing, false);
  assert.equal(music.currentTime, 0);
  await Promise.resolve();
});

test('the next valid count restarts a playing voice while the music continues', async () => {
  const { audio, music, voice, bell, state } = setup();
  audio.update(state);
  audio.captureCount()(107);
  await Promise.resolve();
  assert.equal(voice.playing, true);
  voice.currentTime = 0.2;
  music.currentTime = 17;
  voice.calls.length = 0;
  audio.captureCount()(108);
  assert.equal(voice.playing, false);
  await Promise.resolve();
  assert.deepEqual(voice.calls, ['pause', ['seek', 0], 'play']);
  assert.equal(voice.playing, true);
  assert.equal(music.playing, true);
  assert.equal(music.currentTime, 17);
  assert.equal(music.calls.filter(value => value === 'play').length, 1);
  assert.equal(bell.playing, false);
  audio.suspend();
});

test('overlapping rewinds only play the latest count', async () => {
  const { audio, voice, state } = setup();
  audio.update(state);
  const completeRewinds = [];
  voice.seekTo = () => new Promise(resolve => completeRewinds.push(resolve));
  audio.captureCount()(1);
  audio.captureCount()(2);
  completeRewinds[1]();
  await Promise.resolve();
  assert.equal(voice.playing, true);
  completeRewinds[0]();
  await Promise.resolve();
  assert.equal(voice.calls.filter(value => value === 'play').length, 1);
  audio.suspend();
});

test('a count or a pending rewind cannot play stale voice after mute or a mantra change', async () => {
  const { audio, music, voice, bell, state, block } = setup();
  audio.update(state);
  const pendingCount = audio.captureCount();
  voice.currentTime = 1;
  let seekDone;
  voice.seekTo = () => new Promise(resolve => { seekDone = resolve; });
  audio.captureCount()(1);
  audio.suspend();
  assert.equal(music.playing, false);
  audio.update({ ...state, voiceSource: 'ram' });
  seekDone();
  pendingCount(108);
  await Promise.resolve();
  assert.ok(!voice.calls.includes('play'));
  assert.ok(!bell.calls.includes('play'));
  block();
  audio.captureCount()(2);
  await Promise.resolve();
  assert.ok(!voice.calls.includes('play'));
  audio.suspend();
});

test('a loaded recording replaces the bell on count 108, with a bell fallback for unrecorded mantras', async () => {
  const { audio, voice, bell, state } = setup();
  audio.update(state);
  audio.captureCount()(108);
  await Promise.resolve();
  assert.equal(voice.playing, true);
  assert.equal(bell.playing, false);
  audio.update({ ...state, voiceSource: null });
  audio.captureCount()(216);
  assert.equal(voice.playing, false);
  assert.equal(bell.playing, true);
  audio.suspend();
  assert.equal(bell.playing, false);
});

test('late screen cleanup is safe after Expo has released its players', () => {
  const { audio, music, voice, bell, state } = setup();
  audio.update(state);
  audio.captureCount()(1);
  for (const player of [music, voice, bell]) {
    player.pause = () => { throw Error('shared object already released'); };
  }
  assert.doesNotThrow(() => audio.suspend());
});

test('every bundled voice is mapped to a unique built-in mantra and mute labels are present', () => {
  const registry = readFileSync(new URL('../src/features/jaap/audio-assets.ts', import.meta.url), 'utf8');
  const mapped = [...registry.matchAll(/'([^']+)': require\('[^']+\/voices\/([^']+)'\)/g)];
  const files = readdirSync(new URL('../assets/jaap/voices/', import.meta.url));
  assert.equal(mapped.length, 30);
  assert.equal(new Set(MANTRAS.map(mantra => mantra.id)).size, MANTRAS.length);
  assert.deepEqual(mapped.map(match => match[2]).sort(), files.sort());
  for (const [, id] of mapped) assert.ok(MANTRAS.some(mantra => mantra.id === id), id);
  for (const lang of ['en', 'hi', 'hinglish']) {
    assert.notEqual(translate('Mute Jaap sound', undefined, lang), translate('Turn Jaap sound on', undefined, lang));
  }
});
