import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Network from 'expo-network';
import { emptyProgress, reconcileBank } from './engine';
import { track } from '@/analytics/events';
import type { QuizBank, QuizProgress } from './types';
import { useLanguage } from '@/i18n/provider';
import { useProgress } from '@/features/progress/provider';
import { progressTransaction } from '@/features/progress/transactions';
import { withQuizReward } from '@/features/progress/quiz-receipts';
import { notificationScheduleChanged } from '@/services/engagement-notifications';
import { publishActivityWidget } from '@/features/home-widgets/activity';
import { canStartQuizSync, QUIZ_SYNC_BATCH_SIZE } from './sync-schedule';
import { localQuiz, refreshQuiz } from './delivery';
import { claimQuizGuest, materializeQuiz, newQuizId, newQuizLocal, quizImportAvailable, quizOperations, readQuizLocal, recoverQuizGuestClaim, saveQuizLocal, syncQuiz, type QuizLocal } from './account';

type SyncStatus = 'syncing' | 'synced' | 'pending' | 'offline' | 'error';
type ContextValue = {
  bank: QuizBank | null;
  progress: QuizProgress | null;
  busy: boolean;
  error: string | null;
  syncStatus: SyncStatus | null;
  importAvailable: boolean;
  importGuest: () => Promise<void>;
  retry: () => void;
  refreshContent: () => void;
  commit: (update: (p: QuizProgress) => QuizProgress) => Promise<boolean>;
  reset: () => Promise<void>;
};
const Context = createContext<ContextValue | null>(null);

