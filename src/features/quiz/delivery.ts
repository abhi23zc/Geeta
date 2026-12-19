import { sha256 } from 'js-sha256';
import { track } from '@/analytics/events';
import { quizKV } from './kv';
import { readQuiz, quizId, type QuizRelease } from '../../../shared/quiz-content';
import type { QuizBank } from './types';

const cacheKey = 'geeta:quiz-bank-v1';
function endpoint() {
  try {
    const override = process.env.EXPO_PUBLIC_QUIZ_API_URL;
    if (override) return new URL(override.endsWith('/') ? override : `${override}/`).href;
    const content = process.env.EXPO_PUBLIC_CONTENT_API_URL;
    return content ? new URL('/api/quiz/', content).href : '';
  }
  catch { return ''; }
}
export const quizApi = endpoint();
let cached: Promise<QuizBank> | undefined;
let flight: Promise<QuizBank> | undefined;
let reportedFallback = false;

async function verified(raw: string, release: QuizRelease) {
  if (raw.length > 6_000_000 || !quizId(release?.id) || !/^[0-9a-f]{64}$/.test(release.digest)) {
    throw new Error('Invalid quiz package.');
  }
  const checksum = sha256(raw);
  if (checksum !== release.digest) throw new Error('Quiz package verification failed.');
  const bank = readQuiz(JSON.parse(raw));
  if (bank.revision !== release.id) throw new Error('Unexpected quiz release.');
  return bank;
}

export function localQuiz() {
  cached ??= (async () => {
    try {
      const stored = await quizKV.getItem(cacheKey);
      if (stored) {
        const { raw, release } = JSON.parse(stored);
        return await verified(raw, release);
      }
    } catch { /* Use the bundled bank if the cache cannot be read. */ }
    const { bundledRepository } = await import('./bank');
    return bundledRepository.load();
  })();
  return cached;
}

export async function quizRequest(path: string, init?: RequestInit) {
  if (!quizApi) throw new Error('Quiz service is unavailable.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(new URL(path, quizApi), { ...init, signal: controller.signal });
    if (!response.ok) throw new Error(`Quiz service returned ${response.status}.`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

export function refreshQuiz() {
  flight ??= (async () => {
    const previous = await localQuiz();
    if (!quizApi) return previous;
    try {
      const release = JSON.parse(await quizRequest('manifest')) as QuizRelease | null;
      if (!release || release.id === previous.revision) return previous;
      if (!quizId(release.id)) throw new Error('Invalid quiz release ID.');
      const raw = await quizRequest(`package/${release.id}`);
      const bank = await verified(raw, release);
      await quizKV.setItem(cacheKey, JSON.stringify({ release, raw }));
      cached = Promise.resolve(bank);
      reportedFallback = false;
      track('quiz_content_delivery', { result: 'downloaded' });
      return bank;
    } catch {
      if (!reportedFallback) track('quiz_content_delivery', { result: 'fallback' });
      reportedFallback = true;
      return previous;
    }
  })().finally(() => { flight = undefined; });
  return flight;
}
