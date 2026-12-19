import { analyticsAttemptId, track } from '@/analytics/events';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { ChevronLeft, Wind } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Screen, TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';

const DURATION_MS = 60_000;
const ROUND_SECONDS = 10;
const INHALE_SECONDS = 4;
const COPY = {
  en: { title: 'One-Minute Pause', ready: 'Let your shoulders soften', complete: 'Take this calm with you', start: 'Start breathing', pause: 'Pause', resume: 'Resume', again: 'Breathe again' },
  hi: { title: 'एक मिनट का विराम', ready: 'अपने कंधों को ढीला छोड़ें', complete: 'इस शांति को अपने साथ रखें', start: 'श्वास अभ्यास शुरू करें', pause: 'रोकें', resume: 'जारी रखें', again: 'फिर से करें' },
  hinglish: { title: 'Ek minute ka viraam', ready: 'Apne kandhe dheele chhodein', complete: 'Is shanti ko saath le jaayein', start: 'Saans lena shuru karein', pause: 'Rokein', resume: 'Jaari rakhein', again: 'Phir se karein' },
};

export default function OneMinutePause() {
  const router = useRouter();
  const { start } = useLocalSearchParams<{ start?: string }>();
  const focused = useIsFocused();
  const { language, t } = useLanguage();
  const copy = COPY[language];
  const { width, height, fontScale } = useWindowDimensions();
  const isCompact = width < 360 || fontScale >= 1.25;
  const reduceMotion = useReducedMotion();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const accumulated = useRef(0);
  const analyticsSession = useRef<{ id: string; widget: boolean; complete: boolean } | undefined>(undefined);
  const startTime = useRef<number | null>(null);
  const scale = useSharedValue(1);
  const minutes = elapsed === 0 ? '1:00' : `0:${String(60 - elapsed).padStart(2, '0')}`;
  const complete = elapsed === 60;
  const inhale = elapsed % ROUND_SECONDS < INHALE_SECONDS;
  const label = complete ? copy.complete : elapsed === 0 && !running ? copy.ready : t(inhale ? 'Inhale' : 'Exhale');
  const orbSize = Math.max(110, Math.min(width >= 680 ? 200 : 180, width * 0.48, height * 0.25));

  const pause = useCallback(() => {
    if (startTime.current === null) return;
    accumulated.current = Math.min(DURATION_MS, accumulated.current + performance.now() - startTime.current);
    startTime.current = null;
    setElapsed(Math.floor(accumulated.current / 1_000));
    setRunning(false);
  }, []);

  const begin = useCallback((restart = false) => {
    const previous = analyticsSession.current;
    if (!previous || previous.complete || restart) {
      const id = analyticsAttemptId();
      analyticsSession.current = { id, widget: restart, complete: false };
      if (restart) track('feature_opened', { feature: 'one_minute_pause', entry_point: 'widget' });
      track('one_minute_pause_started', { attempt_id: id, entry_point: restart ? 'widget' : 'manual' });
    } else {
      track('one_minute_pause_resumed', { attempt_id: previous.id, entry_point: previous.widget ? 'widget' : 'manual', duration_seconds: Math.floor(accumulated.current / 1000) });
    }
    if (restart || accumulated.current >= DURATION_MS) {
      accumulated.current = 0;
      setElapsed(0);
    }
    startTime.current = performance.now();
    setRunning(true);
  }, []);

  useEffect(() => {
    if (start !== '1' || !focused || !foreground) return;
    const frame = requestAnimationFrame(() => {
      begin(true);
      router.setParams({ start: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [start, focused, foreground, begin, router]);

  useEffect(() => {
    if (!running) return;
    const update = () => {
      if (startTime.current === null) return;
      const ms = accumulated.current + performance.now() - startTime.current;
      if (ms >= DURATION_MS) {
        const session = analyticsSession.current;
        if (session && !session.complete) {
          session.complete = true;
          track('one_minute_pause_completed', { attempt_id: session.id, entry_point: session.widget ? 'widget' : 'manual', duration_seconds: 60 });
        }
        pause();
      }
      else setElapsed(Math.floor(ms / 1_000));
    };
    const timer = setInterval(update, 160);
    return () => clearInterval(timer);
  }, [running, pause]);

  useFocusEffect(useCallback(() => pause, [pause]));
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      setForeground(state === 'active');
      if (state !== 'active') pause();
    });
    return () => listener.remove();
  }, [pause]);

  const phaseEndsAt = Math.floor(elapsed / ROUND_SECONDS) * ROUND_SECONDS + (inhale ? INHALE_SECONDS : ROUND_SECONDS);
  useEffect(() => {
    if (!running || reduceMotion) { cancelAnimation(scale); return; }
    const ms = accumulated.current + (startTime.current === null ? 0 : performance.now() - startTime.current);
    scale.value = withTiming(inhale ? 1.12 : 0.9, { duration: Math.max(100, phaseEndsAt * 1_000 - ms), easing: Easing.inOut(Easing.ease) });
    return () => cancelAnimation(scale);
  }, [running, reduceMotion, inhale, phaseEndsAt, scale]);

  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Screen contentStyle={isCompact ? styles.screenContentCompact : undefined}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Back')} style={styles.back}
          onPress={() => {
            pause();
            const session = analyticsSession.current;
            if (session && !session.complete) {
              track('one_minute_pause_exited', { attempt_id: session.id, duration_seconds: Math.floor(accumulated.current / 1000) });
              analyticsSession.current = undefined;
            }
            if (router.canGoBack()) router.back(); else router.replace('/');
          }}>
          <ChevronLeft size={23} color={C.ink} />
        </Pressable>
        <TextR style={[styles.title, isCompact && styles.titleCompact]}>{copy.title}</TextR>
      </View>
      <View style={[styles.card, isCompact && styles.cardCompact]}>
        <View style={[styles.stage, { minHeight: orbSize * 1.23 }]}>
          <Animated.View style={[styles.orb, { width: orbSize, height: orbSize, borderRadius: orbSize / 2 }, !reduceMotion && pulse]}>
            <Wind color="#A54B23" size={orbSize * 0.28} strokeWidth={1.6} />
          </Animated.View>
        </View>
        <TextR accessibilityLiveRegion="polite" style={[styles.label, isCompact && styles.labelCompact]}>{label}</TextR>
        <TextR style={styles.timer}>{minutes}</TextR>
        <Pressable accessibilityRole="button" style={({ pressed }) => [styles.button, isCompact && styles.buttonCompact, pressed && styles.pressed]}
          onPress={() => {
            if (!running) { begin(); return; }
            pause();
            const session = analyticsSession.current;
            if (session) track('one_minute_pause_paused', { attempt_id: session.id, duration_seconds: Math.floor(accumulated.current / 1000) });
          }}>
          <TextR style={styles.buttonText}>{complete ? copy.again : running ? copy.pause : elapsed === 0 ? copy.start : copy.resume}</TextR>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContentCompact: { paddingHorizontal: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  back: { width: 48, height: 48, flexShrink: 0, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFEDD9' },
  title: { flex: 1, minWidth: 0, fontSize: 23, lineHeight: 31, fontWeight: '800', color: C.ink },
  titleCompact: { fontSize: 20, lineHeight: 28 },
  card: { width: '100%', alignItems: 'center', borderRadius: 28, padding: 22, gap: 10, borderWidth: 1, borderColor: '#F2CCA9', backgroundColor: '#FFF7ED' },
  cardCompact: { padding: 16, borderRadius: 24 },
  stage: { alignItems: 'center', justifyContent: 'center' },
  orb: { alignItems: 'center', justifyContent: 'center', borderColor: '#E9A678', borderWidth: 2, backgroundColor: '#FCE1C5' },
  label: { textAlign: 'center', paddingHorizontal: 8, fontSize: 19, lineHeight: 27, fontWeight: '700', color: C.ink },
  labelCompact: { fontSize: 17, lineHeight: 25 },
  timer: { fontSize: 30, lineHeight: 38, textAlign: 'center', fontVariant: ['tabular-nums'], color: '#773817' },
  button: { minHeight: 50, maxWidth: '100%', minWidth: 200, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: '#A54B23' },
  buttonCompact: { width: '100%', minWidth: 0 },
  buttonText: { textAlign: 'center', flexShrink: 1, fontSize: 15, lineHeight: 22, fontWeight: '700', color: '#FFF9F2' },
  pressed: { opacity: 0.85 },
});
