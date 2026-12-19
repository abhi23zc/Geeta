import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { CalendarCheck, Check, CheckCircle2, ChevronRight, Plus } from 'lucide-react-native';
import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';
import { taskDisplayTitle } from '@/i18n/task-copy';
import { useTasks } from '@/state/tasks-store';

export function TodayHomeCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const router = useRouter();
  const { t, text, formatNumber, language } = useLanguage();
  const { ready, tasks, done } = useTasks();

  const total = tasks.length;
  const remaining = Math.max(0, total - done);
  const allDone = ready && total > 0 && done === total;
  const isEmpty = ready && total === 0;
  const nextTask = tasks.find((task) => !task.done) ?? null;
  const ratio = total > 0 ? done / total : 0;

  let headline = t("Plan your day mindfully");
  let subtitle = t("Tap to add your first task or daily habit");

  if (!ready) {
    headline = t("Today's intentions");
    subtitle = t("Preparing your daily tasks…");
  } else if (allDone) {
    headline = t("All intentions fulfilled");
    subtitle = t("{done} of {total} completed · Tap to add more", {
      done: formatNumber(done),
      total: formatNumber(total),
    });
  } else if (nextTask) {
    headline = taskDisplayTitle(nextTask, language);
    const timePrefix = nextTask.time ? `${text(nextTask.time)} · ` : '';
    subtitle = `${timePrefix}${t("{count} left today", { count: formatNumber(remaining) })}`;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("Open Today's tasks")}
      onPress={() => router.push('/today')}
      style={({ pressed }) => [
        s.card,
        style,
        {
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      {/* 3D Top Bevel Highlight */}
      <View style={s.topHighlight} />

      {/* Left Medallion */}
      <View style={[s.medallion, allDone && s.medallionDone]}>
        {allDone ? (
          <CheckCircle2 size={28} color={C.greenDark} strokeWidth={2.2} />
        ) : (
          <CalendarCheck size={28} color="#9C5700" strokeWidth={2.1} />
        )}
      </View>

      {/* Info Column */}
      <View style={s.infoCol}>
        <View style={s.tagRow}>
          <TextR style={s.eyebrow}>{t("TODAY'S TASKS")}</TextR>
          {ready && total > 0 ? (
            <View style={[s.statusPill, allDone && s.statusPillDone]}>
              {allDone ? <Check size={10} color={C.greenDark} strokeWidth={3} /> : null}
              <TextR style={[s.statusText, allDone && s.statusTextDone]}>
                {allDone
                  ? t("All done")
                  : `${formatNumber(done)}/${formatNumber(total)} ${t("done")}`}
              </TextR>
            </View>
          ) : ready && isEmpty ? (
            <View style={s.statusPill}>
              <Plus size={10} color={C.primary} strokeWidth={3} />
              <TextR style={s.statusText}>{t("Add task")}</TextR>
            </View>
          ) : null}
        </View>

        <TextR serif style={s.headlineText} numberOfLines={2}>
          {headline}
        </TextR>

        <TextR style={s.subText} numberOfLines={2}>
          {subtitle}
        </TextR>

        {ready && total > 0 ? (
          <View style={s.track}>
            <View
              style={[
                s.fill,
                allDone && s.fillDone,
                { width: `${Math.round(ratio * 100)}%` },
              ]}
            />
          </View>
        ) : null}
      </View>

      {/* 3D Circle Action Button */}
      <View style={[s.chevronBtn, isEmpty && s.addCircleBtn]}>
        {isEmpty ? (
          <Plus size={18} color="#FFFFFF" strokeWidth={2.7} />
        ) : (
          <ChevronRight size={18} color={C.saffron} strokeWidth={2.5} />
        )}
      </View>

      {/* 3D Bottom Bevel Shadow */}
      <View style={s.bottomRidge} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(255, 248, 242, 0.95)',
    borderRadius: 24,
    marginBottom: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(215, 185, 170, 0.7)',
    borderBottomWidth: 3,
    shadowColor: C.shadow3D,
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
    position: 'relative',
    overflow: 'hidden',
  },
  topHighlight: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1.5,
    backgroundColor: '#FFFFFF',
    borderRadius: 1,
  },
  bottomRidge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(140, 64, 16, 0.08)',
  },
  medallion: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(252, 229, 174, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(215, 150, 100, 0.2)',
    borderBottomWidth: 2,
    flexShrink: 0,
  },
  medallionDone: {
    backgroundColor: 'rgba(189, 239, 193, 0.55)',
  },
  infoCol: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  eyebrow: {
    fontSize: 10.5,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 1.8,
    color: C.saffron,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    flexShrink: 1,
    backgroundColor: 'rgba(229, 107, 39, 0.09)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusPillDone: {
    backgroundColor: 'rgba(92, 157, 104, 0.16)',
  },
  statusText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    color: C.primary,
    flexShrink: 1,
  },
  statusTextDone: {
    color: C.greenDark,
  },
  headlineText: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    color: C.ink,
  },
  subText: {
    fontSize: 12,
    lineHeight: 17,
    color: C.muted,
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#EEDCCC',
    overflow: 'hidden',
    marginTop: 4,
  },
  fill: {
    height: '100%',
    backgroundColor: C.saffron,
    borderRadius: 2,
  },
  fillDone: {
    backgroundColor: '#5C9D68',
  },
  chevronBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    flexShrink: 0,
    borderBottomColor: 'rgba(215, 150, 100, 0.22)',
    borderBottomWidth: 2,
    shadowColor: '#8C4010',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  addCircleBtn: {
    backgroundColor: C.saffron,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    borderBottomColor: 'rgba(160, 50, 10, 0.35)',
  },
});
