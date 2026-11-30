import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { activeSession, selectedMantra, todayTarget } from '@/features/jaap/model';
import { useJaap } from '@/features/jaap/provider';
import { dayKey, shiftDay } from '@/features/progress/model';
import { useProgress } from '@/features/progress/provider';
import { growthStage } from '@/features/progress/tree/model';
import { useLanguage } from '@/i18n/provider';

const bridge = Platform.OS === 'android' ? requireOptionalNativeModule<{
  setPracticeWidgetSnapshot?: (kind: string, json: string) => Promise<void>;
}>('MorningAlarm') : null;

function usePublish(kind: 'jaap' | 'growth', payload: object | null) {
  const json = payload && JSON.stringify(payload);
  const pending = useRef<string | null>(null);
  const published = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next = pending.current;
    if (!next || next === published.current || !bridge?.setPracticeWidgetSnapshot) return;
    published.current = next;
    void bridge.setPracticeWidgetSnapshot(kind, next).catch(() => {
      if (published.current === next) published.current = null;
    });
  }, [kind]);

  useEffect(() => {
    if (!bridge?.setPracticeWidgetSnapshot || !json) return;
    pending.current = json;
    // Coalesce rapid chant taps without postponing the update until counting stops.
    if (!timer.current && json !== published.current) timer.current = setTimeout(flush, 400);
  }, [json, flush]);
  useEffect(() => {
    if (!bridge?.setPracticeWidgetSnapshot) return;
    const listener = AppState.addEventListener('change', flush);
    return () => { listener.remove(); flush(); };
  }, [flush]);
}

function JaapSnapshot() {
  const { state, ready, timezone } = useJaap();
  const { today } = useProgress(); // The existing day rollover refreshes this observer.
  const { language } = useLanguage();
  const date = dayKey(new Date(), timezone);
  const session = activeSession(state);
  const mantra = session?.mantra ?? selectedMantra(state);
  usePublish('jaap', ready && today ? {
    date, timezone, language, ...todayTarget(state, date),
    mantra: mantra.text || mantra.name,
    material: state.preferences.material,
    setup: state.preferences.setupComplete,
    resume: !!session,
  } : null);
  return null;
}

function GrowthSnapshot() {
  const { progress, today, clockWarning } = useProgress();
  const { language } = useLanguage();
  const day = progress?.days[today];
  usePublish('growth', progress && today && !clockWarning ? {
    date: today, timezone: progress.timezone, language,
    level: growthStage(progress.tree.level),
    cycle: progress.tree.cycle,
    streak: progress.current,
    goals: Number(!!day?.ritual) + Number(!!day?.quiz),
    week: Array.from({ length: 7 }, (_, index) => !!progress.days[shiftDay(today, index - 6)]?.rewarded),
  } : null);
  return null;
}

export function PracticeWidgetSnapshots() {
  if (!bridge?.setPracticeWidgetSnapshot) return null;
  return <><JaapSnapshot /><GrowthSnapshot /></>;
}
