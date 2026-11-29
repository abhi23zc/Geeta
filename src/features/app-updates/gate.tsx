import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { usePathname } from 'expo-router';
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { AppState, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { androidBuild, PLAY_NATIVE_URL, PLAY_URL } from '../../../shared/app-updates';
import { startupOverlaySnapshot, subscribeStartupOverlay } from '@/components/animated-splash-policy';
import { useOnboarding } from '@/features/onboarding/provider';
import { needsIntroduction } from '@/features/onboarding/model';
import { useLanguage } from '@/i18n/provider';
import { useAlarmPresentation } from '@/navigation/alarm-presentation';
import { useMusicPlayer } from '@/state/music-player-store';
import { useRitual } from '@/state/ritual-store';
import { createUpdateController, openUpdateStore } from './controller';
import { updateCopy } from './copy';
import { setUpdateGateVisible } from './visibility';
const endpoint = process.env.EXPO_PUBLIC_APP_UPDATES_API_URL || (process.env.EXPO_PUBLIC_CONTENT_API_URL ?? '').replace(/\/api\/.*$/, '/api/app-updates');
const controller = createUpdateController(AsyncStorage, androidBuild(Application.nativeBuildVersion), async () => {
  if (!endpoint) throw Error('No update endpoint');
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 15000);
  try {
    const response = await fetch(endpoint, { signal: abort.signal, headers: { 'Cache-Control': 'no-cache' } });
    if (!response.ok) throw Error('Update request failed');
    const body = await response.text();
    if (body.length > 24000) throw Error('Invalid update response');
    return JSON.parse(body);
  } finally { clearTimeout(timer); }
});
export function AppUpdateGate() {
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
  const splash = useSyncExternalStore(subscribeStartupOverlay, startupOverlaySnapshot, startupOverlaySnapshot);
  const { record, error: startupError } = useOnboarding(), alarm = useAlarmPresentation(), ritual = useRitual();
  const { language } = useLanguage(), copy = updateCopy[language];
  const { adapter } = useMusicPlayer(false), pathname = usePathname(), insets = useSafeAreaInsets();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [storeError, setStoreError] = useState(false), [opening, setOpening] = useState(false);
  const visible = Platform.OS === 'android' && state.ready && state.required && foreground && !!record && !needsIntroduction(record) && !startupError && !splash && !ritual.loading && !ritual.loadError && !alarm.active && !alarm.loading && !['/alarm/wake', '/breathe', '/gita', '/onboarding', '/jaap/practice'].includes(pathname);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void controller.refresh();
    const sub = AppState.addEventListener('change', next => { setForeground(next === 'active'); if (next === 'active') void controller.refresh(); });
    return () => sub.remove();
  }, []);
  useLayoutEffect(() => { setUpdateGateVisible(visible); return () => setUpdateGateVisible(false); }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const pause = () => { const s = adapter.getSnapshot(); if (s.state === 'playing' || s.state === 'loading') adapter.pause(); };
    pause(); return adapter.subscribe(pause);
  }, [visible, adapter]);
  if (!visible || !state.settings) return null;
  const button = (label: string, onPress: () => void, small = false, disabled = false) => <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.button, small && styles.secondary, disabled && { opacity: 0.5 }]}><Text style={small ? styles.small : styles.buttonText}>{label}</Text></Pressable>;
  return <Modal visible transparent animationType="fade" onRequestClose={() => {}} statusBarTranslucent>
    <View style={[styles.backdrop, { paddingTop: Math.max(insets.top, 24), paddingBottom: Math.max(insets.bottom, 24) }]}>
      <ScrollView style={styles.card} contentContainerStyle={styles.content} accessibilityViewIsModal>
        <Text accessibilityRole="header" style={styles.title}>{state.settings.title}</Text>
        <Text style={styles.version}>{state.settings.displayVersion}</Text>
        <Text style={styles.body}>{state.settings.message}</Text>
        <Text style={styles.body}>{state.canSkip ? copy.optional : copy.mandatory}</Text>
        {state.error && <Text accessibilityRole="alert" style={styles.error}>{copy[state.error]}</Text>}
        {storeError && <Text accessibilityRole="alert" style={styles.error}>{copy.store}</Text>}
        {button(copy.update, () => { setOpening(true); setStoreError(false); void openUpdateStore(Linking.openURL, PLAY_NATIVE_URL, PLAY_URL).catch(() => setStoreError(true)).finally(() => setOpening(false)); }, false, opening)}
        {button(copy.retry, () => { void controller.refresh(); }, true, state.busy)}
        {state.canSkip && button(copy.skip, () => { void controller.skip(); }, true, state.busy)}
      </ScrollView>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,22,15,0.65)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  card: { maxHeight: '100%', flexGrow: 0, width: '100%', maxWidth: 460, backgroundColor: '#FFF9F5', borderRadius: 24 },
  content: { padding: 24, gap: 16 }, title: { fontSize: 26, fontWeight: '700', color: '#2C221A' },
  version: { color: '#A8470C', fontSize: 16 }, body: { color: '#4F4035', fontSize: 16, lineHeight: 25 },
  error: { color: '#A32121', fontSize: 15, lineHeight: 23 }, button: { minHeight: 48, minWidth: 48, borderRadius: 16, padding: 12, backgroundColor: '#A8470C', alignItems: 'center', justifyContent: 'center' },
  secondary: { backgroundColor: 'transparent' }, small: { fontSize: 13, color: '#704D38', textAlign: 'center' }, buttonText: { fontSize: 17, fontWeight: '700', color: 'white', textAlign: 'center' },
});
