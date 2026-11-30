import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

const bridge = Platform.OS === 'android' ? requireOptionalNativeModule<{
  setActivityWidgetSnapshot?: (kind: string, json: string) => Promise<void>;
}>('MorningAlarm') : null;

const published = new Map<string, string>();

export function publishActivityWidget(kind: 'quiz' | 'listening', payload: object) {
  if (!bridge?.setActivityWidgetSnapshot) return;
  const json = JSON.stringify(payload);
  if (published.get(kind) === json) return;
  published.set(kind, json);
  void bridge.setActivityWidgetSnapshot(kind, json).catch(() => {
    if (published.get(kind) === json) published.delete(kind);
  });
}
