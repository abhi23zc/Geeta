import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from 'expo-router/react-navigation';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { HelpCircle } from 'lucide-react-native';
import { startupOverlaySnapshot, subscribeStartupOverlay } from '@/components/animated-splash-policy';
import { C } from '@/constants/ritual-theme';
import { subscribeUpdateGate, updateGateVisible } from '@/features/app-updates/visibility';
import { needsIntroduction } from '@/features/onboarding/model';
import { useOnboarding } from '@/features/onboarding/provider';
import { useLanguage } from '@/i18n/provider';
import { useAlarmPresentation } from '@/navigation/alarm-presentation';
import { tourUiCopy } from './copy';
import {
  bootstrapScreenTours,
  createScreenTourWriter,
  emptyScreenTourRecord,
  isScreenTourCompleted,
  markScreenTourCompleted,
  type ScreenTourId,
  type ScreenTourRecord,
  type TourRect,
} from './model';
import { useTourScroll } from './scroll-context';
import { SCREEN_TOURS, type TourStep } from './tours';

export type TargetEntry = {
  measure: () => Promise<TourRect | null>;
  scrollBy?: (deltaY: number) => Promise<void>;
};

export type ActiveTourState = {
  screenId: ScreenTourId;
  steps: TourStep[];
  index: number;
  night: boolean;
  scope: 'root' | 'player';
};

type ScreenTourContextValue = {
  ready: boolean;
  record: ScreenTourRecord;
  activeTour: ActiveTourState | null;
  isTourActive: (screenId?: ScreenTourId) => boolean;
  hasCompleted: (screenId: ScreenTourId) => boolean;
  startTour: (screenId: ScreenTourId, options?: { force?: boolean; night?: boolean }) => boolean;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  dismissActiveForScreen: (screenId: ScreenTourId) => void;
  resetAllTours: () => Promise<void>;
  registerTarget: (id: string, entry: TargetEntry) => () => void;
  getTarget: (id: string) => TargetEntry | undefined;
};

const ScreenTourContext = createContext<ScreenTourContextValue | null>(null);

