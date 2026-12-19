import { useRouter } from 'expo-router';
import { track } from '@/analytics/events';
import { quizAvailability, startSession } from './engine';
import { useQuiz } from './provider';
import type { StartOptions } from './types';
import { Button, Copy, useCopy } from './ui';
import { confirmAction } from './actions';

export function StartButton({ label, options }: { label: string; options: StartOptions }) {
  const { bank, progress, busy, commit } = useQuiz(), router = useRouter(), t = useCopy();
  const start = async () => {
    if (!bank) return;
    const change: { started?: ReturnType<typeof startSession>; discarded?: ReturnType<typeof startSession> } = {};
    const saved = await commit(p => {
      const session = startSession(bank, { ...p, active: null }, options);
      change.started = session;
      if (p.active && p.active.phase !== 'results') change.discarded = p.active;
      return { ...p, active: session };
    });
    const startedSession = change.started;
    if (saved && startedSession) {
      if (change.discarded) track('quiz_round_action', { attempt_id: change.discarded.id, action: 'discarded', quiz_mode: change.discarded.mode });
      track('quiz_started', {
        attempt_id: startedSession.id,
        entry_point: 'manual',
        question_count: startedSession.questions.length,
        quiz_mode: startedSession.mode,
      });
      router.push('/quiz/play');
    }
  };
  const unavailable = bank && progress ? quizAvailability(bank, progress, options) : null;
  return <><Button primary label={label} disabled={busy || !bank || !progress || !!unavailable} onPress={() => {
    if (progress?.active && progress.active.phase !== 'results') {
      confirmAction(t('Unfinished quiz', 'अधूरी क्विज़'), t('Discard the unfinished round and start this one? To resume, use Continue on the quiz home.', 'अधूरी क्विज़ छोड़कर यह शुरू करें? जारी रखने के लिए क्विज़ होम पर जारी रखें चुनें।'), t('Discard & start', 'छोड़ें और शुरू करें'), () => { void start(); });
    } else void start();
  }} />
  {unavailable && <Copy small>{unavailable === 'empty'
    ? t('No questions match this selection.', 'इस चयन के लिए कोई प्रश्न नहीं है।')
    : t('Not enough questions for this selection. Try a different topic, difficulty or round length.',
      'इस चयन के लिए पर्याप्त प्रश्न नहीं हैं। दूसरा विषय, स्तर या दौर की लंबाई चुनें।')}</Copy>}</>;

}
