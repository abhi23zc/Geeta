import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { localDateKey } from '@/data/gita-verses';
import { shiftDay } from '@/features/progress/model';
import { tasksForDate, type TasksData } from '@/state/tasks-model';

const bridge = Platform.OS === 'android' ? requireOptionalNativeModule<{
  setIntentionsWidgetSnapshot?: (json: string) => Promise<void>;
}>('MorningAlarm') : null;

export function publishIntentionsWidget(data: TasksData, today = localDateKey()) {
  if (!bridge?.setIntentionsWidgetSnapshot) return;
  const days = Array.from({ length: 3 }, (_, index) => {
    const date = shiftDay(today, index);
    const tasks = tasksForDate(data, date);
    const done = tasks.filter(task => task.done).length;
    const next = tasks.filter(task => !task.done).slice(0, 3)
      .map(({ id, title, timeMinutes }) => ({ id, title, timeMinutes }));
    return { date, total: tasks.length, done, next };
  });
  void bridge.setIntentionsWidgetSnapshot(JSON.stringify(days)).catch(() => undefined);
}
