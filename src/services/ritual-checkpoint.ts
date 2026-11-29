import type { GitaVerse } from '../data/gita-verses';
import { BREATHING_PREPARATION_SECONDS, BREATHING_SESSION_SECONDS, LEGACY_BREATHING_SESSION_SECONDS } from './breathing.ts';

type Base = { version: 1; sessionId: string; stage: 'breathe' | 'gita' };
export type BreathingCheckpoint = Base & { stage: 'breathe'; elapsed: number; preparation: number; lifecycle: 'preparing' | 'active' | 'paused' | 'complete' };
export type GitaCheckpoint = Base & { stage: 'gita'; verse: GitaVerse; positionMs: number; playedThroughMs: number; completionMs: number; playbackFinished?: boolean; durationMs?: number; readingAvailable: boolean; readingConfirmed: boolean; complete: boolean; paused: boolean };
/** Unfinished breathing always re-enters through the full Get Ready countdown. */
export function breathingEntryState(checkpoint: BreathingCheckpoint | null) {
  return checkpoint?.lifecycle === 'complete' && [BREATHING_SESSION_SECONDS, LEGACY_BREATHING_SESSION_SECONDS].includes(checkpoint.elapsed)
    ? { lifecycle: 'complete' as const, elapsed: BREATHING_SESSION_SECONDS, preparation: 0 }
    : { lifecycle: 'preparing' as const, elapsed: 0, preparation: BREATHING_PREPARATION_SECONDS };
}
export type RitualCheckpoint = BreathingCheckpoint | GitaCheckpoint;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
export function parseRitualCheckpoint(raw: string | null, sessionId: string | null | undefined, stage: RitualCheckpoint['stage']): RitualCheckpoint | null {
  if (!raw || !sessionId || raw.length > 65536) return null;
  try {
    const c = JSON.parse(raw);
    if (c.version !== 1 || c.sessionId !== sessionId || c.stage !== stage) return null;
    if (stage === 'breathe') {
      if (!Number.isInteger(c.elapsed) || c.elapsed < 0 || c.elapsed > LEGACY_BREATHING_SESSION_SECONDS || !Number.isInteger(c.preparation) || c.preparation < 0 || c.preparation > BREATHING_PREPARATION_SECONDS || !['preparing', 'active', 'paused', 'complete'].includes(c.lifecycle)) return null;
      if (c.lifecycle !== 'complete') return c;
      if (![BREATHING_SESSION_SECONDS, LEGACY_BREATHING_SESSION_SECONDS].includes(c.elapsed)) return null;
      return { ...c, elapsed: BREATHING_SESSION_SECONDS, preparation: 0 };
    }
    const v = c.verse;
    if (!v || typeof v.id !== 'string' || !v.id || !['sanskrit', 'transliteration', 'meaning', 'takeaway', 'context', 'reflectionPrompt'].every(k => typeof v[k] === 'string') || !Array.isArray(v.words) || !v.words.every((w: { sanskrit?: unknown; meaning?: unknown }) => typeof w?.sanskrit === 'string' && typeof w.meaning === 'string')) return null;
    if (!finite(c.positionMs) || !finite(c.playedThroughMs) || !finite(c.completionMs) || !['readingAvailable', 'readingConfirmed', 'complete', 'paused'].every(k => typeof c[k] === 'boolean')) return null;
    if (c.playbackFinished !== undefined && typeof c.playbackFinished !== 'boolean') return null;
    if (c.durationMs !== undefined && !finite(c.durationMs)) return null;
    const limit = c.durationMs > 0 ? c.durationMs : c.completionMs;
    if (v.narration && (!playableNarration(v.narration) || c.completionMs !== narrationBoundary(v.narration) || c.positionMs > limit || c.playedThroughMs > limit)) return null;
    if (c.playbackFinished && (!v.narration || !(c.durationMs > 0))) return null;
    // Old completed sessions retain their original evidence. Unfinished legacy
    // sessions must use the new natural-end rule, even if their old boundary was reached.
    const legacyComplete = c.playbackFinished === undefined && c.complete && c.completionMs > 0 && c.playedThroughMs >= c.completionMs;
    if (c.complete && !legacyComplete && !canCompleteGita(!!c.playbackFinished, c.readingAvailable && c.readingConfirmed)) return null;
    return c;
  } catch { return null; }
}
export function validNarration(n: GitaVerse['narration']): boolean {
  if (!n || !finite(n.completionMs) || n.completionMs <= 0 || !Array.isArray(n.segments) || !n.segments.length) return false;
  const source = n.audioSource;
  if (!(typeof source === 'number' || (source && typeof source.uri === 'string' && source.uri.startsWith('file://')))) return false;
  let end = 0;
  return n.segments.every(s => {
    const valid = ['intro', 'sanskrit', 'meaning'].includes(s.kind) && typeof s.text === 'string' && finite(s.startMs) && finite(s.endMs) && s.startMs >= end && s.endMs > s.startMs && s.endMs <= n.completionMs;
    end = s.endMs; return valid;
  });
}
/** Playback safety is independent of optional, potentially incorrect cue metadata. */
export function playableNarration(n: GitaVerse['narration']): boolean {
  const source = n?.audioSource;
  return (typeof source === 'number' && Number.isFinite(source) && source > 0)
    || !!(source && typeof source === 'object' && typeof source.uri === 'string' && source.uri.startsWith('file://'));
}
export function narrationBoundary(n: GitaVerse['narration']): number {
  return finite(n?.completionMs) ? n.completionMs : 0;
}
export function canCompleteGita(playbackFinished: boolean, readingConfirmed: boolean): boolean {
  return playbackFinished || readingConfirmed;
}
export type ListeningSample = { positionMs: number; now: number; playing: boolean; visible: boolean };
/** Only contiguous foreground playback counts. Seeks, background gaps, and clock jumps do not. */
export function advanceListening(through: number, previous: ListeningSample | null, next: ListeningSample, end: number): number {
  if (!previous || !previous.playing || !previous.visible || !next.visible) return through;
  const wall = next.now - previous.now, delta = next.positionMs - previous.positionMs;
  if (wall < 0 || wall > 2000 || delta < 0 || delta > wall + 250 || previous.positionMs > through + 150) return through;
  return Math.min(end, Math.max(through, next.positionMs));
}
