import { track } from '@/analytics/events';
import React, { useEffect, useRef } from 'react';
import { useProgress } from '@/features/progress/provider';
import { useLanguage } from '@/i18n/provider';
import {
  Pressable,
  AppState,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useIsFocused, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import {
  Flame,
  RotateCcw,
  Zap,
  Compass,
  Bookmark,
  Settings,
  ChevronRight,
  Flower2,
  History,
  Users,
} from 'lucide-react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';

import { AruMascot } from '@/components/aru-mascot';
import { useQuiz } from '@/features/quiz/provider';
import { dailyQuizOptions, startSession } from '@/features/quiz/engine';
import { useAlarmPresentation } from '@/navigation/alarm-presentation';
import { getAlarmPresentationState } from '@/services/alarm';
import { Button, Copy, QuizScreen, useCopy, useQuizTextScale } from '@/features/quiz/ui';
import { dayKey } from '@/features/progress/model';
import { C } from '@/constants/ritual-theme';
import { useScreenVideoGuide, VideoGuideButton } from '@/features/video-onboarding';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function PathwayCard({
  title,
  subtitle,
  icon,
  bgColor,
  borderColor,
  onPress,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  bgColor: string;
  borderColor: string;
  onPress: () => void;
}) {
  const pressed = useSharedValue(0);
  const reduced = useReducedMotion();

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: reduced ? 1 : 1 - pressed.value * 0.02 },
      { translateY: reduced ? 0 : pressed.value * 2 },
    ],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      onPress={onPress}
      onPressIn={() => {
        pressed.value = withTiming(1, { duration: 80 });
      }}
      onPressOut={() => {
        pressed.value = withTiming(0, { duration: 120 });
      }}
      style={[
        s.pathwayCard,
        { backgroundColor: bgColor, borderColor },
        animStyle,
      ]}
    >
      <View style={s.pathwayIconWrap}>{icon}</View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Copy title style={s.pathwayTitle}>{title}</Copy>
        <Copy small style={s.pathwaySub}>{subtitle}</Copy>
      </View>
      <ChevronRight size={18} color={C.muted} style={{ flexShrink: 0 }} />
    </AnimatedPressable>
  );
}

