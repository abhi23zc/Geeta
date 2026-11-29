import { useCallback, useEffect, useRef, useState } from 'react';
import type { ShareCardRequest } from './share-model';
import { shareCancelled } from './share-model';
import { shareReelCard } from './sharing';

export function useReelShare(selectionKey: string, enabled: boolean) {
  const [request, setRequest] = useState<ShareCardRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const generation = useRef(0);
  const phase = useRef<'idle' | 'preparing' | 'sharing'>('idle');
  const mounted = useRef(true);
  const cancelPreparation = useCallback(() => {
    if (phase.current !== 'preparing') return;
    generation.current++;
    phase.current = 'idle';
    setRequest(null);
    setBusy(false);
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; phase.current = 'idle'; };
  }, []);
  useEffect(() => {
    if (!enabled) cancelPreparation();
    return cancelPreparation;
  }, [selectionKey, enabled, cancelPreparation]);

  function start(card: Omit<ShareCardRequest, 'token'>, pause: () => void) {
    if (!enabled || phase.current !== 'idle') return;
    phase.current = 'preparing'; // Synchronous guard, before React processes another tap.
    const token = ++generation.current;
    pause();
    setError(false);
    setBusy(true);
    setRequest(Object.freeze({ ...card, token }));
  }
  function finish(token: number, failed: boolean) {
    if (!mounted.current || token !== generation.current) return;
    phase.current = 'idle';
    setRequest(null);
    setBusy(false);
    setError(failed);
  }
  async function ready(token: number, uri: string | null) {
    if (!mounted.current || token !== generation.current || phase.current !== 'preparing') return;
    phase.current = 'sharing';
    setRequest(null);
    try { await shareReelCard(uri); finish(token, false); }
    catch (error) { finish(token, !shareCancelled(error)); }
  }
  return { request, busy, error, start, ready, cancel: cancelPreparation, failed: (token: number) => finish(token, true) };
}