export function ScreenTourProvider({ children }: PropsWithChildren) {
  const [record, setRecord] = useState<ScreenTourRecord>(() => emptyScreenTourRecord());
  const [ready, setReady] = useState(false);
  const [activeTour, setActiveTour] = useState<ActiveTourState | null>(null);
  const alive = useRef(true);
  const writer = useRef<ReturnType<typeof createScreenTourWriter> | null>(null);
  const targets = useRef<Map<string, TargetEntry>>(new Map());
  const activeTourRef = useRef<ActiveTourState | null>(null);
  const recordRef = useRef<ScreenTourRecord>(record);

  useEffect(() => {
    activeTourRef.current = activeTour;
  }, [activeTour]);

  useEffect(() => {
    recordRef.current = record;
  }, [record]);

  useEffect(() => {
    alive.current = true;
    void bootstrapScreenTours(AsyncStorage).then((loaded) => {
      if (!alive.current) return;
      setRecord(loaded);
      recordRef.current = loaded;
      writer.current = createScreenTourWriter(AsyncStorage, loaded, (next) => {
        if (alive.current) {
          setRecord(next);
          recordRef.current = next;
        }
      });
      setReady(true);
    });
    return () => {
      alive.current = false;
    };
  }, []);

  const registerTarget = useCallback((id: string, entry: TargetEntry) => {
    targets.current.set(id, entry);
    return () => {
      if (targets.current.get(id) === entry) {
        targets.current.delete(id);
      }
    };
  }, []);

  const getTarget = useCallback((id: string) => targets.current.get(id), []);

  const hasCompleted = useCallback(
    (screenId: ScreenTourId) => isScreenTourCompleted(record, screenId),
    [record],
  );

  const persistCompletion = useCallback((screenId: ScreenTourId) => {
    const nextLocal = markScreenTourCompleted(recordRef.current, screenId);
    setRecord(nextLocal);
    recordRef.current = nextLocal;
    if (writer.current) {
      void writer.current((current) => markScreenTourCompleted(current, screenId)).catch(() => undefined);
    }
  }, []);

  const startTour = useCallback(
    (screenId: ScreenTourId, options?: { force?: boolean; night?: boolean }) => {
      if (!ready) return false;
      if (!options?.force && isScreenTourCompleted(recordRef.current, screenId)) return false;
      if (activeTourRef.current && !options?.force) return false;

      const def = SCREEN_TOURS[screenId];
      if (!def) return false;

      const availableSteps = def.steps.filter((step) => targets.current.has(step.targetId));
      const stepsToRun = availableSteps.length > 0 ? availableSteps : [...def.steps];
      if (stepsToRun.length === 0) return false;

      setActiveTour({
        screenId,
        steps: stepsToRun,
        index: 0,
        night: options?.night ?? !!def.night,
        scope: def.scope ?? 'root',
      });
      return true;
    },
    [ready],
  );

  const nextStep = useCallback(() => {
    setActiveTour((current) => {
      if (!current) return null;
      if (current.index + 1 >= current.steps.length) {
        persistCompletion(current.screenId);
        return null;
      }
      return { ...current, index: current.index + 1 };
    });
  }, [persistCompletion]);

  const prevStep = useCallback(() => {
    setActiveTour((current) => {
      if (!current || current.index <= 0) return current;
      return { ...current, index: current.index - 1 };
    });
  }, []);

  const skipTour = useCallback(() => {
    setActiveTour((current) => {
      if (!current) return null;
      persistCompletion(current.screenId);
      return null;
    });
  }, [persistCompletion]);

  const dismissActiveForScreen = useCallback((screenId: ScreenTourId) => {
    setActiveTour((current) => (current?.screenId === screenId ? null : current));
  }, []);

  const resetAllTours = useCallback(async () => {
    setActiveTour(null);
    const empty = emptyScreenTourRecord();
    setRecord(empty);
    recordRef.current = empty;
    if (writer.current) {
      await writer.current(() => empty).catch(() => undefined);
    } else {
      await AsyncStorage.removeItem('geeta:screen-tours-v1').catch(() => undefined);
    }
  }, []);

  const isTourActive = useCallback(
    (screenId?: ScreenTourId) => {
      if (!activeTour) return false;
      return screenId ? activeTour.screenId === screenId : true;
    },
    [activeTour],
  );

  const value = useMemo<ScreenTourContextValue>(
    () => ({
      ready,
      record,
      activeTour,
      isTourActive,
      hasCompleted,
      startTour,
      nextStep,
      prevStep,
      skipTour,
      dismissActiveForScreen,
      resetAllTours,
      registerTarget,
      getTarget,
    }),
    [
      ready,
      record,
      activeTour,
      isTourActive,
      hasCompleted,
      startTour,
      nextStep,
      prevStep,
      skipTour,
      dismissActiveForScreen,
      resetAllTours,
      registerTarget,
      getTarget,
    ],
  );

  return <ScreenTourContext.Provider value={value}>{children}</ScreenTourContext.Provider>;
}

export function useScreenTourContext() {
  const ctx = useContext(ScreenTourContext);
  if (!ctx) throw new Error('ScreenTourProvider missing');
  return ctx;
}

/**
 * Automatically starts a screen's first-time tour once the screen is focused,
 * layout has settled, and no higher-priority system gate (intro/splash/update/alarm) is active.
 */
