import type { GitaNarration } from '../data/gita-verses';
import { advanceListening, type ListeningSample } from './ritual-checkpoint.ts';

export type PlaybackState = 'loading' | 'ready' | 'playing' | 'paused' | 'retrying' | 'finished' | 'unavailable';
export type PlaybackStatus = { currentTime: number; duration: number; playing: boolean; isLoaded: boolean; isBuffering: boolean; didJustFinish: boolean; error?: string | null };
export type PlaybackView = { state: PlaybackState; positionMs: number; throughMs: number; playbackFinished: boolean; durationMs: number; readingAvailable: boolean; preparing: boolean; reason: string };
type Recording = { narration: GitaNarration; release: () => void };
type Options = {
  narration?: GitaNarration;
  positionMs?: number;
  throughMs?: number;
  playbackFinished?: boolean;
  durationMs?: number;
  readingAvailable?: boolean;
  initiallyPaused?: boolean;
  eligible: () => boolean;
  player: { pause: () => void; play: () => void; seekTo: (seconds: number) => Promise<void>; replace: (source: GitaNarration['audioSource']) => void; readonly isLoaded: boolean };
  prepare: () => Promise<Recording>;
  repaired: (narration: GitaNarration) => Promise<void>;
  installed?: (narration: GitaNarration) => void;
  changed: (view: PlaybackView) => void;
  now?: () => number;
  diagnostic?: (event: string, generation: number, state: PlaybackState) => void;
};

