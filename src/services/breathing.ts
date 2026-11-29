/** One configuration for the timer, display and persisted completion boundary. */
export const BREATHING_PHASE_SECONDS = [4, 4, 6] as const;
export const BREATHING_ROUNDS = 3;
export const BREATHING_PREPARATION_SECONDS = 3;
export const BREATHING_ROUND_SECONDS = BREATHING_PHASE_SECONDS.reduce<number>((sum, seconds) => sum + seconds, 0);
export const BREATHING_SESSION_SECONDS = BREATHING_ROUNDS * BREATHING_ROUND_SECONDS;
// Version-one checkpoints from the previous five-round practice remain readable.
export const LEGACY_BREATHING_SESSION_SECONDS = 70;

export function breathingFrame(elapsed: number) {
  const seconds = Math.min(Math.max(0, elapsed), BREATHING_SESSION_SECONDS);
  const roundSecond = Math.min(seconds, BREATHING_SESSION_SECONDS - 1) % BREATHING_ROUND_SECONDS;
  let phaseIndex = 0, phaseEnd = BREATHING_PHASE_SECONDS[0] as number;
  while (roundSecond >= phaseEnd && phaseIndex < BREATHING_PHASE_SECONDS.length - 1) {
    phaseIndex += 1;
    phaseEnd += BREATHING_PHASE_SECONDS[phaseIndex];
  }
  return {
    phaseIndex,
    secondsLeft: phaseEnd - roundSecond,
    currentRound: Math.min(BREATHING_ROUNDS, Math.floor(seconds / BREATHING_ROUND_SECONDS) + 1),
    complete: seconds === BREATHING_SESSION_SECONDS,
  };
}