export default function QuizHome() {
  const { progress: daily, today } = useProgress();
  const { t: appCopy, formatNumber } = useLanguage();
  const { progress, bank, busy, commit, refreshContent } = useQuiz();
  const { widget } = useLocalSearchParams<{ widget?: string }>();
  const focused = useIsFocused();
  const navigation = useNavigation();
  const alarm = useAlarmPresentation();
  const handlingWidget = useRef(false);
  const router = useRouter();
  const t = useCopy();
  const { width } = useWindowDimensions();
  const textScale = useQuizTextScale();
  const compactHero = width < 360 || textScale > 1.1;
  useScreenVideoGuide('quiz', { enabled: !!progress });

  const totalLessons = bank?.lessons.length ?? 0;
  const completedLessons = bank?.lessons.filter(l => progress?.lessons[l.id]?.complete).length ?? 0;
  useEffect(() => { if (focused) refreshContent(); }, [focused, refreshContent]);

  // A results-phase session from a previous day should not block starting a fresh quiz.
  // Treat it as "no active session" so the user sees "Start Today's Quest" instead of "View Results".
  const rawActive = progress?.active ?? null;
  const effectiveActive = (() => {
    if (!rawActive) return null;
    if (rawActive.phase !== 'results') return rawActive;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const sessionDay = progress?.history.find(round => round.id === rawActive.id)?.date ??
      dayKey(new Date(rawActive.startedAt), timezone);
    return sessionDay === today ? rawActive : null;
  })();

  useEffect(() => {
    if (widget !== '1' || !focused || alarm.active || alarm.loading || AppState.currentState !== 'active' ||
        !bank || !progress || busy || handlingWidget.current) return;
    handlingWidget.current = true;
    router.setParams({ widget: undefined });
    const open = async () => {
      try {
        track('feature_opened', { feature: 'quiz', entry_point: 'widget' });
        let ready = !!effectiveActive;
        if (!effectiveActive) {
          const change: { started?: ReturnType<typeof startSession> } = {};
          ready = await commit(p => {
            const started = startSession(bank, p, dailyQuizOptions);
            change.started = started;
            return { ...p, active: started };
          });
          const started = change.started;
          if (ready && started) track('quiz_started', {
            attempt_id: started.id, entry_point: 'widget',
            question_count: started.questions.length, quiz_mode: started.mode,
          });
        } else if (effectiveActive.phase !== 'results') {
          track('quiz_round_action', { action: 'resumed', attempt_id: effectiveActive.id, entry_point: 'widget', quiz_mode: effectiveActive.mode });
        }
        const presentation = getAlarmPresentationState();
        if (ready && !presentation.active && !presentation.loading &&
            navigation.isFocused() && AppState.currentState === 'active') router.push('/quiz/play');
      } finally {
        handlingWidget.current = false;
      }
    };
    void open();
  }, [widget, focused, alarm.active, alarm.loading, bank, progress, busy, effectiveActive, commit, navigation, router]);

  return (
    <QuizScreen
      title={t('Culture Quiz', 'संस्कृति क्विज़')}
      subtitle={t('Vedic Wisdom Arena', 'वैदिक ज्ञान साधना')}
      showBack
      rightElement={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Settings', 'सेटिंग्स')}
            onPress={() => router.push('/quiz/settings')}
            style={s.settingsBtn}
          >
            <Settings size={18} color={C.inkSoft} />
          </Pressable>
          <VideoGuideButton id="quiz" />
        </View>
      }
    >
      {/* ── 1. Daily Sacred Quest / Active Session Hero Card ───────────────── */}
      <View style={s.heroCard}>
        <View style={s.heroTopRow}>
          <View style={s.heroLeft}>
            <View style={s.heroChipsRow}>
              <View style={s.questChip}>
                {effectiveActive ? (
                  <Zap size={12} color={C.goldDark} style={{ flexShrink: 0 }} />
                ) : (
                  <Flower2 size={12} color={C.goldDark} style={{ flexShrink: 0 }} />
                )}
                <Copy small style={s.questChipText}>
                  {effectiveActive
                    ? effectiveActive.phase === 'results'
                      ? t('ROUND COMPLETED', 'क्विज़ पूरी हुई')
                      : t('IN PROGRESS', 'प्रगति पर है')
                    : t("TODAY'S SACRED QUEST", 'आज का दैनिक अभ्यास')}
                </Copy>
              </View>
              <View style={s.streakHeaderPill}>
                <Flame size={13} color={C.saffron} style={{ flexShrink: 0 }} />
                <Copy small style={s.streakHeaderText}>
                  {appCopy('streakDays', { count: daily?.current ?? 0 })}
                </Copy>
              </View>
            </View>

            <Copy serif title style={s.heroTitle}>
              {effectiveActive
                ? effectiveActive.phase === 'results'
                  ? t('Review Your Results', 'अपने परिणाम देखें')
                  : t('Continue Your Quiz', 'अपनी क्विज़ जारी रखें')
                : t('Daily 5-Minute Shloka Quest', 'दैनिक 5-मिनट ज्ञान प्रश्नोत्तरी')}
            </Copy>

            <Copy small style={s.heroSub}>
              {effectiveActive
                ? effectiveActive.phase === 'results'
                  ? t('Check your score and shloka insights', 'अपने अंक और श्लोक ज्ञान देखें')
                  : t(`Question ${effectiveActive.index + 1} of ${effectiveActive.questions.length}`, `प्रश्न ${effectiveActive.index + 1}/${effectiveActive.questions.length}`)
                : appCopy('Complete a quiz round: +10 points once daily')}
            </Copy>
          </View>

          <View style={[s.mascotAnchor, compactHero && s.mascotAnchorCompact]}>
            <View style={[s.mascotDisc, compactHero && s.mascotDiscCompact]} />
            <AruMascot clip="gita_reading" size={compactHero ? 88 : 110} interactive={false} />
          </View>
        </View>

        <View style={s.heroButtonWrap}>
          {effectiveActive ? (
            <Button
              primary
              label={
                effectiveActive.phase === 'results'
                  ? t('View results →', 'परिणाम देखें →')
                  : t('Resume quiz now →', 'क्विज़ जारी रखें →')
              }
              onPress={() => {
                if (effectiveActive.phase !== 'results') track('quiz_round_action', { action: 'resumed', attempt_id: effectiveActive.id, quiz_mode: effectiveActive.mode, entry_point: 'manual' });
                router.push('/quiz/play');
              }}
            />
          ) : (
            <Button
              primary
              label={t("Start Today's Quest →", 'आज का अभ्यास शुरू करें →')}
              disabled={busy || !bank || !progress}
              onPress={() => {
                if (!bank) return;
                let session: ReturnType<typeof startSession> | undefined;
                void commit(p => {
                  session = startSession(bank, p, dailyQuizOptions);
                  return { ...p, active: session };
                }).then(saved => {
                  if (!saved || !session) return;
                  track('quiz_started', { attempt_id: session.id, entry_point: 'manual',
                    question_count: session.questions.length, quiz_mode: session.mode });
                  router.push('/quiz/play');
                });
              }}
            />
          )}
        </View>
      </View>

      {__DEV__ && <PathwayCard title={t('My Quiz Progress', 'मेरी क्विज़ प्रगति')}
        subtitle={t('Track your learning and personal bests', 'अपनी सीख और सबसे अच्छे स्कोर देखें')}
        icon={<History size={20} color="#2563EB" />} bgColor="#F5F9FF" borderColor="#C8D8FB"
        onPress={() => router.push('/quiz/dashboard')} />}

      {/* ── 2. Balanced Pathways Grid ────────────────────────────────────────── */}
      <View style={s.sectionTitleRow}>
        <View style={s.sectionDot} />
        <Copy title style={s.sectionHeading}>
          {t('DISCOVERY PATHWAYS', 'सीखने के मार्ग')}
        </Copy>
      </View>

      <View style={s.pathwaysWrap}>
        <PathwayCard
          title={t('Custom Quiz', 'अपनी क्विज़ चुनें')}
          subtitle={t('Choose a topic, difficulty and round length', 'विषय, स्तर और दौर की लंबाई चुनें')}
          icon={<Zap size={20} color={C.primary} />}
          bgColor="#FFF5E8"
          borderColor="#F1CEAB"
          onPress={() => router.push('/quiz/setup')}
        />
        <PathwayCard
          title={t('Learning Journey', 'ज्ञान यात्रा')}
          subtitle={t(`${completedLessons}/${totalLessons} lessons completed`, `${completedLessons}/${totalLessons} पाठ पूरे`)}
          icon={<Compass size={20} color="#2563EB" />}
          bgColor="#F5F9FF"
          borderColor="rgba(37, 99, 235, 0.25)"
          onPress={() => router.push('/quiz/journey')}
        />

        <PathwayCard
          title={t('Play with Family', 'परिवार के साथ')}
          subtitle={t('Play together on one phone', 'एक फोन पर मिलकर खेलें')}
          icon={<Users size={20} color="#7E22CE" />}
          bgColor="#FAF6FF"
          borderColor="rgba(126, 34, 206, 0.25)"
          onPress={() => router.push('/quiz/family')}
        />

        <PathwayCard
          title={t('Practice & Revisit', 'दोबारा अभ्यास')}
          subtitle={t('Revise questions you missed', 'गलत प्रश्नों का पुनः अभ्यास')}
          icon={<RotateCcw size={20} color={C.greenDark} />}
          bgColor="#F4FDF6"
          borderColor="rgba(21, 128, 61, 0.25)"
          onPress={() =>
            router.push({
              pathname: '/quiz/setup',
              params: { mode: 'revision' },
            })
          }
        />
      </View>

      {/* ── 5. Saved Wisdom ─────────────────────────────────────────────────── */}
      <View style={[s.sectionTitleRow, { marginTop: 10 }]}>
        <View style={s.sectionDot} />
        <Copy title style={s.sectionHeading}>
          {t('WISDOM TREASURY', 'ज्ञान संग्रह')}
        </Copy>
      </View>

      <View style={{ gap: 8 }}>
      <View style={s.treasuryRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/quiz/saved')}
          style={({ pressed }) => [
            s.treasuryCard,
            { backgroundColor: '#F8F9FD', borderColor: 'rgba(125, 134, 169, 0.35)' },
            pressed && { opacity: 0.88 },
          ]}
        >
          <View style={[s.treasuryIconCircle, { backgroundColor: '#EAEBF5' }]}>
            <Bookmark size={20} color="#4A5568" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Copy title style={s.treasuryTitle}>
              {t('Saved Explanations', 'सहेजी व्याख्याएं')}
            </Copy>
            <Copy small style={{ color: C.muted }}>
              {progress?.saved.length ?? 0} {t('saved', 'सहेजे')}
            </Copy>
          </View>
          <ChevronRight size={16} color="#4A5568" style={{ flexShrink: 0 }} />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={appCopy('Quiz History')}
        onPress={() => router.push('/quiz/history')}
        style={({ pressed }) => [s.treasuryCard, { minHeight: 48, backgroundColor: '#F5F9FF', borderColor: 'rgba(37, 99, 235, 0.25)' }, pressed && { opacity: 0.88 }]}
      >
        <View style={[s.treasuryIconCircle, { backgroundColor: '#EAF1FF' }]}>
          <History size={20} color="#2563EB" />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Copy title style={s.treasuryTitle}>{appCopy('Quiz History')}</Copy>
          <Copy small>{appCopy('{count} completed rounds', { count: formatNumber(progress?.history.length ?? 0) })}</Copy>
        </View>
        <ChevronRight size={16} color="#2563EB" style={{ flexShrink: 0 }} />
      </Pressable>
      </View>
    </QuizScreen>
  );
}

const s = StyleSheet.create({
  streakHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    flexShrink: 1,
    backgroundColor: 'rgba(255, 240, 225, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(229, 107, 39, 0.3)',
  },
  heroChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  streakHeaderText: {
    fontSize: 12,
    fontWeight: '800',
    color: C.primary,
    flexShrink: 1,
  },
  settingsBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(225, 205, 190, 0.7)',
  },
  heroCard: {
    backgroundColor: 'rgba(255, 250, 243, 0.98)',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderBottomColor: 'rgba(190, 140, 110, 0.35)',
    borderBottomWidth: 2.5,
    padding: 16,
    gap: 12,
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    marginBottom: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroLeft: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  questChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    flexShrink: 1,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 242, 215, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(244, 185, 66, 0.4)',
  },
  questChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: C.goldDark,
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  heroTitle: {
    fontSize: 19,
    lineHeight: 26,
    color: '#241407',
    fontWeight: '800',
  },
  heroSub: {
    fontSize: 13,
    lineHeight: 19,
    color: '#705139',
    fontWeight: '500',
  },
  heroButtonWrap: {
    width: '100%',
  },
  mascotAnchor: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    width: 98,
    height: 98,
    flexShrink: 0,
  },
  mascotAnchorCompact: {
    width: 80,
    height: 80,
  },
  mascotDisc: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(255, 238, 205, 0.65)',
    bottom: 2,
  },
  mascotDiscCompact: {
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  activeResumeCard: {
    gap: 12,
    borderColor: 'rgba(244, 185, 66, 0.6)',
    backgroundColor: 'rgba(255, 249, 235, 0.98)',
  },
  resumeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  resumeIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFE9C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginVertical: 2,
  },
  sectionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.saffron,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: C.muted,
  },
  pathwaysWrap: {
    gap: 8,
  },
  pathwayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1.5,
    borderBottomWidth: 2.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  pathwayIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(220, 200, 185, 0.6)',
    flexShrink: 0,
  },
  pathwayTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    color: '#2A1808',
  },
  pathwaySub: {
    fontSize: 13,
    lineHeight: 19,
    color: '#6E4D36',
    fontWeight: '500',
  },
  treasuryRow: {
    gap: 8,
  },
  treasuryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    borderBottomWidth: 2.5,
  },
  treasuryIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  treasuryTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
});
