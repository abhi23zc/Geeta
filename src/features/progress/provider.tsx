import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Network from 'expo-network';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore/lite';
import { progressAuth, signInProgressAccount, signOutProgressAccount } from '@/services/progress-auth';
import { syncAccountProgress } from '@/services/progress-cloud';
import { mergeProgressSnapshots } from './snapshot-merge';
import { accountProgressKey, selectProgressStorage } from './account-storage';
import { acknowledgeRewardReceipts, getPendingRewardReceipts, isRewardAlarmAvailable } from '@/services/alarm';
import { applyReceipts, dayKey, emptyDailyProgress, migrateDailyProgress, parseDailyProgress, prepareTimezone, PROGRESS_KEY, shiftDay, validReceipt } from './model';
import type { CompletionReceipt, DailyProgress, PointsEntry } from './model';
import { getJaapReceipts, acknowledgeJaapReceipts } from '@/features/jaap/receipts';
import { progressTransaction } from './transactions';
import { createGrowthPresentation, type GrowthEvent } from './tree/model';
import { quizRewardInbox } from '../quiz/account';

type SyncStatus = 'syncing' | 'synced' | 'offline' | 'error';
type AccountState = { user: User | null; busy: boolean; error: string | null; status: SyncStatus | null };
const receiptsKey = `${PROGRESS_KEY}:recent-receipts`;
const receiptKey = (receipt: CompletionReceipt) => JSON.stringify([receipt.id, receipt.completedAt]);