export function useScreenTour(
  screenId: ScreenTourId,
  options?: {
    enabled?: boolean;
    delayMs?: number;
    night?: boolean;
  },
) {
  const enabled = options?.enabled ?? true;
  const delayMs = options?.delayMs ?? 450;
  const night = options?.night;

  const tour = useScreenTourContext();
  const focused = useIsFocused();
  const { record: onboardingRecord } = useOnboarding();
  const alarm = useAlarmPresentation();

  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [startupCovered, setStartupCovered] = useState(startupOverlaySnapshot);
  const [updateCovered, setUpdateCovered] = useState(updateGateVisible);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      setForeground(next === 'active');
    });
    const unsubStartup = subscribeStartupOverlay(() => setStartupCovered(startupOverlaySnapshot()));
    const unsubUpdate = subscribeUpdateGate(() => setUpdateCovered(updateGateVisible()));
    return () => {
      sub.remove();
      unsubStartup();
      unsubUpdate();
    };
  }, []);

  const introPending = !onboardingRecord || needsIntroduction(onboardingRecord);
  const canShow =
    tour.ready &&
    enabled &&
    focused &&
    foreground &&
    !introPending &&
    !alarm.active &&
    !alarm.loading &&
    !startupCovered &&
    !updateCovered;

  useEffect(() => {
    if (!focused || alarm.active || !foreground) {
      tour.dismissActiveForScreen(screenId);
    }
  }, [focused, alarm.active, foreground, screenId, tour]);

  useEffect(() => {
    if (!canShow) return;
    if (tour.hasCompleted(screenId)) return;
    if (tour.activeTour) return;

    const timer = setTimeout(() => {
      tour.startTour(screenId, { night });
    }, delayMs);

    return () => clearTimeout(timer);
  }, [canShow, delayMs, night, screenId, tour]);

  const replay = useCallback(() => {
    tour.startTour(screenId, { force: true, night });
  }, [night, screenId, tour]);

  return {
    active: tour.isTourActive(screenId),
    completed: tour.hasCompleted(screenId),
    replay,
  };
}

/**
 * Wraps any UI block to make it spotlight-able by a screen tour step.
 * Automatically integrates with parent ScrollView / FlatList auto-scrolling.
 */
export function TourTarget({
  id,
  children,
  style,
  pointerEvents,
}: {
  id: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
}) {
  const ref = useRef<View>(null);
  const { registerTarget } = useScreenTourContext();
  const scrollCtx = useTourScroll();

  useEffect(() => {
    const measure = () =>
      new Promise<TourRect | null>((resolve) => {
        const node = ref.current;
        if (!node) {
          resolve(null);
          return;
        }
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve(null);
          }
        }, 150);
        try {
          node.measureInWindow((x, y, width, height) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (Number.isFinite(x) && Number.isFinite(y) && width > 0 && height > 0) {
              resolve({ x, y, width, height });
            } else {
              resolve(null);
            }
          });
        } catch {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(null);
          }
        }
      });

    return registerTarget(id, {
      measure,
      scrollBy: scrollCtx?.scrollBy,
    });
  }, [id, registerTarget, scrollCtx]);

  return (
    <View ref={ref} collapsable={false} pointerEvents={pointerEvents} style={style}>
      {children}
    </View>
  );
}

/** Compact "?" guide button placed in screen headers so users can replay any screen's tour anytime. */
export function TourHelpButton({
  screenId,
  night = false,
  size = 34,
  style,
}: {
  screenId: ScreenTourId;
  night?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { startTour } = useScreenTourContext();
  const { language } = useLanguage();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tourUiCopy.guideLabel[language]}
      hitSlop={8}
      onPress={() => startTour(screenId, { force: true, night })}
      style={({ pressed }) => [
        s.helpBtn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: night ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 244, 232, 0.94)',
          borderColor: night ? 'rgba(255, 255, 255, 0.22)' : 'rgba(229, 107, 39, 0.28)',
        },
        pressed && { opacity: 0.78, transform: [{ scale: 0.94 }] },
        style,
      ]}
    >
      <HelpCircle
        size={Math.round(size * 0.52)}
        color={night ? '#FFD29E' : C.primary}
        strokeWidth={2.3}
      />
    </Pressable>
  );
}

const s = StyleSheet.create({
  helpBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
    borderBottomWidth: 2,
    shadowColor: '#8C4010',
    shadowOpacity: 0.08,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
});
