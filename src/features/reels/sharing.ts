import type { RefObject } from 'react';
import type { View } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { expiredShareFile, REEL_SHARE_MESSAGE } from './share-model';

const active = new Set<string>();
const cache = () => new Directory(Paths.cache, 'aarambh-reel-shares');

export async function cleanupReelShares(now = Date.now()) {
  const directory = cache();
  if (!directory.exists) return;
  for (const entry of directory.list()) {
    if (entry instanceof File && !active.has(entry.uri) && expiredShareFile(entry.name, now)) {
      try { entry.delete(); } catch { /* Cache eviction is best effort. */ }
    }
  }
}

export async function captureShareCard(ref: RefObject<View | null>): Promise<string> {
  // Lazy loading lets existing binaries report a sharing failure without breaking Reels playback.
  const { captureRef, releaseCapture } = await import('react-native-view-shot');
  const raw = await captureRef(ref, { format: 'png', result: 'tmpfile' });
  try {
    const directory = cache();
    directory.create({ intermediates: true, idempotent: true });
    const file = new File(directory, `aarambh-${Date.now()}-${Math.random().toString(36).slice(2)}.png`);
    new File(raw).copy(file);
    return file.uri;
  } finally { releaseCapture(raw); }
}

export async function shareReelCard(uri: string | null) {
  if (!uri) throw new Error('Missing share card');
  active.add(uri);
  try {
    const { default: Share } = await import('react-native-share');
    await Share.open({ url: uri, type: 'image/png', message: REEL_SHARE_MESSAGE, failOnCancel: false });
  } finally {
    // Retain the file for receiving apps; next-launch cleanup evicts it after 24 hours.
    active.delete(uri);
  }
}
