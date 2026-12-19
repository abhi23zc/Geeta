export const QUIZ_SYNC_INTERVAL_MS = 60 * 60 * 1000;
export const QUIZ_SYNC_BATCH_SIZE = 100;

export function canStartQuizSync(
  lastAttempt: number | undefined,
  now: number,
  reason: 'automatic' | 'retry' | 'reset',
) {
  return reason !== 'automatic' || !lastAttempt || now - lastAttempt >= QUIZ_SYNC_INTERVAL_MS;
}