/** A screen session owns one controller and one status subscription. Commands never depend on rendered status. */
export function createGitaPlayback(options: Options) {
  let narration = options.narration;
  let view: PlaybackView = { state: narration ? 'loading' : 'unavailable', positionMs: options.positionMs ?? 0,
    throughMs: options.throughMs ?? 0, playbackFinished: !!options.playbackFinished, durationMs: options.durationMs ?? 0,
    readingAvailable: !narration || !!options.readingAvailable, preparing: false, reason: '' };
  let generation = 0, intent = false, boundaryHandled = false, seeking = false, preparing = false, disposed = false;
  let sample: ListeningSample | null = null, release: (() => void) | undefined;
  let readyWait: { resolve: () => void; reject: () => void } | undefined;
  const now = options.now ?? Date.now;
  let movement = now(), visible = false, observed = '', wasLoaded = false;
  let started = false, advanced = false, commandPosition = view.positionMs;
  const diagnostic = (event: string) => {
    try { options.diagnostic?.(event, generation, view.state); }
    catch { /* Development logging must never interrupt playback or teardown. */ }
  };
  const publish = (patch: Partial<PlaybackView>) => {
    if (disposed) return;
    const next = { ...view, ...patch };
    if (Object.keys(next).some(key => next[key as keyof PlaybackView] !== view[key as keyof PlaybackView])) {
      if (next.state !== view.state) diagnostic(`transition:${next.state}`);
      view = next; options.changed({ ...view });
    }
  };
  const safePause = () => { try { options.player.pause(); } catch { /* Native teardown. */ } };
  const valid = (command: number) => command === generation && !disposed && options.eligible();
  const fail = (reason = 'Narration could not play. Retry or continue by reading.') => {
    generation++; intent = false; sample = null; seeking = false;
    readyWait?.reject(); readyWait = undefined;
    publish({ state: 'unavailable', readingAvailable: true, reason }); safePause();
  };
  const invalidate = () => {
    generation++; intent = false; sample = null; seeking = false; started = false; advanced = false;
    readyWait?.reject(); readyWait = undefined;
  };
  const cancel = () => {
    if (disposed) return;
    invalidate();
    diagnostic('cancel'); safePause();
    if (view.state !== 'finished' && view.state !== 'unavailable') publish({ state: 'paused' });
  };
  const waitReady = () => options.player.isLoaded ? Promise.resolve() : new Promise<void>((resolve, reject) => {
    readyWait = { resolve, reject: () => reject(new Error('Cancelled')) };
  });
  const play = async (restart = false) => {
    if (disposed || !narration || preparing || !options.eligible()) return;
    const command = ++generation;
    readyWait?.reject(); readyWait = undefined;
    diagnostic(restart ? 'replay' : 'play');
    intent = true; movement = now(); sample = null; seeking = true; boundaryHandled = false; started = false; advanced = false;
    publish({ state: 'loading' });
    try {
      await waitReady();
      if (!valid(command)) return;
      const atEnd = view.durationMs > 0 && view.positionMs >= view.durationMs;
      const position = restart || atEnd ? 0 : view.positionMs;
      await options.player.seekTo(position / 1000);
      if (!valid(command)) return;
      seeking = false; sample = null; commandPosition = position; publish({ positionMs: position, state: 'playing' });
      options.player.play();
    } catch { if (valid(command)) fail(); }
  };
  const retry = async () => {
    if (disposed || preparing || !options.eligible()) return;
    cancel(); preparing = true;
    const command = ++generation;
    movement = now(); intent = true;
    publish({ state: 'retrying', preparing: true }); diagnostic('retry');
    let prepared: Recording | undefined;
    try {
      prepared = await options.prepare();
      if (!valid(command)) return;
      // Persist the repaired local URI before native playback can use it.
      await options.repaired(prepared.narration);
      if (!valid(command)) return;
      release?.(); release = prepared.release; narration = prepared.narration; prepared = undefined;
      options.installed?.(narration);
      seeking = true; boundaryHandled = false; sample = null;
      options.player.replace(narration.audioSource);
      await waitReady();
      if (!valid(command)) return;
      const position = 0;
      await options.player.seekTo(position / 1000);
      if (!valid(command)) return;
      seeking = false; sample = null; commandPosition = position; publish({ positionMs: position, state: 'playing', reason: '' });
      options.player.play();
    } catch (error) {
      if (valid(command)) {
        const message = error instanceof Error ? error.message : '';
        const explained = ['Content refresh is running. Try again shortly.', 'Waiting for Wi-Fi',
          'Recording downloads require Android. You can complete by reading.', 'Matching recording metadata is unavailable. You can complete by reading.',
          'Connect to repair this recording, or complete by reading.', 'Not enough free storage for upcoming content',
          'Sync ownership expired', 'Audio checksum verification failed', 'Download paused'];
        fail(explained.includes(message) ? message : undefined);
      }
    } finally { prepared?.release(); preparing = false; publish({ preparing: false }); }
  };
  const observe = (status: PlaybackStatus) => {
    if (disposed || !narration) return;
    const signature = `${status.isLoaded}:${status.playing}:${status.isBuffering}:${status.didJustFinish}:${!!status.error}`;
    if (signature !== observed) { observed = signature; diagnostic('observe'); }
    if (status.isLoaded && !wasLoaded && options.eligible()) movement = now();
    wasLoaded = status.isLoaded;
    if (status.isLoaded) {
      readyWait?.resolve(); readyWait = undefined;
      if (view.state === 'loading' && !intent) publish({ state: options.initiallyPaused ? 'paused' : 'ready' });
    }
    if (!options.eligible()) { sample = null; return; }
    if (status.error && view.state !== 'unavailable') { fail(); return; }
    if (status.isLoaded && Number.isFinite(status.duration) && status.duration > 0) {
      const durationMs = Math.max(1, Math.round(status.duration * 1000));
      publish({ durationMs, positionMs: Math.min(view.positionMs, durationMs), throughMs: Math.min(view.throughMs, durationMs) });
    }
    if (seeking || preparing || boundaryHandled || !intent) return;
    if (!Number.isFinite(status.currentTime)) return;
    const end = view.durationMs || Number.MAX_SAFE_INTEGER;
    const position = Math.min(end, Math.max(0, Math.round(status.currentTime * 1000)));
    if (status.playing && !status.isBuffering && !status.didJustFinish) started = true;
    if (started && position > commandPosition) advanced = true;
    const next = { positionMs: position, now: now(), playing: status.playing && !status.isBuffering, visible: true };
    if (position !== view.positionMs) movement = next.now;
    const through = advanceListening(view.throughMs, sample, next, end);
    sample = next;
    publish({ positionMs: position, throughMs: through, state: status.playing ? 'playing' : view.state });
    if (status.didJustFinish && status.isLoaded && !status.isBuffering && started && advanced && view.durationMs > 0) {
      // Latch before pause can synchronously publish another status event.
      boundaryHandled = true; intent = false; sample = null;
      publish({ state: 'finished', playbackFinished: true, reason: '' });
      diagnostic('boundary'); safePause();
    } else if (started && !status.playing && !status.isBuffering && status.isLoaded && view.state === 'playing') {
      // An interruption is a pause, not a natural end or audio failure.
      intent = false; sample = null; publish({ state: 'paused' });
    }
  };
  const tick = () => {
    if (disposed) return;
    const active = options.eligible();
    if (!active) { visible = false; movement = now(); return; }
    if (!visible) { visible = true; movement = now(); }
    if ((intent || view.state === 'loading') && now() - movement >= 15000) {
      fail('Narration stopped making progress. Retry or continue by reading.');
    }
  };
  return { play, retry, observe, tick, cancel, getView: () => ({ ...view }),
    dispose: () => {
      if (disposed) return;
      // Latch disposal before native pause can synchronously emit a status event.
      disposed = true;
      invalidate();
      safePause();
      const ownedRelease = release;
      release = undefined;
      ownedRelease?.();
    } };
}

