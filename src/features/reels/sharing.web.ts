import type { RefObject } from 'react';
import { Share, type View } from 'react-native';
import { REEL_SHARE_MESSAGE, shareCancelled } from './share-model';

export async function cleanupReelShares() { /* Web cards stay in memory only. */ }
export async function captureShareCard(ref: RefObject<View | null>): Promise<string | null> {
  // Avoid image preparation when the browser only supports text sharing.
  if (!navigator.canShare?.({ files: [new File([], 'aarambh.png', { type: 'image/png' })], text: REEL_SHARE_MESSAGE })) return null;
  const { captureRef } = await import('react-native-view-shot');
  return captureRef(ref, { format: 'png', result: 'data-uri' });
}
export async function shareReelCard(uri: string | null) {
  if (uri) {
    const blob = await (await fetch(uri)).blob();
    const data = { files: [new File([blob], 'aarambh.png', { type: 'image/png' })], text: REEL_SHARE_MESSAGE };
    if (navigator.canShare?.(data)) {
      try { await navigator.share(data); return; }
      catch (error) {
        if (shareCancelled(error)) return;
        // Some browsers expose file sharing but reject this file/permission. Try the existing text flow.
      }
    }
  }
  try { await Share.share({ message: REEL_SHARE_MESSAGE }); }
  catch (error) { if (!shareCancelled(error)) throw error; }
}