export function QuizProvider({ children }: React.PropsWithChildren) {
  const { language } = useLanguage();
  const { account, accountReady, refresh: refreshRewards } = useProgress();
  const uid = account.user?.uid;
  const owner = uid ?? '';
  const ownerRef = useRef(owner);
  useLayoutEffect(() => { ownerRef.current = owner; }, [owner]);
  const [bank, setBank] = useState<QuizBank | null>(null);
  const bankRef = useRef(bank);
  const [view, setView] = useState<{ owner: string; local: QuizLocal } | null>(null);
  const current = useRef<typeof view>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [canImport, setCanImport] = useState<string | null>(null);
  const locked = useRef(false);
  const reportedSyncError = useRef(false);
  const networkFlight = useRef<{ owner: string; again: boolean } | null>(null);
  const wasOnline = useRef<boolean | undefined>(undefined);

  const display = useCallback((target: string, local: QuizLocal) => {
    if (target !== ownerRef.current) return;
    const next = { owner: target, local };
    current.current = next;
    setView(next);
  }, []);

  const sync = useCallback(async function runSync(manual = false) {
    const user = account.user;
    if (!user || ownerRef.current !== user.uid || current.current?.owner !== user.uid) return;
    const local = current.current.local;
    const reason = local.resetId && local.resetId !== local.lastAttemptedResetId ? 'reset' : manual ? 'retry' : 'automatic';
    if (!canStartQuizSync(local.lastSyncAttemptAt, Date.now(), reason)) return;
    if (networkFlight.current?.owner === user.uid) return;
    const flight = { owner: user.uid, again: false };
    networkFlight.current = flight;
    const hasChanges = !!(current.current.local.operations.length || current.current.local.resetId);
    setSyncStatus(previous => !hasChanges && previous === 'synced' ? previous : 'syncing');
    try {
      const network = await Network.getNetworkStateAsync();
      if (network.isConnected === false || network.isInternetReachable === false) {
        wasOnline.current = false;
        if (ownerRef.current === user.uid) setSyncStatus('offline');
        return;
      }
      const sent = await progressTransaction(async () => {
        const loaded = current.current;
        if (ownerRef.current !== user.uid || loaded?.owner !== user.uid) return;
        const attempt = Date.now();
        const mode = loaded.local.resetId && loaded.local.resetId !== loaded.local.lastAttemptedResetId
          ? 'reset' : manual ? 'retry' : 'automatic';
        if (!canStartQuizSync(loaded.local.lastSyncAttemptAt, attempt, mode)) return;
        const sending = { ...loaded.local, lastSyncAttemptAt: attempt, lastAttemptedResetId: loaded.local.resetId };
        await saveQuizLocal(user.uid, sending);
        display(user.uid, sending);
        return sending;
      });
      if (!sent || ownerRef.current !== user.uid) return;
      const response = await syncQuiz(user, sent);
      await progressTransaction(async () => {
        const latest = current.current;
        if (ownerRef.current !== user.uid || latest?.owner !== user.uid) return;
        if (latest.local.device !== sent.device || latest.local.resetId !== sent.resetId) {
          flight.again = true;
          return;
        }
        const reset = !!sent.resetId || (sent.epoch !== null && response.epoch !== sent.epoch);
        const sentCount = Math.min(sent.operations.length, QUIZ_SYNC_BATCH_SIZE);
        if (!reset && (response.ack < sent.ack || response.ack > sent.ack + sentCount ||
          (sentCount > 0 && response.ack === sent.ack))) {
          throw new Error('Quiz sync did not acknowledge the submitted changes.');
        }
        const count = Math.max(0, response.ack - latest.local.ack);
        const next: QuizLocal = { ...latest.local, epoch: response.epoch, ack: response.ack, base: response.data,
          operations: reset ? [] : latest.local.operations.slice(count), resetId: undefined,
          progress: reset ? { ...emptyProgress(), settings: latest.local.progress.settings,
            pendingRewards: latest.local.progress.pendingRewards } : latest.local.progress };
        if (bankRef.current) next.progress = materializeQuiz(next, bankRef.current);
        await saveQuizLocal(user.uid, next);
        display(user.uid, next);
        reportedSyncError.current = false;
        setSyncStatus(next.operations.length ? 'pending' : 'synced');
      });
    } catch {
      if (ownerRef.current === user.uid) {
        if (!reportedSyncError.current) track('quiz_account_sync_failed', {});
        reportedSyncError.current = true;
        setSyncStatus('error');
      }
      flight.again = false;
    } finally {
      if (networkFlight.current === flight) {
        networkFlight.current = null;
        if (flight.again) void runSync();
      }
    }
  }, [account.user, display]);

  const refreshContent = useCallback(() => {
    void refreshQuiz().then(next => progressTransaction(async () => {
      if (bankRef.current === next) return;
      const loaded = current.current;
      if (loaded?.owner === ownerRef.current) {
        const local = loaded.local;
        const progress = loaded.owner ? materializeQuiz(local, next) : reconcileBank(local.progress, next);
        const updated = { ...local, progress };
        await saveQuizLocal(loaded.owner || undefined, updated);
        display(loaded.owner, updated);
      }
      bankRef.current = next;
      setBank(next);
    })).catch(() => {});
  }, [display]);

  const load = useCallback(async () => {
    if (!accountReady) return;
    setBusy(true);
    try {
      const bundled = await localQuiz();
      await progressTransaction(async () => {
        if (ownerRef.current !== owner) return;
        const nextBank = bankRef.current ?? bundled;
        bankRef.current = nextBank;
        setBank(nextBank);
        let local = await readQuizLocal(uid);
        if (uid) local = await recoverQuizGuestClaim(uid, local);
        local.progress = uid ? materializeQuiz(local, nextBank) : reconcileBank(local.progress, nextBank);
        display(owner, local);
        setCanImport(uid && await quizImportAvailable(uid) ? uid : null);
        setSyncStatus(uid && local.lastSyncAttemptAt
          ? local.operations.length ? 'pending' : local.epoch === null ? 'error' : 'synced'
          : null);
        setError(null);
      });
      if (ownerRef.current === owner) {
        void sync();
      }
    } catch (cause) {
      if (ownerRef.current === owner) setError(cause instanceof Error ? cause.message : 'Unable to load quiz.');
    } finally {
      if (ownerRef.current === owner) setBusy(false);
    }
  }, [accountReady, display, owner, sync, uid]);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    const app = AppState.addEventListener('change', state => {
      if (state === 'active') { void sync(); refreshContent(); }
    });
    const network = Network.addNetworkStateListener(state => {
      const { isConnected, isInternetReachable } = state;
      const online = isConnected === true && isInternetReachable !== false;
      if (!online && isConnected !== false && isInternetReachable !== false) return;
      const reconnected = wasOnline.current === false && online;
      wasOnline.current = online;
      if (reconnected && AppState.currentState === 'active') void sync();
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void sync();
    }, 60000);
    return () => { app.remove(); network.remove(); clearInterval(timer); };
  }, [refreshContent, sync]);

  const settle = useCallback(async (target: string) => {
    const loaded = current.current;
    if (loaded?.owner !== target || ownerRef.current !== target || !loaded.local.progress.pendingRewards?.length) return;
    const completed = loaded.local.progress.pendingRewards.map(receipt => receipt.id);
    if (!await refreshRewards()) return;
    await progressTransaction(async () => {
      const latest = current.current;
      if (latest?.owner !== target || ownerRef.current !== target) return;
      const progress = { ...latest.local.progress,
        pendingRewards: latest.local.progress.pendingRewards?.filter(receipt => !completed.includes(receipt.id)) };
      const local = { ...latest.local, progress };
      await saveQuizLocal(target || undefined, local);
      display(target, local);
    });
  }, [display, refreshRewards]);

  const loadedOwner = view?.owner;
  useEffect(() => {
    if (loadedOwner === owner) void settle(owner).catch(() => { /* Retry on foreground or the next quiz change. */ });
  }, [loadedOwner, owner, settle]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void settle(owner).catch(() => {});
    });
    return () => subscription.remove();
  }, [owner, settle]);

  const mutate = useCallback(async (work: (state: QuizLocal) => Promise<QuizLocal>, settleRewards = true) => {
    if (locked.current || current.current?.owner !== owner) return false;
    locked.current = true;
    setBusy(true);
    try {
      const saved = await progressTransaction(async () => {
        const loaded = current.current;
        if (ownerRef.current !== owner || loaded?.owner !== owner) return false;
        const next = await work(loaded.local);
        await saveQuizLocal(uid, next);
        display(owner, next);
        if (uid && next.operations.length && next.operations.length !== loaded.local.operations.length) {
          setSyncStatus('pending');
        }
        return true;
      });
      if (!saved || ownerRef.current !== owner) return false;
      setError(null);
      if (settleRewards) {
        // Completion is already durable if settlement or outbox cleanup must be retried.
        try { await settle(owner); } catch { /* The outbox remains available. */ }
      }
      notificationScheduleChanged();
      void sync();
      return ownerRef.current === owner;
    } catch (cause) {
      if (ownerRef.current === owner) setError(cause instanceof Error ? cause.message : 'Could not save. Please try again.');
      return false;
    } finally {
      locked.current = false;
      if (ownerRef.current === owner) setBusy(false);
    }
  }, [display, owner, settle, sync, uid]);

  const commit = useCallback((update: (p: QuizProgress) => QuizProgress) => mutate(async local => {
    if (local.resetId) throw new Error('Reconnect to complete the quiz reset.');
    const p = local.progress;
    let next = update({ ...p, settings: { ...p.settings, language } });
    next = withQuizReward(p, next, new Date().toISOString());
    const operations = uid ? [...local.operations, ...quizOperations(p, next)] : [];
    const updated = { ...local, progress: next, operations };
    if (bankRef.current) {
      updated.progress = uid ? materializeQuiz(updated, bankRef.current) : reconcileBank(next, bankRef.current);
    }
    return updated;
  }), [language, mutate, uid]);

  const importGuest = useCallback(async () => {
    if (!uid) return;
    const saved = await mutate(async state => {
      const next = await claimQuizGuest(uid, state);
      if (bankRef.current) next.progress = materializeQuiz(next, bankRef.current);
      return next;
    });
    if (saved) setCanImport(null);
  }, [mutate, uid]);

  const reset = useCallback(async () => {
    try {
      if (uid) {
        const network = await Network.getNetworkStateAsync();
        if (network.isConnected === false || network.isInternetReachable === false) {
          setError('Connect to the internet to reset account quiz progress.');
          return;
        }
      }
      if (ownerRef.current !== owner) return;
      if (current.current?.owner !== owner) {
        await progressTransaction(async () => {
          if (ownerRef.current !== owner || current.current?.owner === owner) return;
          const replacement = newQuizLocal();
          if (uid) replacement.resetId = newQuizId();
          await saveQuizLocal(uid, replacement);
          display(owner, replacement);
          setError(null);
        });
        void refreshRewards();
        void sync();
        return;
      }
      if (uid) {
        await mutate(async state => ({ ...state, resetId: state.resetId ?? newQuizId() }));
      } else {
        await settle(owner);
        await mutate(async state => ({ ...state, progress: { ...emptyProgress(), pendingRewards: state.progress.pendingRewards } }), false);
      }
    } catch (cause) {
      if (ownerRef.current === owner) setError(cause instanceof Error ? cause.message : 'Could not reset quiz.');
    }
  }, [display, mutate, owner, refreshRewards, settle, sync, uid]);

  const progress = view?.owner === owner ? view.local.progress : null;
  const active = progress?.active;
  const resultDate = active?.phase === 'results' ? progress?.history.find(round => round.id === active.id)?.date : undefined;
  useEffect(() => {
    publishActivityWidget('quiz', active ? { phase: active.phase, startedAt: Date.parse(active.startedAt),
      resultDate, question: active.index + 1, total: active.questions.length } : {});
  }, [active, resultDate]);

  const displayed = React.useMemo(() => progress ? { ...progress, settings: { ...progress.settings, language } } : null, [progress, language]);
  return <Context.Provider value={{ bank, progress: displayed, busy: busy || account.busy,
    error, syncStatus: uid ? syncStatus : null, importAvailable: !!uid && canImport === uid, importGuest,
    retry: () => { if (current.current?.owner === owner) void sync(true); else void load(); },
    refreshContent, commit, reset,
  }}>{children}</Context.Provider>;
}
export function useQuiz() {
  const value = useContext(Context);
  if (!value) throw new Error('QuizProvider missing');
  return value;
}