/** Reject unreliable synchronization while retaining the playable recording. */
export function validPracticeCues(narration: GitaNarration | undefined, durationMs: number,
  text: { sanskrit: string; transliteration: string; meaning: string }): boolean {
  if (!narration || !Number.isFinite(durationMs) || durationMs <= 0 || !Array.isArray(narration.segments) || !narration.segments.length) return false;
  let end = 0;
  if (!narration.segments.every(segment => {
    if (!segment || !['intro', 'sanskrit', 'meaning'].includes(segment.kind) || typeof segment.text !== 'string'
      || !Number.isFinite(segment.startMs) || !Number.isFinite(segment.endMs)
      || segment.startMs < end || segment.endMs <= segment.startMs || segment.endMs > durationMs) return false;
    end = segment.endMs; return true;
  })) return false;
  return alignedCues(text.sanskrit, narration.segments.filter(s => s.kind === 'sanskrit'), text.transliteration)
    && !!text.meaning.trim() && alignedCues(text.meaning, narration.segments.filter(s => s.kind === 'meaning'));
}

export function automaticGitaTab(manual: boolean, finished: boolean, playing: boolean,
  cuesValid: boolean, positionMs: number, meaningStart?: number): 'shloka' | 'meaning' | null {
  if (manual) return null;
  if (finished) return 'meaning';
  if (!playing || !cuesValid || meaningStart === undefined) return null;
  return positionMs >= meaningStart ? 'meaning' : 'shloka';
}

/** Cue text must cover the entire frozen block; transliteration also needs one cue per line. */
export function alignedCues(text: string, cues: readonly { text: string }[], transliteration?: string) {
  const normalize = (value: string) => value.replace(/\s+/g, ' ').trim();
  return cues.length > 0 && normalize(cues.map(cue => cue.text).join(' ')) === normalize(text)
    && (transliteration === undefined || (transliteration.split('\n').filter(line => line.trim()).length === cues.length
      && text.split('\n').filter(line => line.trim()).length === cues.length
      && text.split('\n').filter(line => line.trim()).every((line, index) => normalize(line) === normalize(cues[index].text))));
}
