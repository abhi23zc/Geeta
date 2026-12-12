import { doc, runTransaction, serverTimestamp, type Firestore } from 'firebase/firestore/lite';
import { hasProgress, mergeProgressSnapshots } from '../features/progress/snapshot-merge.ts';
import { parseDailyProgress, type DailyProgress } from '../features/progress/model.ts';

export function syncAccountProgress(db: Firestore, uid: string, local: DailyProgress, isCurrentAccount: () => boolean) {
  const assertAccount = () => {
    if (!isCurrentAccount()) throw new Error('Progress account changed.');
  };
  assertAccount();
  const ref = doc(db, 'accountProgress', uid);
  return runTransaction(db, async transaction => {
    assertAccount();
    const document = await transaction.get(ref);
    assertAccount();
    const saved = document.data();
    if (saved && (saved.schemaVersion !== 1 || typeof saved.snapshot !== 'string')) {
      throw new Error('Unsupported account progress format.');
    }
    const remote = saved ? parseDailyProgress(saved.snapshot, new Date(), local.timezone) : null;
    if (remote && remote.version !== 4) throw new Error('Unsupported account progress version.');
    const merged = remote ? mergeProgressSnapshots(remote, local) : local;
    const snapshot = JSON.stringify(merged);
    if ((saved || hasProgress(merged)) && saved?.snapshot !== snapshot) {
      transaction.set(ref, {
        schemaVersion: 1,
        snapshot,
        balance: merged.balance,
        currentStreak: merged.current,
        bestStreak: merged.best,
        completedDays: merged.total,
        treeLevel: merged.tree.level,
        updatedAt: serverTimestamp(),
      });
    }
    return merged;
  });
}
