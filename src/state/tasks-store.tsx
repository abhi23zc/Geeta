import { track } from '@/analytics/events';
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import { localDateKey } from "@/data/gita-verses";
import { useLocalDateKey } from "@/hooks/use-local-date-key";
import { createSnapshotWriter } from "./snapshot-writer";
import {
  parseTasksData,
  seedTasks,
  tasksForDate,
  toggleTaskCompletion,
  validTaskInput,
  type Task,
  type TaskInput,
  type TasksData,
} from "./tasks-model";
import { notificationScheduleChanged } from '@/services/engagement-notifications';
import { publishIntentionsWidget } from '@/features/home-widgets/intentions';

export type { Task } from "./tasks-model";
const STORAGE_KEY = "morning-ritual:tasks-v1";
type TasksContext = {
  ready: boolean;
  today: string;
  tasks: Task[];
  completions: TasksData["completions"] | undefined;
  done: number;
  loadError: boolean;
  saveError: boolean;
  createTask: (input: TaskInput) => boolean;
  updateTask: (id: string, input: TaskInput) => boolean;
  archiveTask: (id: string) => void;
  toggleCompletion: (id: string) => void;
  retry: () => void;
  reset: () => void;
};
const Context = createContext<TasksContext | null>(null);

export function TasksProvider({ children }: React.PropsWithChildren) {
  const today = useLocalDateKey();
  const [data, setData] = useState<TasksData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const mounted = useRef(true);
  const latest = useRef<TasksData | null>(null);
  const persisted = useRef<TasksData | null>(null);
  const idSequence = useRef(0);
  const reportSaveError = useCallback((failed: boolean) => {
    if (mounted.current) setSaveError(failed);
  }, []);
  const writer = useRef<ReturnType<typeof createSnapshotWriter<TasksData>> | null>(null);
  useEffect(() => {
    const instance = createSnapshotWriter<TasksData>(
      async (snapshot) => {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
        persisted.current = snapshot;
        publishIntentionsWidget(snapshot);
      },
      reportSaveError,
    );
    writer.current = instance;
    return () => { void instance.flush(); writer.current = null; };
  }, [reportSaveError]);
  const flush = useCallback(() => writer.current?.flush() ?? Promise.resolve(), []);

  const commit = useCallback(
    (next: TasksData) => {
      latest.current = next;
      writer.current?.enqueue(next);
      setData(next);
    },
    [writer],
  );

  const load = useCallback(() => {
    return AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!mounted.current) return;
        let next =
          raw === null ? seedTasks(localDateKey()) : parseTasksData(raw);
        const filteredRecords = next.records.filter(
          (t) => !t.templateId && !["surya", "proposal", "walk", "read"].includes(t.id),
        );
        if (filteredRecords.length !== next.records.length) {
          next = {
            ...next,
            records: filteredRecords,
          };
          commit(next);
        } else if (raw === null) {
          commit(next);
        } else {
          persisted.current = next;
          publishIntentionsWidget(next);
        }
        latest.current = next;
        setData(next);
        setLoadError(false);
      })
      .catch(() => {
        if (mounted.current) setLoadError(true);
      });
  }, [commit]);

  useEffect(() => {
    mounted.current = true;
    void load();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") void flush();
    });
    return () => {
      mounted.current = false;
      subscription.remove();
      void flush();
    };
  }, [flush, load]);

  useEffect(() => {
    if (persisted.current) publishIntentionsWidget(persisted.current, today);
  }, [today]);

  const createTask = useCallback(
    (input: TaskInput) => {
      const current = latest.current;
      if (!current || !validTaskInput(input)) return false;
      const createdAt = Date.now();
      const id = `task-${createdAt}-${++idSequence.current}-${Math.random().toString(36).slice(2, 8)}`;
      commit({
        ...current,
        records: [
          ...current.records,
          {
            ...input,
            title: input.title.trim(),
            id,
            createdAt,
            startDate: localDateKey(),
          },
        ],
      });
      notificationScheduleChanged();
      track('task_changed', { action: 'created', reminder_enabled: input.reminderEnabled });
      return true;
    },
    [commit],
  );
  const updateTask = useCallback(
    (id: string, input: TaskInput) => {
      const current = latest.current;
      if (
        !current ||
        !validTaskInput(input) ||
        !current.records.some((task) => task.id === id && !task.archivedDate)
      )
        return false;
      commit({
        ...current,
        records: current.records.map((task) =>
          task.id === id
            ? { ...task, ...input, title: input.title.trim(), templateId: undefined }
            : task,
        ),
      });
      notificationScheduleChanged();
      track('task_changed', { action: 'edited', reminder_enabled: input.reminderEnabled });
      return true;
    },
    [commit],
  );
  const archiveTask = useCallback(
    (id: string) => {
      const current = latest.current;
      if (!current) return;
      commit({
        ...current,
        records: current.records.map((task) =>
          task.id === id ? { ...task, archivedDate: localDateKey() } : task,
        ),
      });
      notificationScheduleChanged();
      track('task_changed', { action: 'removed' });
    },
    [commit],
  );
  const toggleCompletion = useCallback(
    (id: string) => {
      const current = latest.current;
      if (!current) return;
      const date = localDateKey();
      const task = tasksForDate(current, date).find(item => item.id === id);
      const next = toggleTaskCompletion(current, id, date);
      commit(next);
      notificationScheduleChanged();
      if (task && next !== current) track('task_changed', { action: task.done ? 'reopened' : 'completed' });
    },
    [commit],
  );
  const retry = useCallback(() => {
    if (latest.current) {
      writer.current?.enqueue(latest.current);
      void flush();
    } else void load();
  }, [flush, load, writer]);
  const reset = useCallback(() => {
    setLoadError(false);
    commit(seedTasks(localDateKey()));
  }, [commit]);
  const tasks = useMemo(
    () => (data ? tasksForDate(data, today) : []),
    [data, today],
  );
  const value = useMemo(
    () => ({
      ready: data !== null,
      today,
      tasks,
      completions: data?.completions,
      done: tasks.filter((task) => task.done).length,
      loadError,
      saveError,
      createTask,
      updateTask,
      archiveTask,
      toggleCompletion,
      retry,
      reset,
    }),
    [
      data,
      today,
      tasks,
      loadError,
      saveError,
      createTask,
      updateTask,
      archiveTask,
      toggleCompletion,
      retry,
      reset,
    ],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useTasks() {
  const context = useContext(Context);
  if (!context) throw new Error("Missing TasksProvider");
  return context;
}
