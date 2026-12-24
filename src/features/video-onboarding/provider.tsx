import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from 'expo-router/react-navigation';
import { HelpCircle } from 'lucide-react-native';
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
import { AppState, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { track } from '@/analytics/events';
import { startupOverlaySnapshot, subscribeStartupOverlay } from '@/components/animated-splash-policy';
import { C } from '@/constants/ritual-theme';
import { subscribeUpdateGate, updateGateVisible } from '@/features/app-updates/visibility';
import { needsIntroduction } from '@/features/onboarding/model';
import { useOnboarding } from '@/features/onboarding/provider';
import { useLanguage } from '@/i18n/provider';
import { useAlarmPresentation } from '@/navigation/alarm-presentation';
import { videoGuideUiCopy } from './copy';
import {
  bootstrapVideoOnboarding,
  createVideoOnboardingWriter,
  emptyVideoOnboardingRecord,
  isVideoOnboardingSeen,
  markVideoOnboardingSeen,
  type VideoOnboardingId,
  type VideoOnboardingRecord,
} from './model';

type ActiveVideoState = {
  id: VideoOnboardingId;
  sessionKey: number;
  source: 'auto' | 'manual';
};

type VideoOnboardingContextValue = {
  ready: boolean;
  activeVideo: ActiveVideoState | null;
  hasSeen: (id: VideoOnboardingId) => boolean;
  openVideo: (id: VideoOnboardingId, options?: { force?: boolean }) => void;
  closeVideo: (id?: VideoOnboardingId) => void;
};

const VideoOnboardingContext = createContext<VideoOnboardingContextValue | null>(null);

export function VideoOnboardingProvider({ children }: PropsWithChildren) {
  const [record, setRecord] = useState<VideoOnboardingRecord | null>(null);
  const [ready, setReady] = useState(false);
  const [activeVideo, setActiveVideo] = useState<ActiveVideoState | null>(null);
  const sessionCounter = useRef(0);
  const writerRef = useRef<ReturnType<typeof createVideoOnboardingWriter> | null>(null);
  const alive = useRef(true);
  const recordRef = useRef<VideoOnboardingRecord | null>(null);

  useEffect(() => {
    recordRef.current = record;
  }, [record]);

  useEffect(() => {
    alive.current = true;
    void bootstrapVideoOnboarding(AsyncStorage).then((loaded) => {
      if (!alive.current) return;
      setRecord(loaded);
      writerRef.current = createVideoOnboardingWriter(AsyncStorage, loaded, (next) => {
        if (alive.current) setRecord(next);
      });
      setReady(true);
    });
    return () => {
      alive.current = false;
    };
  }, []);

  const hasSeen = useCallback(
    (id: VideoOnboardingId) => isVideoOnboardingSeen(record, id),
    [record],
  );

  const openVideo = useCallback(
    (id: VideoOnboardingId, options?: { force?: boolean }) => {
      const current = recordRef.current ?? emptyVideoOnboardingRecord();
      const source: 'auto' | 'manual' = options?.force ? 'manual' : 'auto';
      if (!options?.force && isVideoOnboardingSeen(current, id)) return;
      sessionCounter.current += 1;
      track('video_guide_opened', { guide_id: id, source });
      setActiveVideo({ id, sessionKey: sessionCounter.current, source });
    },
    [],
  );

  const closeVideo = useCallback((id?: VideoOnboardingId) => {
    setActiveVideo((prev) => {
      if (!prev) return null;
      if (id && prev.id !== id) return prev;
      const targetId = prev.id;
      const current = recordRef.current ?? emptyVideoOnboardingRecord();
      if (!isVideoOnboardingSeen(current, targetId)) {
        const next = markVideoOnboardingSeen(current, targetId);
        recordRef.current = next;
        setRecord(next);
        if (writerRef.current) {
          void writerRef.current((r) => markVideoOnboardingSeen(r, targetId)).catch(() => undefined);
        }
      }
      return null;
    });
  }, []);

  const value = useMemo<VideoOnboardingContextValue>(
    () => ({ ready, activeVideo, hasSeen, openVideo, closeVideo }),
    [ready, activeVideo, hasSeen, openVideo, closeVideo],
  );

  return (
    <VideoOnboardingContext.Provider value={value}>
      {children}
    </VideoOnboardingContext.Provider>
  );
}

export function useVideoOnboarding() {
  const ctx = useContext(VideoOnboardingContext);
  if (!ctx) throw new Error('useVideoOnboarding must be used inside VideoOnboardingProvider');
  return ctx;
}

export function useScreenVideoGuide(
  id: VideoOnboardingId,
  options?: { enabled?: boolean; delayMs?: number },
) {
  const enabled = options?.enabled ?? true;
  const delayMs = options?.delayMs ?? 450;

  const ctx = useVideoOnboarding();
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
    ctx.ready &&
    enabled &&
    focused &&
    foreground &&
    !introPending &&
    !alarm.active &&
    !alarm.loading &&
    !startupCovered &&
    !updateCovered;

  useEffect(() => {
    if (!canShow) return;
    if (ctx.hasSeen(id)) return;
    if (ctx.activeVideo) return;

    const timer = setTimeout(() => {
      ctx.openVideo(id);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [canShow, ctx, delayMs, id]);

  const replay = useCallback(() => {
    ctx.openVideo(id, { force: true });
  }, [ctx, id]);

  return {
    active: ctx.activeVideo?.id === id,
    seen: ctx.hasSeen(id),
    replay,
  };
}

export function VideoGuideButton({
  id,
  night = false,
  size = 38,
  style,
}: {
  id: VideoOnboardingId;
  night?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { openVideo } = useVideoOnboarding();
  const { language } = useLanguage();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={videoGuideUiCopy.watchGuide[language]}
      hitSlop={8}
      onPress={() => openVideo(id, { force: true })}
      style={({ pressed }) => [
        s.btn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: night ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 250, 244, 0.96)',
          borderColor: night ? 'rgba(255, 255, 255, 0.25)' : 'rgba(225, 195, 175, 0.7)',
        },
        pressed && s.pressed,
        style,
      ]}
    >
      <HelpCircle
        size={Math.round(size * 0.5)}
        color={night ? '#F9C988' : C.primary}
        strokeWidth={2.2}
      />
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.4,
    borderBottomWidth: 2.2,
    borderBottomColor: 'rgba(185, 105, 45, 0.26)',
    shadowColor: '#8C4010',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.94 }],
  },
});