type ProgressContext = { account: AccountState; accountReady: boolean; signIn: () => Promise<boolean>; signOut: () => void; retrySync: () => void; pendingGrowth: GrowthEvent | null; claimGrowth: (id: string) => Promise<GrowthEvent | null>; progress: DailyProgress | null; ready: boolean; error: string | null; today: string; clockWarning: boolean; alarmAvailable: boolean; notice: PointsEntry[]; dismissNotice: () => void; refresh: () => Promise<boolean> };
const Context = createContext<ProgressContext | null>(null);
export function ProgressProvider({ children }: React.PropsWithChildren) {
  const [progress, setProgress] = useState<DailyProgress | null>(null), [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(''), [clockWarning, setClockWarning] = useState(false), [notice, setNotice] = useState<PointsEntry[]>([]);
  const [pendingGrowth, setPendingGrowth] = useState<GrowthEvent | null>(null);
  const growth = useRef(createGrowthPresentation(AsyncStorage));
  const current = useRef<DailyProgress | null>(null), mounted = useRef(true);
  const [account, setAccount] = useState<AccountState>({ user: null, busy: Platform.OS === 'android', error: null, status: null });
  const key = useRef(PROGRESS_KEY);
  const user = useRef<User | null>(null);
  const loadedAccount = useRef(false);
  const authBusy = useRef(false);
  const pendingAccount = useRef<User | null | undefined>(undefined);
  const generation = useRef(0);
  const synced = useRef<DailyProgress | null>(null);
  const flight = useRef<{ generation: number; requested: boolean } | null>(null);

  const sync = useCallback(function syncProgress(force = false) {
    const uid = user.current?.uid;
    const local = current.current;
    if (!uid || !local || (!force && local === synced.current)) return;
    const version = generation.current;
    if (flight.current?.generation === version) {
      flight.current.requested ||= force || local !== synced.current;
      return;
    }
    const operation = { generation: version, requested: false };
    flight.current = operation;
    if (local !== synced.current) setAccount(previous => ({ ...previous, status: 'syncing' }));
    void (async () => {
      const network = await Network.getNetworkStateAsync();
      if (network.isConnected === false || network.isInternetReachable === false) {
        if (generation.current === version) setAccount(previous => ({ ...previous, status: 'offline' }));
        return;
      }
      const auth = progressAuth();
      const remote = await syncAccountProgress(getFirestore(auth.app), uid, local,
        () => generation.current === version && auth.currentUser?.uid === uid);
      await progressTransaction(async () => {
        if (generation.current !== version || user.current?.uid !== uid) return;
        const latest = current.current ?? local;
        const next = latest === local ? remote : mergeProgressSnapshots(remote, latest);
        if (JSON.stringify(next) !== JSON.stringify(latest)) {
          await AsyncStorage.setItem(accountProgressKey(uid), JSON.stringify(next));
          const date = dayKey(new Date(), next.timezone);
          await growth.current.observe(next, next, date, true);
          setPendingGrowth(null);
          setNotice([]);
        }
        current.current = next;
        synced.current = JSON.stringify(next) === JSON.stringify(remote) ? next : null;
        setProgress(next);
        setToday(dayKey(new Date(), next.timezone));
        setAccount(previous => ({ ...previous, status: synced.current ? 'synced' : 'syncing' }));
        operation.requested ||= !synced.current;
      });
    })().catch(cause => {
      if (generation.current !== version) return;
      const code = (cause as { code?: string }).code;
      setAccount(previous => ({ ...previous, status: code === 'unavailable' || code === 'deadline-exceeded' ? 'offline' : 'error' }));
      operation.requested = false;
    }).finally(() => {
      if (flight.current !== operation) return;
      flight.current = null;
      if (operation.requested && generation.current === version && current.current !== synced.current) syncProgress();
    });
  }, []);
  const refresh = useCallback(() => progressTransaction(async () => {
    try {
      const now = new Date();
      if (!loadedAccount.current) return false;
      const raw = current.current ? undefined : await AsyncStorage.getItem(key.current);
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      let p = current.current ?? parseDailyProgress(raw ?? null, now, zone);
      const original = p;
      // Replay source outboxes before closing past days. A source read failure must not cause a penalty.
      const [pendingQuiz, nativeRaw, pendingJaap, appliedRaw] = await Promise.all([quizRewardInbox(user.current?.uid), getPendingRewardReceipts(), getJaapReceipts(), AsyncStorage.getItem(receiptsKey)]);
      const pendingNative: unknown = JSON.parse(nativeRaw);
      if (!Array.isArray(pendingQuiz) || !pendingQuiz.every(r => validReceipt(r) && r.kind === 'quiz') || !Array.isArray(pendingNative) || !pendingNative.every(r => validReceipt(r) && r.kind === 'ritual')) throw new Error('Completion receipts could not be read. Your data has not been reset.');
      const applied = new Set<string>(appliedRaw ? JSON.parse(appliedRaw) : []);
      const guestSeparate = !user.current && key.current !== PROGRESS_KEY;
      const unseenQuiz = pendingQuiz.filter(receipt => !applied.has(receiptKey(receipt)));
      // The last account can stay visible after sign-out, while new guest rewards belong to the guest ledger.
      if (guestSeparate && unseenQuiz.length) {
        const guestRaw = await AsyncStorage.getItem(PROGRESS_KEY);
        const earliest = Math.min(...unseenQuiz.map(receipt => Date.parse(receipt.completedAt)));
        const guest = guestRaw ? parseDailyProgress(guestRaw, now, zone) : emptyDailyProgress(new Date(earliest), zone);
        const local = guest.version === 4 ? prepareTimezone(guest, zone, now) : migrateDailyProgress(guest, unseenQuiz, now, zone);
        await AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(applyReceipts(local, unseenQuiz, now)));
      }
      const receipts: CompletionReceipt[] = [...(guestSeparate ? [] : unseenQuiz), ...pendingNative, ...pendingJaap]
        .filter(receipt => !applied.has(receiptKey(receipt)));
      // If the first shared save failed, new-feature source receipts still establish the start.
      // Existing quiz histories never enter this inbox, so this does not backfill old activity.
      if (raw === null && receipts.length) {
        const earliest = receipts.reduce((time, r) => Math.min(time, Date.parse(r.completedAt)), now.getTime());
        p = emptyDailyProgress(new Date(earliest), p.timezone);
      }
      const migrating = p.version !== 4;
      const prepared = p.version !== 4 ? migrateDailyProgress(p, receipts, now, zone) : prepareTimezone(p, zone, now);
      const date = dayKey(now, prepared.timezone);
      const updated = applyReceipts(prepared, receipts, now);
      const next = current.current && JSON.stringify(updated) === JSON.stringify(current.current) ? current.current : updated;
      if (!current.current || JSON.stringify(next) !== JSON.stringify(original)) await AsyncStorage.setItem(key.current, JSON.stringify(next));
      current.current = next;
      const pending = await growth.current.observe(original, next, date, migrating);
      if (mounted.current) setPendingGrowth(pending);
      if (mounted.current) {
        setProgress(previous => previous && JSON.stringify(previous) === JSON.stringify(next) ? previous : next); setToday(date); setClockWarning(date < prepared.lastObserved || receipts.some(r => Date.parse(r.completedAt) > now.getTime())); setError(null);
        const oldIds = new Set(original.ledger.map(e => e.id));
        const added = next.ledger.filter(e => !oldIds.has(e.id)).map(e => {
          const previous = p.ledger.at(-1);
          return e.kind === 'missed' && previous?.kind === 'missed' && e.from === previous.from
            ? { ...e, from: shiftDay(previous.to, 1), amount: e.amount - previous.amount, days: e.days - previous.days } : e;
        });
        if (!migrating && added.length) setNotice(added);
      }
      if (date < prepared.lastObserved || [...receipts, ...(guestSeparate ? unseenQuiz : [])]
        .some(r => Date.parse(r.completedAt) > now.getTime())) return false;
      if (receipts.length || (guestSeparate && unseenQuiz.length)) {
        for (const receipt of [...receipts, ...(guestSeparate ? unseenQuiz : [])]) applied.add(receiptKey(receipt));
        await AsyncStorage.setItem(receiptsKey, JSON.stringify([...applied].slice(-1024)));
      }
      await acknowledgeRewardReceipts(pendingNative.map(r => r.id));
      await acknowledgeJaapReceipts(pendingJaap.map(r => r.id));
      return true;
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Could not save progress. Please retry.');
      return false;
    }
  }).then(saved => { sync(); return saved; }), [sync]);

  const selectAccount = useCallback(async (nextUser: User | null) => {
    pendingAccount.current = nextUser;
    await progressTransaction(async () => {
      if (pendingAccount.current !== nextUser) return;
      const uid = nextUser?.uid;
      const nextKey = await selectProgressStorage(
        AsyncStorage, uid, new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      );
      if (key.current !== nextKey) {
        key.current = nextKey;
        current.current = null;
        growth.current = createGrowthPresentation({
          getItem: marker => AsyncStorage.getItem(`${nextKey}:${marker}`),
          setItem: (marker, value) => AsyncStorage.setItem(`${nextKey}:${marker}`, value),
        });
        setProgress(null);
        setNotice([]);
        setPendingGrowth(null);
      }
      generation.current++;
      synced.current = null;
      user.current = nextUser;
      loadedAccount.current = true;
      pendingAccount.current = undefined;
      setAccount(previous => ({ ...previous, user: nextUser, busy: authBusy.current, error: null, status: uid ? 'syncing' : null }));
    });
    await refresh();
  }, [refresh]);

  const changeAccount = useCallback(async (signingIn: boolean) => {
    if (authBusy.current) return false;
    if (pendingAccount.current !== undefined) {
      try {
        await selectAccount(pendingAccount.current);
        return true;
      } catch {
        setAccount(previous => ({ ...previous, error: 'Could not load account progress. Please try again.' }));
        return false;
      }
    }
    if (!loadedAccount.current) return false;
    authBusy.current = true;
    setAccount(previous => ({ ...previous, busy: true, error: null }));
    try {
      if (signingIn) {
        if (!await refresh()) throw new Error('Local progress could not be saved.');
        return !!await signInProgressAccount();
      }
      await signOutProgressAccount();
      return true;
    } catch {
      setAccount(previous => ({ ...previous, error: signingIn ? 'Could not sign in with Google. Please try again.' : 'Could not sign out. Please try again.' }));
      return false;
    } finally {
      authBusy.current = false;
      setAccount(previous => ({ ...previous, busy: false }));
    }
  }, [refresh, selectAccount]);

  useEffect(() => {
    mounted.current = true;
    const activate = (nextUser: User | null) => {
      void selectAccount(nextUser).catch(() => {
        setAccount(previous => ({ ...previous, busy: false, error: 'Could not load account progress. Please try again.' }));
      });
    };
    let unsubscribe: (() => void) | undefined;
    if (Platform.OS === 'android') {
      try { unsubscribe = onAuthStateChanged(progressAuth(), activate); }
      catch { activate(null); }
    } else {
      activate(null);
    }
    const network = Network.addNetworkStateListener(state => {
      if (state.isConnected) sync(true);
    });
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void refresh().then(() => sync(true)); });
    // Date in the profile timezone, including daylight-saving, is checked while foregrounded.
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      if (current.current && dayKey(new Date(), current.current.timezone) !== current.current.lastObserved) void refresh();
      sync(true);
    }, 30000);
    return () => { mounted.current = false; unsubscribe?.(); network.remove(); subscription.remove(); clearInterval(timer); };
  }, [refresh, selectAccount, sync]);
  const claimGrowth = useCallback(async (id: string) => {
    const p = current.current;
    if (!p) return null;
    const event = await growth.current.claim(id, dayKey(new Date(), p.timezone));
    if (mounted.current) setPendingGrowth(value => value?.id === id ? null : value);
    return event;
  }, []);
  return <Context.Provider value={{ account, accountReady: loadedAccount.current, signIn: () => changeAccount(true), signOut: () => { void changeAccount(false); }, retrySync: () => sync(true), pendingGrowth, claimGrowth, progress, ready: !!progress, error, today, clockWarning, alarmAvailable: isRewardAlarmAvailable, notice, dismissNotice: () => setNotice([]), refresh }}>{children}</Context.Provider>;
}
export function useProgress() { const value = useContext(Context); if (!value) throw new Error('ProgressProvider missing'); return value; }
