import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { ShareCardRequest } from './share-model';
import { captureShareCard } from './sharing';

/** Captures only an app-owned card, never the player, its overlays, or a video frame. */
export function ReelShareCard({ request, onReady, onError }: {
  request: ShareCardRequest;
  onReady(uri: string | null): void;
  onError(error: unknown): void;
}) {
  const view = useRef<View>(null);
  const [imageState, setImageState] = useState<'loading' | 'loaded' | 'failed'>(request.thumbnail ? 'loading' : 'failed');
  const [laidOut, setLaidOut] = useState(false);
  const callbacks = useRef({ onReady, onError });
  useLayoutEffect(() => { callbacks.current = { onReady, onError }; }, [onReady, onError]);
  useEffect(() => {
    const timeout = setTimeout(() => setImageState(value => value === 'loading' ? 'failed' : value), 8000);
    return () => clearTimeout(timeout);
  }, []);
  useEffect(() => {
    if (!laidOut || imageState === 'loading') return;
    let cancelled = false;
    // Allow the loaded image or fallback to paint before capture.
    const timer = setTimeout(() => {
      void captureShareCard(view).then(uri => {
        if (!cancelled) callbacks.current.onReady(uri);
      }, error => { if (!cancelled) callbacks.current.onError(error); });
    }, 100);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [laidOut, imageState]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.host}>
      <View ref={view} collapsable={false} onLayout={() => setLaidOut(true)} style={styles.card}>
        <Text allowFontScaling={false} style={styles.brand}>Aarambh</Text>
        <View style={styles.thumbnail}>
          {imageState !== 'failed' ? (
            <Image source={{ uri: request.thumbnail }} crossOrigin="anonymous" resizeMode="contain" style={styles.image}
              onLoad={() => setImageState(value => value === 'loading' ? 'loaded' : value)} onError={() => setImageState('failed')} />
          ) : <Text allowFontScaling={false} style={styles.placeholder}>{request.unavailable}</Text>}
        </View>
        <Text allowFontScaling={false} style={styles.source}>Source: YouTube</Text>
        <Text allowFontScaling={false} style={styles.tagline}>{request.tagline}</Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  host: { position: 'absolute', left: -10000, top: 0, width: 360 },
  card: { width: 360, minHeight: 480, padding: 24, backgroundColor: '#fff4e7', gap: 16 },
  brand: { fontSize: 32, fontWeight: '700', color: '#963f20' },
  thumbnail: { height: 260, width: 312, backgroundColor: '#211b19', justifyContent: 'center', alignItems: 'center' },
  image: { width: '100%', height: '100%' },
  placeholder: { color: '#fff4e7', fontSize: 18, padding: 20, textAlign: 'center' },
  source: { fontSize: 12, color: '#655448' },
  tagline: { fontSize: 22, lineHeight: 29, fontWeight: '600', color: '#3e281c' },
});
