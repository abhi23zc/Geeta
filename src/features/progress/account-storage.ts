import { migrateDailyProgress, parseDailyProgress, PROGRESS_KEY } from './model.ts';
import { hasProgress, mergeProgressSnapshots } from './snapshot-merge.ts';

type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export const accountProgressKey = (uid: string) => `${PROGRESS_KEY}:account:${uid}`;
const lastAccountKey = `${PROGRESS_KEY}:last-account`;
const guestClaimKey = `${PROGRESS_KEY}:guest-claim`;

/** Called under the same transaction queue as local receipt settlement. */
export async function selectProgressStorage(storage: Storage, uid: string | undefined, now: Date, zone: string) {
  const last = await storage.getItem(lastAccountKey);
  if (!uid) return last ? accountProgressKey(last) : PROGRESS_KEY;
  const nextKey = accountProgressKey(uid);
  const [guest, claim, cached] = await Promise.all([
    storage.getItem(PROGRESS_KEY), storage.getItem(guestClaimKey), storage.getItem(nextKey),
  ]);
  if (guest && (!claim || claim === uid)) {
    const parse = (raw: string) => {
      const value = parseDailyProgress(raw, now, zone);
      return value.version === 4 ? value : migrateDailyProgress(value, [], now, zone);
    };
    const incoming = parse(guest);
    if (hasProgress(incoming)) {
      const merged = cached ? mergeProgressSnapshots(parse(cached), incoming) : incoming;
      // Claim before copying so a crash cannot offer the same guest history to another account.
      await storage.setItem(guestClaimKey, uid);
      await storage.setItem(nextKey, JSON.stringify(merged));
    }
    await storage.removeItem(PROGRESS_KEY);
  }
  if (!guest || !claim || claim === uid) await storage.removeItem(guestClaimKey);
  await storage.setItem(lastAccountKey, uid);
  return nextKey;
}
