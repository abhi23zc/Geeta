import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';
import { useAlarmPresentation } from '@/navigation/alarm-presentation';
import { getAlarmPresentationState } from '@/services/alarm';
import { useMusicPlayer } from '@/state/music-player-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAudioPlayer, type AudioPlayer, type AudioSource } from 'expo-audio';
import { usePathname } from 'expo-router';
import { Volume2, VolumeX } from 'lucide-react-native';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, Pressable, StyleSheet } from 'react-native';
import { jaapAudioAssets } from './audio-assets';
import { createJaapAudio } from './audio-controller';
import { activeSession, selectedMantra } from './model';
import { useJaap } from './provider';

const MUTE_KEY = 'aarambh:jaap:sound-muted';
const bellSource = require('../../../assets/jaap/mala-bell.wav');
const CountAudio = createContext<Pick<ReturnType<typeof createJaapAudio>, 'captureCount' | 'suspend'> | null>(null);
const SoundPreference = createContext<{ muted: boolean; ready: boolean; toggle: () => void } | null>(null);

const deviceAllowsPlayback = () => AppState.currentState === 'active' && !getAlarmPresentationState().active;

function configurePlayers(music: AudioPlayer, bell: AudioPlayer) {
  music.loop = true;
  music.volume = 0.25;
  bell.volume = 0.65;
}

export function JaapAudioProvider({ children }: PropsWithChildren) {
  const jaap = useJaap();
  const pathname = usePathname();
  const alarm = useAlarmPresentation();
  const library = useMusicPlayer(false);
  const music = useAudioPlayer(jaapAudioAssets.background, { keepAudioSessionActive: true });
  const voice = useAudioPlayer(null, { keepAudioSessionActive: true });
  const bell = useAudioPlayer(bellSource, { keepAudioSessionActive: true });
  const audio = useMemo(() => createJaapAudio<NonNullable<AudioSource>>(
    jaapAudioAssets.background === null ? null : music, voice, bell, deviceAllowsPlayback,
  ), [music, voice, bell]);

  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const mutedRef = useRef(false);
  const write = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    let mounted = true;
    void AsyncStorage.getItem(MUTE_KEY).catch(() => null).then(value => {
      if (!mounted) return;
      mutedRef.current = value === '1';
      setMuted(mutedRef.current);
      setReady(true);
    });
    return () => { mounted = false; };
  }, []);

  const toggle = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    if (next) audio.suspend();
    setMuted(next);
    write.current = write.current.then(() => AsyncStorage.setItem(MUTE_KEY, next ? '1' : '0')).catch(() => undefined);
  }, [audio]);

  useLayoutEffect(() => {
    configurePlayers(music, bell);
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') audio.suspend();
      setForeground(state === 'active');
    });
    return () => {
      subscription.remove();
      audio.suspend();
    };
  }, [audio, music, bell]);

  const session = activeSession(jaap.state);
  const mantraId = session?.mantra.id ?? selectedMantra(jaap.state).id;
  const voiceSource = jaapAudioAssets.voices[mantraId] ?? null;
  const sessionId = session?.id ?? null;
  const onCounter = pathname === '/jaap' || pathname === '/jaap/index' || pathname === '/jaap/practice';
  const enabled = onCounter && ready && !muted && foreground && !!session && !session.paused &&
    !alarm.active && !library.isPlaying && !library.isLoading && !jaap.error;
  const bellEnabled = jaap.state.preferences.bell;
  useLayoutEffect(() => {
    audio.update({ sessionId, enabled, voiceSource, bellEnabled });
  }, [audio, sessionId, enabled, voiceSource, bellEnabled]);

  const preference = useMemo(() => ({ muted, ready, toggle }), [muted, ready, toggle]);
  return (
    <CountAudio.Provider value={audio}>
      <SoundPreference.Provider value={preference}>{children}</SoundPreference.Provider>
    </CountAudio.Provider>
  );
}

export function useJaapAudio() {
  const audio = useContext(CountAudio);
  if (!audio) throw Error('JaapAudioProvider missing');
  return audio;
}

export function JaapSoundButton({ night = false }: { night?: boolean }) {
  const preference = useContext(SoundPreference);
  const { t } = useLanguage();
  if (!preference?.ready) return null;
  const { muted, toggle } = preference;
  const label = t(muted ? 'Turn Jaap sound on' : 'Mute Jaap sound');
  const Icon = muted ? VolumeX : Volume2;
  const color = night ? '#FFE2B0' : C.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={toggle}
      style={({ pressed }) => [styles.sound, night && styles.night, pressed && styles.pressed]}
    >
      <Icon size={18} color={color} />
      <TextR style={{ color, flexShrink: 1, fontWeight: '600' }}>{label}</TextR>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sound: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    maxWidth: '100%',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 22,
    backgroundColor: '#FAEBDD',
  },
  night: { backgroundColor: '#304137' },
  pressed: { opacity: 0.7 },
});
