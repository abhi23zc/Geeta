import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { useProgress } from '@/features/progress/provider';
import { useQuiz } from '@/features/quiz/provider';
import { Button, Copy, Panel, QuizScreen, useCopy } from '@/features/quiz/ui';
import { confirmAction } from '@/features/quiz/actions';
import { useLanguage } from '@/i18n/provider';
import { dateKey } from '@/features/quiz/engine';
import { familyMode } from '../../../shared/quiz-progress';

const periodStart = (days: number) => {
  const now = new Date();
  now.setDate(now.getDate() - days);
  return dateKey(now);
};

export default function QuizDashboard() {
  const router = useRouter();
  const { account, signIn } = useProgress();
  const { bank, progress, busy, syncStatus, importAvailable, importGuest, retry } = useQuiz();
  const { formatNumber } = useLanguage();
  const t = useCopy();
  const completed = bank?.lessons.filter(lesson => progress?.lessons[lesson.id]?.complete).length ?? 0;
  const mastered = Object.values(progress?.questions ?? {}).filter(question => question.mastered).length;
  const totals = progress?.totals;
  const accuracy = totals?.answered ? `${formatNumber(Math.round(100 * totals.correct / totals.answered))}%` : '—';
  const rounds = progress?.history ?? [];
  const thisWeek = periodStart(6), lastWeek = periodStart(13), today = dateKey();
  const recent = rounds.filter(round => round.date >= thisWeek && round.date <= today);
  const older = rounds.filter(round => round.date >= lastWeek && round.date < thisWeek);
  const score = (items: typeof rounds) => {
    const solo = items.filter(item => !familyMode(item.mode));
    const answered = solo.reduce((sum, item) => sum + item.total, 0);
    const correct = solo.reduce((sum, item) => sum + item.score, 0);
    return answered ? `${formatNumber(Math.round(100 * correct / answered))}%` : '—';
  };
  const personalBests = Object.entries(progress?.bests ?? {}).map(([key, correct]) => {
    const [, topic, difficulty, total] = key.split(':');
    return { key, topic, difficulty, total: Number(total), correct };
  }).filter(item => item.total > 0).sort((a, b) => b.correct / b.total - a.correct / a.total || b.total - a.total);
  const lang = progress?.settings.language ?? 'en';
  const statuses = {
    syncing: t('Syncing quiz progress…', 'क्विज़ की प्रगति सिंक हो रही है…'),
    synced: t('Quiz progress synced', 'क्विज़ की प्रगति सिंक हो गई'),
    pending: t('Saved on this device. Waiting for the next hourly sync.', 'इस फ़ोन पर सहेजा गया। अगली सिंक का इंतज़ार है।'),
    offline: t('Offline. Changes are saved here.', 'ऑफलाइन। बदलाव इस फ़ोन पर सहेजे गए हैं।'),
    error: t('Could not sync quiz progress.', 'क्विज़ की प्रगति सिंक नहीं हो सकी।'),
  };
  return <QuizScreen title={t('My Quiz Progress', 'मेरी क्विज़ प्रगति')}>
    <Panel>
      <Copy title>{t('Progress account', 'प्रगति का खाता')}</Copy>
      {account.user ? <>
        <Copy small>{syncStatus ? statuses[syncStatus] : t('Connecting…', 'कनेक्ट हो रहा है…')}</Copy>
        {(syncStatus === 'error' || syncStatus === 'offline') && <Button label={t('Retry sync', 'फिर सिंक करें')} onPress={retry} />}
        {importAvailable && <Button disabled={busy} label={t('Import quiz progress from this phone', 'इस फ़ोन से क्विज़ प्रगति जोड़ें')}
          onPress={() => confirmAction(t('Import quiz progress?', 'क्विज़ प्रगति जोड़ें?'),
            t('Add the quiz progress on this phone to the Google account you signed in with.', 'इस फ़ोन की क्विज़ प्रगति अपने Google खाते में जोड़ें।'),
            t('Import', 'जोड़ें'), () => { void importGuest(); })} />}
      </> : <>
        <Copy small>{t('Sign in to restore your quiz progress on another device.', 'दूसरे डिवाइस पर अपनी क्विज़ प्रगति पाने के लिए साइन इन करें।')}</Copy>
        <Button disabled={account.busy} label={t('Continue with Google', 'Google से जारी रखें')} onPress={() => { void signIn(); }} />
      </>}
      {account.error && <Text accessibilityRole="alert" style={{ color: '#991B1B', fontSize: 13, lineHeight: 19 }}>{account.error}</Text>}
    </Panel>
    <Panel>
      <Copy title>{t('Lifetime progress', 'अब तक की प्रगति')}</Copy>
      <Copy>{t('Journey lessons', 'ज्ञान यात्रा के पाठ')} · {formatNumber(completed)}/{formatNumber(bank?.lessons.length ?? 0)}</Copy>
      <Copy>{t('Questions mastered', 'सीखे हुए प्रश्न')} · {formatNumber(mastered)}</Copy>
      <Copy>{t('Solo accuracy', 'अकेले खेलने की सटीकता')} · {accuracy}</Copy>
      <Copy>{t('Solo rounds', 'अकेले खेले गए दौर')} · {formatNumber(totals?.soloRounds ?? 0)}</Copy>
      <Copy>{t('Family rounds', 'परिवार के साथ खेले गए दौर')} · {formatNumber(totals?.familyRounds ?? 0)}</Copy>
    </Panel>
    <Panel>
      <Copy title>{t('Compare your last two weeks', 'अपने पिछले दो हफ़्तों की तुलना करें')}</Copy>
      <Copy small>{t('Based on the latest 50 saved rounds. Accuracy includes solo rounds.', 'पिछले 50 सहेजे दौरों पर आधारित। सटीकता में अकेले खेले दौर शामिल हैं।')}</Copy>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        <View style={{ flexGrow: 1, minWidth: 130 }}><Copy title>{t('Last 7 days', 'पिछले 7 दिन')}</Copy>
          <Copy>{formatNumber(recent.length)} {t('rounds', 'दौर')} · {score(recent)}</Copy></View>
        <View style={{ flexGrow: 1, minWidth: 130 }}><Copy title>{t('Previous 7 days', 'उससे पहले के 7 दिन')}</Copy>
          <Copy>{formatNumber(older.length)} {t('rounds', 'दौर')} · {score(older)}</Copy></View>
      </View>
      <Button label={t('View quiz history', 'क्विज़ इतिहास देखें')} onPress={() => router.push('/quiz/history')} />
    </Panel>
    <Panel>
      <Copy title>{t('Personal bests', 'आपके सबसे अच्छे स्कोर')}</Copy>
      {personalBests.length ? personalBests.map(item => {
        const topic = bank?.topics.find(topic => topic.id === item.topic)?.title[lang] ??
          (item.topic === 'all' ? t('All topics', 'सभी विषय') : item.topic);
        const difficulty = { any: t('Any difficulty', 'कोई भी स्तर'), easy: t('Easy', 'आसान'),
          medium: t('Medium', 'मध्यम'), advanced: t('Advanced', 'कठिन') }[item.difficulty];
        return <Copy key={item.key}>{topic} · {difficulty} · {formatNumber(item.correct)}/{formatNumber(item.total)}</Copy>;
      }) : <Copy small>{t('Complete a quick quiz to set your first best score.', 'पहला सबसे अच्छा स्कोर पाने के लिए एक छोटी क्विज़ पूरी करें।')}</Copy>}
    </Panel>
  </QuizScreen>;
}
