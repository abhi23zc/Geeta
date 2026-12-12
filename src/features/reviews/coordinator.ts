import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { track } from '@/analytics/events';
import { startupOverlaySnapshot } from '@/components/animated-splash-policy';
import { updateGateVisible } from '@/features/app-updates/visibility';
import { getAlarmPresentationState } from '@/services/alarm';

export type ReviewTrigger = 'alarm_routine' | 'music' | 'jaap' | 'quiz';
type Opportunity = {
  trigger: ReviewTrigger;
  destination: string;
  from?: string;
  stillRelevant?: () => boolean;
  expiresAt: number;
};
type ReviewHistory = {
  firstLaunchAt: number;
  activeDays: string[];
  lastRequestAt?: number;
};

const STORAGE_KEY = 'geeta:store-review:v1';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const SETTLE_MS = 1000;
const OPPORTUNITY_MS = 6000;
const listeners = new Set<(opportunity: Opportunity) => void>();
const modalBlocks = new Set<symbol>();
let storageQueue = Promise.resolve();

export function offerStoreReview(
  opportunity: Omit<Opportunity, 'expiresAt'>,
) {
  if (Platform.OS !== 'android' || AppState.currentState !== 'active') return;
  const candidate = { ...opportunity, expiresAt: Date.now() + OPPORTUNITY_MS };
  listeners.forEach(listener => listener(candidate));
}

export function useBlockStoreReview(visible: boolean) {
  useLayoutEffect(() => {
    if (!visible) return;
    const token = Symbol();
    modalBlocks.add(token);
    return () => { modalBlocks.delete(token); };
  }, [visible]);
}

function withHistory(work: (history: ReviewHistory) => Promise<void>) {
  storageQueue = storageQueue.then(async () => {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const history: ReviewHistory = raw
      ? JSON.parse(raw)
      : { firstLaunchAt: Date.now(), activeDays: [] };
    if (!raw) await saveHistory(history);
    await work(history);
  }).catch(() => {
    // A review must never interrupt the activity or bypass a failed storage write.
  });
}

function saveHistory(history: ReviewHistory) {
  return AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(history));
}

async function recordActiveDay(history: ReviewHistory, now: number) {
  if (history.activeDays.length >= 3) return history;
  const day = localDay(now);
  if (history.activeDays.includes(day)) return history;
  const updated = { ...history, activeDays: [...history.activeDays, day] };
  await saveHistory(updated);
  return updated;
}

function localDay(now: number) {
  const date = new Date(now);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

export function reviewRoute(path: string) {
  if (path === '/index') return '/';
  if (path === '/jaap/index') return '/jaap';
  return path;
}

export function useStoreReviewCoordinator(path: string, onboardingComplete: boolean, tourVisible: boolean) {
  const route = reviewRoute(path);
  const [candidate, setCandidate] = useState<Opportunity | null>(null);
  const current = useRef<Opportunity | null>(null);
  const arrived = useRef(false);
  const environment = useRef({ route, onboardingComplete, tourVisible });
  useLayoutEffect(() => {
    environment.current = { route, onboardingComplete, tourVisible };
  }, [route, onboardingComplete, tourVisible]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const receive = (next: Opportunity) => {
      current.current = next;
      arrived.current = false;
      setCandidate(next);
    };
    let lastObservedDay: string | undefined;
    const refresh = () => {
      if (AppState.currentState !== 'active') {
        current.current = null;
        setCandidate(null);
        return;
      }
      lastObservedDay = localDay(Date.now());
      withHistory(async history => {
        if (environment.current.onboardingComplete && AppState.currentState === 'active') {
          await recordActiveDay(history, Date.now());
        }
      });
    };
    listeners.add(receive);
    refresh();
    const subscription = AppState.addEventListener('change', refresh);
    // Count a new local day even if the app stays open across midnight.
    const interval = setInterval(() => {
      if (AppState.currentState === 'active' && lastObservedDay !== localDay(Date.now())) refresh();
    }, 60_000);
    return () => {
      listeners.delete(receive);
      current.current = null;
      subscription.remove();
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'android' && onboardingComplete && AppState.currentState === 'active') {
      withHistory(async history => { await recordActiveDay(history, Date.now()); });
    }
  }, [onboardingComplete]);

  useEffect(() => {
    if (!candidate) return;
    const discard = () => {
      if (current.current !== candidate) return;
      current.current = null;
      setCandidate(null);
    };

    if (route !== candidate.destination && (arrived.current || route !== candidate.from)) {
      discard();
      return;
    }
    const expiry = setTimeout(discard, Math.max(0, candidate.expiresAt - Date.now()));
    if (route !== candidate.destination) return () => clearTimeout(expiry);
    arrived.current = true;

    const canRequest = () => {
      const latest = environment.current;
      const alarm = getAlarmPresentationState();
      return current.current === candidate &&
        Date.now() < candidate.expiresAt &&
        latest.route === candidate.destination &&
        latest.onboardingComplete &&
        !latest.tourVisible &&
        !alarm.active && !alarm.loading &&
        !startupOverlaySnapshot() && !updateGateVisible() &&
        modalBlocks.size === 0 &&
        AppState.currentState === 'active' &&
        (candidate.stillRelevant?.() ?? true);
    };

    const timer = setTimeout(() => {
      withHistory(async history => {
        try {
          if (!canRequest()) return;
          const now = Date.now();
          const updated = await recordActiveDay(history, now);
          if (now - updated.firstLaunchAt < WEEK_MS || updated.activeDays.length < 3 ||
              (updated.lastRequestAt !== undefined && now - updated.lastRequestAt < WEEK_MS)) return;
          // Existing binaries may still run an OTA bundle without this native module.
          const StoreReview = await import('expo-store-review');
          if (!await StoreReview.isAvailableAsync() || !canRequest()) return;
          await saveHistory({ ...updated, lastRequestAt: Date.now() });
          if (!canRequest()) {
            await saveHistory(updated);
            return;
          }
          track('store_review_requested', { trigger: candidate.trigger });
          await StoreReview.requestReview();
        } finally {
          discard();
        }
      });
    }, SETTLE_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(expiry);
    };
  }, [candidate, route]);
}
