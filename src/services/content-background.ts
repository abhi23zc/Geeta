import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { cancelContentSync, readContent, syncContent } from './content-cache';
import { publishDailyShlokaWindow } from './daily-shloka-widget';
const TASK = 'geeta-content-refresh-v1';
TaskManager.defineTask(TASK, async () => {
  const expiration = BackgroundTask.addExpirationListener?.(cancelContentSync);
  try {
    await syncContent();
    const readStartedAt = Date.now();
    const snapshot = await readContent();
    await publishDailyShlokaWindow(snapshot.days, readStartedAt);
    return snapshot.error ? BackgroundTask.BackgroundTaskResult.Failed : BackgroundTask.BackgroundTaskResult.Success;
  }
  catch { return BackgroundTask.BackgroundTaskResult.Failed; }
  finally { expiration?.remove(); }
});
export async function registerContentBackground() {
  if (Platform.OS !== 'android' || !process.env.EXPO_PUBLIC_CONTENT_API_URL) return;
  await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 360 });
}
