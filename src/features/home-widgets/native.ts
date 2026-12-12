import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

const native = Platform.OS === 'android'
  ? requireOptionalNativeModule<{
      requestHomeWidget?: (id: string) => Promise<boolean>;
      getHomeWidgets?: () => Promise<string[]>;
    }>('MorningAlarm')
  : null;

export const isWidgetsSupported = Platform.OS === 'android';

/** Fetch IDs of home-screen widgets currently placed on the user's Android launcher. */
export async function getPlacedHomeWidgets(): Promise<string[]> {
  if (!native?.getHomeWidgets) return [];
  try {
    return await native.getHomeWidgets();
  } catch {
    return [];
  }
}

/** Request Android's native pin-widget sheet for the given widget ID. */
export async function requestPinHomeWidget(id: string): Promise<boolean> {
  if (!native?.requestHomeWidget) return false;
  try {
    return await native.requestHomeWidget(id);
  } catch {
    return false;
  }
}
