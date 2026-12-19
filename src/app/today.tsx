import { AlarmTimeWheel } from "@/components/alarm-time-wheel";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AruMascot } from "@/components/aru-mascot";
import {
  DawnMeshBackdrop,
  Header,
  TextR,
  useDockHeight,
} from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import { JaapHomeCard } from "@/features/jaap/home-card";
import {
  TourHelpButton,
  TourScrollProvider,
  TourTarget,
  useListTourBridge,
  useScreenTour,
} from "@/features/screen-tour";
import { useLanguage } from "@/i18n/provider";
import { taskDisplayTitle } from "@/i18n/task-copy";
import { notificationScheduleChanged, requestEngagementNotificationPermission } from '@/services/engagement-notifications';
import { useContent } from "@/state/content-store";
import {
  TASK_CATEGORIES,
  type TaskCategory,
  type TaskInput,
} from "@/state/tasks-model";
import { useTasks, type Task } from "@/state/tasks-store";
import { useLocalSearchParams, usePathname, useRouter } from "expo-router";
import {
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  Clock3,
  Dumbbell,
  Leaf,
  Pencil,
  PenLine,
  Plus,
  Repeat2,
  CheckCircle2,
  SunMedium,
} from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Modal,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

const CATEGORY_ICONS = {
  Pranayama: SunMedium,
  Work: PenLine,
  Health: Dumbbell,
  Mind: BookOpen,
};
const STARTER_TASKS: TaskInput[] = [
  {
    title: "Morning Surya Namaskar",
    category: "Pranayama",
    timeMinutes: 405,
    recurrence: "daily",
  },
  {
    title: "10 min Meditation",
    category: "Mind",
    timeMinutes: 450,
    recurrence: "daily",
  },
  {
    title: "Read 1 Gita Verse",
    category: "Mind",
    timeMinutes: 510,
    recurrence: "daily",
  },
  {
    title: "Evening Walk",
    category: "Health",
    timeMinutes: 1080,
    recurrence: "daily",
  },
];
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const TaskRow = memo(
  function TaskRow({
    task,
    onToggle,
    onEdit,
  }: {
    task: Task;
    onToggle: (id: string) => void;
    onEdit: (task: Task) => void;
  }) {
    const { t: translate, text: translateText, language } = useLanguage();
    const CategoryIcon = CATEGORY_ICONS[task.category];
    const pressed = useSharedValue(1);
    const reduced = useReducedMotion();
    const motion = useAnimatedStyle(() => ({
      transform: [{ scale: pressed.value }],
    }));

    return (
      <View style={s.taskCard}>
        <AnimatedPressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: task.done }}
          accessibilityLabel={`${taskDisplayTitle(task, language)}, ${translateText(task.time)}, ${task.recurrence === "daily" ? translate("daily habit") : translate("one-time intention")}`}
          onPress={() => onToggle(task.id)}
          onPressIn={() =>
            pressed.set(reduced ? 1 : withTiming(0.985, { duration: 90 }))
          }
          onPressOut={() =>
            pressed.set(withTiming(1, { duration: reduced ? 0 : 120 }))
          }
          style={[s.taskMain, motion]}
        >
          <View style={[s.checkbox, task.done && s.checkboxDone]}>
            {task.done ? (
              <Check size={16} color="white" strokeWidth={3} />
            ) : null}
          </View>
          <View style={s.taskCopy}>
            <TextR
              style={[s.taskTitle, task.done && s.taskDone]}
            >
              {taskDisplayTitle(task, language)}
            </TextR>
            <View style={s.meta}>
              <Clock3 size={12} color={C.muted} style={s.noShrink} />
              <TextR style={s.metaText}>{translateText(task.time)}</TextR>
              <View style={s.categoryTag}>
                <CategoryIcon size={11} color={C.greenDark} strokeWidth={2.2} style={s.noShrink} />
                <TextR style={s.categoryText}>
                  {translateText(task.category)}
                </TextR>
              </View>
              {task.recurrence === "daily" ? (
                <View style={s.recurrenceTag}>
                  <Repeat2 size={11} color={C.muted} style={s.noShrink} />
                  <TextR style={s.recurrenceText}>{translate("Daily")}</TextR>
                </View>
              ) : null}
              {task.reminderEnabled ? (
                <View style={s.reminderTag}>
                  <Bell size={10} color={C.primary} strokeWidth={2.2} />
                </View>
              ) : null}
            </View>
          </View>
        </AnimatedPressable>

        {/* Explicit and Prominent Edit Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={translate("editTask", {
            title: taskDisplayTitle(task, language),
          })}
          onPress={() => onEdit(task)}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={({ pressed }) => [s.editButton, pressed && s.pressed]}
        >
          <View style={s.editPencilBadge}>
            <Pencil size={15} color={C.primary} strokeWidth={2.4} />
          </View>
        </Pressable>
      </View>
    );
  },
  (previous, next) =>
    previous.onToggle === next.onToggle &&
    previous.onEdit === next.onEdit &&
    previous.task.id === next.task.id &&
    previous.task.title === next.task.title &&
    previous.task.templateId === next.task.templateId &&
    previous.task.category === next.task.category &&
    previous.task.done === next.task.done &&
    previous.task.timeMinutes === next.task.timeMinutes &&
    previous.task.recurrence === next.task.recurrence &&
    previous.task.reminderEnabled === next.task.reminderEnabled,
);

function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[s.choice, selected && s.choiceSelected]}
    >
      <TextR style={[s.choiceText, selected && s.choiceTextSelected]}>
        {label}
      </TextR>
    </Pressable>
  );
}

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

function TimeSelector({
  hour,
  minute,
  meridiem,
  onHourDelta,
  onMinuteDelta,
  onHourMoving,
  onMinuteMoving,
  onMeridiemChange,
  onPresetSelect,
}: {
  hour: number;
  minute: number;
  meridiem: "AM" | "PM";
  onHourDelta: (delta: number) => void;
  onMinuteDelta: (delta: number) => void;
  onHourMoving: (moving: boolean) => void;
  onMinuteMoving: (moving: boolean) => void;
  onMeridiemChange: (m: "AM" | "PM") => void;
  onPresetSelect: (h: number, m: number, med: "AM" | "PM") => void;
}) {
  const { t: translate, text: translateText } = useLanguage();
  const { width, fontScale } = useWindowDimensions();
  const isSmall = width < 360 || fontScale >= 1.2;
  const PRESETS = [
    { label: translate("Dawn 6:00 AM"), h: 6, m: 0, med: "AM" as const },
    { label: translate("Morning 8:30 AM"), h: 8, m: 30, med: "AM" as const },
    { label: translate("Noon 12:00 PM"), h: 12, m: 0, med: "PM" as const },
    { label: translate("Evening 5:30 PM"), h: 5, m: 30, med: "PM" as const },
    { label: translate("Night 9:00 PM"), h: 9, m: 0, med: "PM" as const },
  ];

  return (
    <View style={s.timePickerCard}>
      <View style={s.timePickerRow}>
        <View style={s.timeDigits}>
          <AlarmTimeWheel
            data={HOURS}
            value={hour}
            label={translate("Hour")}
            onDelta={onHourDelta}
            onMoving={onHourMoving}
            small={isSmall}
          />
          <TextR serif style={s.timeColon}>:</TextR>
          <AlarmTimeWheel
            data={MINUTES}
            value={minute}
            label={translate("Minute")}
            onDelta={onMinuteDelta}
            onMoving={onMinuteMoving}
            small={isSmall}
          />
        </View>

        {/* AM / PM Selector */}
        <View style={s.modalMeridiemTrack}>
          {(["AM", "PM"] as const).map((v) => {
            const active = meridiem === v;
            return (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => onMeridiemChange(v)}
                style={[s.modalMeridiemBtn, active && s.modalMeridiemBtnActive]}
              >
                <TextR
                  style={[
                    s.modalMeridiemTxt,
                    active && s.modalMeridiemTxtActive,
                  ]}
                >
                  {v}
                </TextR>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Preset Chips */}
      <View style={s.presetWrap}>
        {PRESETS.map((p) => {
          const isSelected =
            hour === p.h && minute === p.m && meridiem === p.med;
          return (
            <Pressable
              key={p.label}
              onPress={() => onPresetSelect(p.h, p.m, p.med)}
              style={[s.presetChip, isSelected && s.presetChipActive]}
            >
              <TextR style={[s.presetText, isSelected && s.presetTextActive]}>
                {translateText(p.label)}
              </TextR>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function TaskEditor({
  task,
  onClose,
}: {
  task: Task | null;
  onClose: () => void;
}) {
  const { t: translate, text: translateText, language } = useLanguage();
  const { createTask, updateTask, archiveTask } = useTasks();
  const [title, setTitle] = useState(
    task ? taskDisplayTitle(task, language) : "",
  );
  const [category, setCategory] = useState<TaskCategory>(
    task?.category ?? "Mind",
  );
  const [recurrence, setRecurrence] = useState<"daily" | "once">(
    task?.recurrence ?? "once",
  );
  const [anytime, setAnytime] = useState(task?.timeMinutes === undefined);
  const [reminderEnabled, setReminderEnabled] = useState(
    Boolean(task?.reminderEnabled),
  );

  // Time picker state (hours, minutes, AM/PM)
  const initialMins = task?.timeMinutes ?? 540; // 9:00 AM
  const initialH24 = Math.floor(initialMins / 60);
  const [hour, setHour] = useState(
    initialH24 > 12 ? initialH24 - 12 : initialH24 === 0 ? 12 : initialH24,
  );
  const [minute, setMinute] = useState(initialMins % 60);
  const [meridiem, setMeridiem] = useState<"AM" | "PM">(
    initialH24 >= 12 ? "PM" : "AM",
  );

  const [error, setError] = useState("");
  const [hourMoving, setHourMoving] = useState(false);
  const [minuteMoving, setMinuteMoving] = useState(false);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isSmallEditor = width < 360;

  const shiftHour = (delta: number) => {
    setHour((prev) => (((prev % 12) + delta) % 12 + 12) % 12 || 12);
  };
  const shiftMinute = (delta: number) => {
    setMinute((prev) => ((prev + delta) % 60 + 60) % 60);
  };

  const handlePresetSelect = (h: number, m: number, med: "AM" | "PM") => {
    setHour(h);
    setMinute(m);
    setMeridiem(med);
  };

  const save = () => {
    const trimmed = title.trim();
    if (!trimmed || trimmed.length > 120) {
      setError("Enter an intention between 1 and 120 characters.");
      return;
    }

    let finalHour24 = hour % 12;
    if (meridiem === "PM") finalHour24 += 12;
    const timeMinutes = anytime ? undefined : finalHour24 * 60 + minute;

    const input: TaskInput = {
      title: trimmed,
      category,
      recurrence,
      timeMinutes,
      reminderEnabled: !anytime && reminderEnabled,
    };
    if (!(task ? updateTask(task.id, input) : createTask(input))) {
      setError("This intention could not be saved. Please try again.");
      return;
    }
    onClose();
    if (input.reminderEnabled && Platform.OS !== 'web') {
      const checkPermission = async () => {
        const granted = await requestEngagementNotificationPermission().catch(() => false);
        notificationScheduleChanged();
        if (!granted) Alert.alert(
          translateText('Reminder paused'),
          translateText('Your intention is saved. Allow notifications in your device settings to receive its reminder.'),
          [
            { text: translate('Cancel'), style: 'cancel' },
            { text: translateText('Open device settings'), onPress: () => { void Linking.openSettings(); } },
          ],
        );
      };
      void checkPermission();
    }
  };

  const remove = () =>
    Alert.alert(
      task?.recurrence === "daily"
        ? translate("Stop this daily habit?")
        : translate("Remove this intention?"),
      translate("Previous completion records will be kept."),
      [
        { text: translate("Cancel"), style: "cancel" },
        {
          text: translate("Remove"),
          style: "destructive",
          onPress: () => {
            if (task) archiveTask(task.id);
            onClose();
          },
        },
      ],
    );

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior="padding"
        style={[
          s.modalBackdrop,
          { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right },
        ]}
      >
        <View
          accessibilityViewIsModal
          style={[
            s.editor,
            isSmallEditor && s.editorCompact,
            { paddingBottom: Math.max(insets.bottom, 20), maxHeight: "90%" },
          ]}
        >
          <ScrollView
            style={s.editorScroll}
            scrollEnabled={!hourMoving && !minuteMoving}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.editorScrollContent}
          >
            <TextR style={s.editorTitle}>
              {task
                ? translate("Edit intention")
                : translate("A mindful intention")}
            </TextR>
            <TextR style={s.label}>
              {translate("What would you like to do?")}
            </TextR>
            <TextInput
              accessibilityLabel={translate("Intention title")}
              value={title}
              onChangeText={setTitle}
              maxLength={120}
              multiline
              placeholder={translate("Give your attention to…")}
              placeholderTextColor={C.muted}
              style={s.input}
            />
            <TextR style={s.label}>{translate("Category")}</TextR>
            <View style={s.choices}>
              {TASK_CATEGORIES.map((item) => (
                <Choice
                  key={item}
                  label={translateText(item)}
                  selected={item === category}
                  onPress={() => setCategory(item)}
                />
              ))}
            </View>
            <TextR style={s.label}>{translate("Repeat")}</TextR>
            <View style={s.choices}>
              <Choice
                label={translate("One-time")}
                selected={recurrence === "once"}
                onPress={() => setRecurrence("once")}
              />
              <Choice
                label={translate("Daily habit")}
                selected={recurrence === "daily"}
                onPress={() => setRecurrence("daily")}
              />
            </View>
            <TextR style={s.help}>
              {recurrence === "daily"
                ? translate("A fresh completion each day.")
                : translate("Stays on your list until completed.")}
            </TextR>

            <TextR style={s.label}>{translate("Time")}</TextR>
            <View style={s.choices}>
              <Choice
                label={translate("Anytime")}
                selected={anytime}
                onPress={() => setAnytime(true)}
              />
              <Choice
                label={translate("Set time")}
                selected={!anytime}
                onPress={() => setAnytime(false)}
              />
            </View>

            {/* Smooth Scrollable Wheel Time Selector */}
            {!anytime ? (
              <TimeSelector
                hour={hour}
                minute={minute}
                meridiem={meridiem}
                onHourDelta={shiftHour}
                onMinuteDelta={shiftMinute}
                onHourMoving={setHourMoving}
                onMinuteMoving={setMinuteMoving}
                onMeridiemChange={setMeridiem}
                onPresetSelect={handlePresetSelect}
              />
            ) : null}

            {!anytime && (
              <>
                <TextR style={s.label}>{translate("Reminder")}</TextR>
                <View style={s.choices}>
                  <Choice
                    label={translate("Reminder on")}
                    selected={reminderEnabled}
                    onPress={() => setReminderEnabled(true)}
                  />
                  <Choice
                    label={translate("Reminder off")}
                    selected={!reminderEnabled}
                    onPress={() => setReminderEnabled(false)}
                  />
                </View>
              </>
            )}
            <TextR style={s.help}>
              {translate(
                reminderEnabled && !anytime
                  ? "A reminder will appear at this time."
                  : "Times help organize your day. They do not create reminders.",
              )}
            </TextR>
            {error ? (
              <TextR accessibilityLiveRegion="polite" style={s.error}>
                {translateText(error)}
              </TextR>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={save}
              style={({ pressed }) => [s.primaryButton, pressed && s.pressed]}
            >
              <TextR style={s.primaryText}>{translate("Save intention")}</TextR>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={s.textButton}
            >
              <TextR style={s.link}>{translate("Cancel")}</TextR>
            </Pressable>
            {task ? (
              <Pressable
                accessibilityRole="button"
                onPress={remove}
                style={s.textButton}
              >
                <TextR style={s.error}>{translate("Remove intention")}</TextR>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

export default function Today() {
  const { formatDate, t: translate, text: translateText } = useLanguage();
  const store = useTasks();
  const router = useRouter();
  const { intentionId, addIntention } = useLocalSearchParams<{ intentionId?: string; addIntention?: string }>();
  const { tasks, today, done, toggleCompletion } = store;
  const focused = usePathname() === "/today";
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(AppState.currentState === "active");
  const [expanded, setExpanded] = useState(false);
  const [editor, setEditor] = useState<{ task: Task | null } | null>(null);
  useEffect(() => {
    if (!focused || !active || !store.ready || (!intentionId && addIntention !== "1")) return;
    const frame = requestAnimationFrame(() => {
      const task = tasks.find(candidate => candidate.id === intentionId);
      if (task || addIntention === "1") setEditor({ task: task ?? null });
      router.setParams({ intentionId: undefined, addIntention: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [focused, active, store.ready, intentionId, addIntention, tasks, router]);
  const dockHeight = useDockHeight();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const safeWidth = Math.max(0, width - insets.left - insets.right);
  const gutter = safeWidth < 360 ? 14 : safeWidth < 600 ? 20 : 28;
  const contentWidth = Math.min(safeWidth, 720) - gutter * 2;
  const isSmall = contentWidth < 320;
  const stackLabels = contentWidth / Math.max(fontScale, 1) < 250;
  const mascotSize = stackLabels ? 64 : isSmall ? 84 : contentWidth >= 540 ? 112 : 104;
  const { listRef, onScroll, scrollBy } = useListTourBridge();
  useScreenTour("today", { enabled: store.ready && !editor });

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => subscription.remove();
  }, []);

  const edit = useCallback((task: Task) => setEditor({ task }), []);
  const renderTask = useCallback(
    ({
      item,
      index,
      section,
    }: {
      item: Task;
      index: number;
      section: { completed: boolean };
    }) => {
      const row = (
        <TaskRow task={item} onToggle={toggleCompletion} onEdit={edit} />
      );
      if (!section.completed && index === 0) {
        return <TourTarget id="today.tasks">{row}</TourTarget>;
      }
      return row;
    },
    [edit, toggleCompletion],
  );

  const sections = useMemo(() => {
    if (tasks.length === 0) return [];
    return [
      {
        title: translate("Your intentions"),
        completed: false,
        data: tasks.filter((task) => !task.done),
      },
      {
        title: translate("completedSection", { count: done }),
        completed: true,
        data: expanded ? tasks.filter((task) => task.done) : [],
      },
    ];
  }, [tasks, done, expanded, translate]);

  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const { practice: verse } = useContent();
  const ratio = tasks.length ? done / tasks.length : 0;

  const confirmReset = () =>
    Alert.alert(
      translate("Reset saved intentions?"),
      translate(
        "Unreadable task data will be replaced with the four starter intentions. This cannot be undone.",
      ),
      [
        { text: translate("Cancel"), style: "cancel" },
        {
          text: translate("Reset intentions"),
          style: "destructive",
          onPress: store.reset,
        },
      ],
    );

  const header = (
    <View style={s.headerWrap}>
      <Header
        back
        responsive
        eyebrow={translate("Today")}
        showActions={false}
        rightAction={<TourHelpButton screenId="today" />}
      />
      <View style={s.hero}>
        <View style={s.heroCopy}>
          <TextR style={[s.title, isSmall && s.titleSmall]}>
            {translate("Today")}
          </TextR>
          <TextR style={[s.subtitle, isSmall && s.subtitleSmall]}>
            {formatDate(date, {
              weekday: "long",
              month: "short",
              day: "numeric",
            })}
          </TextR>
          <View style={s.dailyPill}>
            <Leaf size={11} color={C.primary} style={s.noShrink} />
            <TextR style={s.dailyText}>{translate("DAILY INTENTIONS")}</TextR>
          </View>
        </View>
        <AruMascot
          clip="tasks_pointing"
          size={mascotSize}
          glow="day"
          animated={focused && active && !reduceMotion}
        />
      </View>

      <TourTarget
        id="today.teaching"
        style={[s.teaching, isSmall && s.teachingSmall]}
      >
        <TextR serif style={[s.teachingText, isSmall && s.teachingTextSmall]}>
          {verse.takeaway}
        </TextR>
        <TextR style={s.source}>
          {verse.referenceLabel ?? `GITA ${verse.chapter}.${verse.verse}`}{" "}
          {translate("· DAILY TEACHING")}{" "}
        </TextR>
      </TourTarget>

      <JaapHomeCard compact={isSmall || stackLabels} />

      {store.loadError ? (
        <View style={s.notice}>
          <TextR style={s.taskTitle}>
            {translate("Saved intentions couldn’t be opened.")}{" "}
          </TextR>
          <TextR style={s.help}>
            {translate(
              "Your saved data has been kept. Retry, or reset to starter intentions.",
            )}{" "}
          </TextR>
          <View style={s.choices}>
            <Pressable
              accessibilityRole="button"
              onPress={store.retry}
              style={s.textButton}
            >
              <TextR style={s.link}>{translate("Retry")}</TextR>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={confirmReset}
              style={s.textButton}
            >
              <TextR style={s.error}>{translate("Reset")}</TextR>
            </Pressable>
          </View>
        </View>
      ) : !store.ready ? (
        <View style={s.notice}>
          <ActivityIndicator color={C.saffron} />
          <TextR style={s.help}>
            {translate("Preparing your intentions…")}
          </TextR>
        </View>
      ) : (
        <>
          <TourTarget id="today.rhythm" style={s.progressCard}>
            <View style={[s.progressTop, stackLabels && s.stackedLabels]}>
              <TextR style={s.progressTitle}>{translate("Daily rhythm")}</TextR>
              <TextR accessibilityLiveRegion="polite" style={s.progressCount}>
                {tasks.length
                  ? translate("completedCount", { done, total: tasks.length })
                  : translate("No intentions yet")}
              </TextR>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={translate("Today's intentions")}
              accessibilityValue={{
                min: 0,
                max: tasks.length || 1,
                now: done,
                text: tasks.length
                  ? `${done} of ${tasks.length} complete`
                  : translate("No intentions yet"),
              }}
              style={s.track}
            >
              <View style={[s.fill, { width: `${ratio * 100}%` }]} />
            </View>
            <TextR style={s.help}>
              {tasks.length === 0
                ? translate("Make room for one meaningful action.")
                : done === tasks.length
                  ? translate("All intentions fulfilled for today.")
                  : translate("One thoughtful action at a time.")}
            </TextR>
          </TourTarget>
          {store.saveError ? (
            <View style={s.notice}>
              <TextR style={s.error}>
                {translate(
                  "Changes haven’t been saved on this device yet.",
                )}{" "}
              </TextR>
              <Pressable
                accessibilityRole="button"
                onPress={store.retry}
                style={s.textButton}
              >
                <TextR style={s.link}>{translate("Retry save")}</TextR>
              </Pressable>
            </View>
          ) : null}
        </>
      )}
    </View>
  );

  const bottomPadding = Math.max(dockHeight + insets.bottom + 36, 140);

  return (
    <SafeAreaView style={s.screen} edges={["top", "left", "right"]}>
      <DawnMeshBackdrop />
      <TourScrollProvider scrollBy={scrollBy}>
        <SectionList
          ref={listRef as any}
          onScroll={(e) => onScroll(e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={16}
          sections={store.ready ? sections : []}
          keyExtractor={(task) => task.id}
          renderItem={renderTask}
          stickySectionHeadersEnabled={false}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            s.listContent,
            { paddingHorizontal: gutter, paddingBottom: bottomPadding },
          ]}
          ListHeaderComponent={header}
          renderSectionHeader={({ section }) =>
            section.completed ? (
              done > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  accessibilityLabel={translateText(
                    `${section.title}, ${expanded ? translate("collapse") : translate("expand")}`,
                  )}
                  onPress={() => setExpanded((value) => !value)}
                  style={s.sectionHeader}
                >
                  <TextR style={s.sectionTitle}>
                    {translateText(section.title)}
                  </TextR>
                  <ChevronDown
                    size={18}
                    color={C.primary}
                    style={[
                      s.noShrink,
                      expanded ? { transform: [{ rotate: "180deg" }] } : undefined,
                    ]}
                  />
                </Pressable>
              ) : null
            ) : (
              <View style={[s.sectionHeader, s.pendingHeader, stackLabels && s.stackedLabels]}>
                <TextR style={s.sectionTitle}>
                  {translateText(section.title)}
                </TextR>
                <View style={s.sectionHeaderRight}>
                  <TextR style={s.pendingCountText}>
                    {translate("pendingCount", { count: tasks.length - done })}
                  </TextR>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={translate("Add mindful task")}
                    onPress={() => setEditor({ task: null })}
                    style={({ pressed }) => [
                      s.headerAddPill,
                      pressed && s.pressed,
                    ]}
                  >
                    <Plus size={13} color={C.primary} strokeWidth={2.8} style={s.noShrink} />
                    <TextR style={s.headerAddText}>{translate("Add")}</TextR>
                  </Pressable>
                </View>
              </View>
            )
          }
          renderSectionFooter={({ section }) =>
            !section.completed && tasks.length > 0 && done === tasks.length ? (
              <View style={s.celebrationCard}>
                <View style={s.celebrationIcon}>
                  <CheckCircle2 size={18} color={C.greenDark} strokeWidth={2.2} />
                </View>
                <View style={s.celebrationCopy}>
                  <TextR style={s.celebrationTitle}>
                    {translate("All intentions fulfilled for today")}
                  </TextR>
                  <TextR style={s.celebrationSub}>
                    {translate(
                      "Enjoy the stillness, or add another intention.",
                    )}
                  </TextR>
                </View>
              </View>
            ) : null
          }
          ListEmptyComponent={
            store.ready && !store.loadError ? (
              <View style={s.emptyCard}>
                <TextR style={s.emptyTitle}>
                  {translate("Start your daily rhythm")}
                </TextR>
                <TextR style={s.emptySub}>
                  {translate(
                    "Tap a suggestion below for 1-tap setup, or create your own mindful task.",
                  )}
                </TextR>
                <View style={s.starterWrap}>
                  {STARTER_TASKS.map((starter) => (
                    <Pressable
                      key={starter.title}
                      accessibilityRole="button"
                      accessibilityLabel={`${translate("Add")} ${translateText(starter.title)}`}
                      onPress={() => store.createTask(starter)}
                      style={({ pressed }) => [
                        s.starterChip,
                        pressed && s.pressed,
                      ]}
                    >
                      <Plus size={13} color={C.primary} strokeWidth={2.6} style={s.noShrink} />
                      <TextR style={s.starterChipText}>
                        {translateText(starter.title)}
                      </TextR>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null
          }
          ListFooterComponent={
            store.ready ? (
              <View style={s.footerContainer}>
                <TourTarget id="today.add">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={translate("Add mindful task")}
                    onPress={() => setEditor({ task: null })}
                    style={({ pressed }) => [
                      s.primaryButton,
                      isSmall && s.primaryButtonSmall,
                      pressed && s.pressed,
                    ]}
                  >
                    <Plus size={20} color="white" strokeWidth={2.5} style={s.noShrink} />
                    <TextR
                      style={[s.primaryText, isSmall && s.primaryTextSmall]}
                    >
                      {translate("Add mindful task")}
                    </TextR>
                  </Pressable>
                </TourTarget>
              </View>
            ) : null
          }
        />
      </TourScrollProvider>
      {editor ? (
        <TaskEditor task={editor.task} onClose={() => setEditor(null)} />
      ) : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  noShrink: { flexShrink: 0 },
  listContent: { width: "100%", maxWidth: 720, alignSelf: "center" },
  headerWrap: {
    width: "100%",
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 14,
  },
  heroCopy: { flex: 1, minWidth: 0 },
  title: { color: C.ink, fontSize: 28, lineHeight: 35, fontWeight: "800", letterSpacing: -0.6 },
  titleSmall: { fontSize: 24, lineHeight: 31 },
  subtitle: { color: C.inkSoft, fontSize: 14, lineHeight: 20, marginTop: 4, fontWeight: "500" },
  subtitleSmall: { fontSize: 12.5, lineHeight: 18 },
  dailyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: "#FFF0E0",
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 10,
    marginTop: 10,
    maxWidth: "100%",
    borderWidth: 1,
    borderColor: "rgba(235,120,60,0.15)",
  },
  dailyText: {
    flexShrink: 1,
    fontSize: 10,
    lineHeight: 15,
    letterSpacing: 1.1,
    color: C.primary,
    fontWeight: "900",
  },
  teaching: {
    backgroundColor: "#FFF9F2",
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(215, 150, 100, 0.25)",
    borderBottomWidth: 2,
    shadowColor: "#8C4010",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  teachingSmall: { padding: 14, borderRadius: 18 },
  teachingText: {
    color: C.ink,
    fontSize: 17,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
  teachingTextSmall: { fontSize: 15, lineHeight: 23 },
  source: {
    color: C.primary,
    fontSize: 10,
    lineHeight: 15,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginTop: 8,
  },
  progressCard: {
    backgroundColor: "#FFFCF8",
    borderRadius: 22,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(215, 150, 100, 0.2)",
    borderBottomWidth: 2,
    shadowColor: "#8C4010",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  progressTop: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  progressTitle: { flexShrink: 1, color: C.ink, fontSize: 16, lineHeight: 22, fontWeight: "800" },
  progressCount: { flexShrink: 1, color: C.primary, fontSize: 12.5, lineHeight: 18, fontWeight: "800" },
  stackedLabels: { flexDirection: "column", alignItems: "flex-start", gap: 4 },
  track: {
    height: 7,
    borderRadius: 4,
    backgroundColor: "#EEDCCC",
    overflow: "hidden",
    marginTop: 12,
    marginBottom: 6,
  },
  fill: { height: "100%", backgroundColor: C.saffron, borderRadius: 4 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 48,
    paddingVertical: 6,
    gap: 8,
  },
  pendingHeader: { flexWrap: "wrap" },
  sectionTitle: { flexShrink: 1, minWidth: 0, fontSize: 13.5, lineHeight: 19, color: C.inkSoft, fontWeight: "800" },
  taskCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFCF8",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(215, 150, 100, 0.25)",
    borderBottomWidth: 2,
    marginBottom: 10,
    shadowColor: "#8C4010",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  taskMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 4,
    minWidth: 0,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: "#D6BAA4",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF8F2",
    flexShrink: 0,
  },
  checkboxDone: { backgroundColor: "#5C9D68", borderColor: "#5C9D68" },
  taskCopy: { flex: 1, minWidth: 0 },
  taskTitle: {
    color: C.ink,
    fontSize: 14.5,
    fontWeight: "700",
    lineHeight: 21,
  },
  taskDone: { textDecorationLine: "line-through", color: C.muted },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 5,
  },
  metaText: { color: C.muted, fontSize: 11.5, lineHeight: 17, fontWeight: "500" },
  categoryTag: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "100%",
    gap: 4,
    backgroundColor: "#EAF3E7",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  categoryText: {
    color: C.greenDark,
    fontSize: 10.5,
    lineHeight: 15,
    fontWeight: "700",
    flexShrink: 1,
  },
  recurrenceTag: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "100%",
    gap: 3,
    backgroundColor: "rgba(0,0,0,0.04)",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  recurrenceText: {
    color: C.muted,
    fontSize: 10.5,
    lineHeight: 15,
    fontWeight: "600",
    flexShrink: 1,
  },
  editButton: {
    flexShrink: 0,
    paddingHorizontal: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  editPencilBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(235, 120, 60, 0.1)",
    borderWidth: 1.2,
    borderColor: "rgba(235, 120, 60, 0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  footerContainer: {
    width: "100%",
    paddingTop: 4,
  },
  primaryButton: {
    minHeight: 54,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 27,
    backgroundColor: C.saffron,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 14,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(160, 50, 10, 0.4)",
    borderBottomWidth: 3,
    shadowColor: C.saffron,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  primaryButtonSmall: {
    minHeight: 48,
    borderRadius: 24,
    paddingVertical: 11,
  },
  primaryText: {
    flexShrink: 1,
    color: "white",
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 0.2,
  },
  primaryTextSmall: {
    fontSize: 14,
    lineHeight: 20,
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  help: { color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  notice: {
    padding: 16,
    borderRadius: 18,
    backgroundColor: "#FFF2E5",
    marginVertical: 8,
  },
  error: { color: "#A53419", fontSize: 13, lineHeight: 20 },
  link: { color: C.primary, fontSize: 14, lineHeight: 20, fontWeight: "700" },
  textButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(43, 27, 18, 0.45)",
  },
  editor: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 22,
    maxWidth: 580,
    width: "100%",
    alignSelf: "center",
    shadowColor: "#2B1B12",
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  editorCompact: {
    paddingHorizontal: 16,
  },
  editorScroll: { flexGrow: 0, flexShrink: 1 },
  editorScrollContent: {
    paddingBottom: 16,
  },
  editorTitle: {
    color: C.ink,
    fontSize: 22,
    lineHeight: 29,
    fontWeight: "800",
    marginBottom: 14,
  },
  label: {
    color: C.inkSoft,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
    marginTop: 12,
    marginBottom: 8,
  },
  input: {
    color: C.ink,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 50,
    borderWidth: 1,
    borderColor: "#DFC8B7",
    borderRadius: 14,
    padding: 13,
    backgroundColor: "#FFFCF8",
    marginVertical: 4,
  },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    minHeight: 44,
    maxWidth: "100%",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 22,
    backgroundColor: "#F5E9DD",
    borderWidth: 1,
    borderColor: "#ECD5C2",
  },
  choiceSelected: { backgroundColor: C.saffron, borderColor: C.saffron },
  choiceText: {
    color: C.inkSoft,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "center",
  },
  choiceTextSelected: { color: "white" },
  timePickerCard: {
    backgroundColor: "#FFFCF8",
    borderRadius: 20,
    padding: 14,
    marginTop: 8,
    marginBottom: 4,
    borderWidth: 1.2,
    borderColor: "#EBD4C2",
  },
  timePickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  timeDigits: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    maxWidth: "100%",
  },
  timeStepCol: {
    alignItems: "center",
    flexShrink: 1,
    minWidth: 0,
  },
  timeChevron: {
    height: 28,
    width: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  timeDisplayBox: {
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "#FFF5EC",
    borderWidth: 1,
    borderColor: "#ECD5C2",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 2,
  },
  timeDisplayText: {
    fontSize: 26,
    lineHeight: 30,
    fontWeight: "700",
    color: C.ink,
  },
  timeColon: {
    fontSize: 28,
    lineHeight: 32,
    color: C.primary,
    fontWeight: "700",
    marginHorizontal: 2,
  },
  modalMeridiemTrack: {
    flexDirection: "row",
    maxWidth: "100%",
    padding: 3,
    borderRadius: 18,
    backgroundColor: "#F7E9DD",
    borderWidth: 1,
    borderColor: "#ECD5C2",
  },
  modalMeridiemBtn: {
    flexShrink: 1,
    minWidth: 42,
    minHeight: 38,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  modalMeridiemBtnActive: {
    backgroundColor: C.primary,
    shadowColor: C.primary,
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  modalMeridiemTxt: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "800",
    color: C.muted,
  },
  modalMeridiemTxtActive: {
    color: "white",
  },
  presetWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#ECD5C2",
  },
  presetChip: {
    maxWidth: "100%",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: "#F8EFE7",
    borderWidth: 1,
    borderColor: "#EBD4C2",
  },
  presetChipActive: {
    backgroundColor: "#FFE5D6",
    borderColor: C.saffron,
  },
  presetText: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: "700",
    color: C.inkSoft,
    flexShrink: 1,
  },
  presetTextActive: {
    color: C.primary,
    fontWeight: "800",
  },
  reminderTag: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(229, 107, 39, 0.1)",
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 3,
  },
  sectionHeaderRight: {
    flexDirection: "row",
    flexWrap: "wrap",
    flexShrink: 1,
    maxWidth: "100%",
    alignItems: "center",
    gap: 10,
  },
  pendingCountText: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  headerAddPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFF0E2",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.25)",
    borderRadius: 999,
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  headerAddText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "800",
    color: C.primary,
  },
  emptyCard: {
    backgroundColor: "#FFFCF8",
    borderRadius: 22,
    padding: 18,
    marginTop: 10,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.95)",
    borderTopColor: "#FFFFFF",
    borderBottomColor: "rgba(215, 150, 100, 0.25)",
    borderBottomWidth: 2,
    shadowColor: "#8C4010",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  emptyTitle: {
    color: C.ink,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
  },
  emptySub: {
    color: C.muted,
    fontSize: 12.5,
    lineHeight: 19,
    marginTop: 4,
  },
  starterWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 14,
  },
  starterChip: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "100%",
    minHeight: 44,
    gap: 6,
    backgroundColor: "#FFF3E8",
    borderWidth: 1,
    borderColor: "rgba(229, 107, 39, 0.22)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  starterChipText: {
    flexShrink: 1,
    color: C.ink,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "700",
  },
  celebrationCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F2FAF2",
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.2,
    borderColor: "rgba(92, 157, 104, 0.28)",
  },
  celebrationIcon: {
    width: 36,
    height: 36,
    flexShrink: 0,
    borderRadius: 18,
    backgroundColor: "rgba(92, 157, 104, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  celebrationCopy: {
    flex: 1,
    minWidth: 0,
  },
  celebrationTitle: {
    color: C.greenDark,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "800",
  },
  celebrationSub: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
});
