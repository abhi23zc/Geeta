import { Stack } from 'expo-router';
import { JaapAudioProvider } from '@/features/jaap/audio';

export default function JaapLayout() {
  return (
    <JaapAudioProvider>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="practice" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="mala" />
        <Stack.Screen name="mantras" />
        <Stack.Screen name="preferences" />
        <Stack.Screen name="history" />
      </Stack>
    </JaapAudioProvider>
  );
}

