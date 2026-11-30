import { useRouter } from 'expo-router';
import { posthog } from '@/config/posthog';
import { startSession } from './engine';
import { useQuiz } from './provider';
import type { StartOptions } from './types';
import { Button, useCopy } from './ui';
import { confirmAction } from './actions';

export function StartButton({ label, options }: { label: string; options: StartOptions }) {
  const { bank, progress, busy, commit } = useQuiz(), router = useRouter(), t = useCopy();
  const start = async () => {
    if (!bank) return;
    let startedSession: ReturnType<typeof startSession> | null = null;
    const saved = await commit(p => {
      const session = startSession(bank, { ...p, active: null }, options);
      startedSession = session;
      return { ...p, active: session };
    });
    if (saved && startedSession) {
      posthog?.capture('quiz_started', {
        question_count: startedSession.questions.length,
        quiz_mode: startedSession.mode,
      });
      router.push('/quiz/play');
    }
  };
  return <Button primary label={label} disabled={busy} onPress={() => {
    if (progress?.active && progress.active.phase !== 'results') {
      confirmAction(t('Unfinished quiz', 'अधूरी क्विज़'), t('Discard the unfinished round and start this one? To resume, use Continue on the quiz home.', 'अधूरी क्विज़ छोड़कर यह शुरू करें? जारी रखने के लिए क्विज़ होम पर जारी रखें चुनें।'), t('Discard & start', 'छोड़ें और शुरू करें'), () => { void start(); });
    } else void start();
  }} />;
}
