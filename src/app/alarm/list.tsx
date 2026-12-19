import { useFocusEffect, useRouter } from 'expo-router';
import {
  AlarmClock,
  AlertTriangle,
  ArrowLeft,
  HelpCircle,
  Music,
  Plus,
  SlidersHorizontal,
  Sun,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Screen, TextR } from '@/components/ritual-ui';
import { OnboardingButton } from '@/features/onboarding/button';
import { C, R } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';
import {
  ALARM_DAYS,
  configTime,
  deleteManagedAlarm,
  listAlarms,
  setManagedAlarmEnabled,
  supportsMultipleAlarms,
  type AlarmDayId,
  type AlarmRow,
} from '@/services/alarm';
import { useRitual } from '@/state/ritual-store';
import { notificationScheduleChanged } from '@/services/engagement-notifications';
import { toneLabel } from '../../../shared/content';

const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const DAY_ID_TO_JS_DAY: Record<AlarmDayId, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

function formatAlarmParts(hour: number, minute: number, locale: string): { full: string; main: string; period?: string } {
  const date = new Date(2000, 0, 1, hour, minute);
  const full = date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  try {
    const parts = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).formatToParts(date);
    const periodPart = parts.find(p => p.type === 'dayPeriod')?.value?.trim();
    if (periodPart) {
      const main = parts
        .filter(p => p.type !== 'dayPeriod')
        .map(p => p.value)
        .join('')
        .trim();
      if (main) return { full, main, period: periodPart.toUpperCase() };
    }
  } catch {
    // Fallback to full formatted string
  }
  return { full, main: full };
}

function getNextAlarmTimestamp(alarm: AlarmRow, nowMs: number): number | null {
  if (!alarm.enabled) return null;
  if (alarm.scheduledAt && alarm.scheduledAt > nowMs) return alarm.scheduledAt;

  const now = new Date(nowMs);
  if (alarm.weekdays.length === 0) {
    const next = new Date(now);
    next.setHours(alarm.hour, alarm.minute, 0, 0);
    if (next.getTime() <= nowMs) next.setDate(next.getDate() + 1);
    return next.getTime();
  }

  const allowedJsDays = new Set(alarm.weekdays.map(id => DAY_ID_TO_JS_DAY[id]));
  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + offset);
    candidate.setHours(alarm.hour, alarm.minute, 0, 0);
    if (allowedJsDays.has(candidate.getDay()) && candidate.getTime() > nowMs) {
      return candidate.getTime();
    }
  }
  return null;
}

export default function AlarmList() {
  const router = useRouter();
  const ritual = useRitual();
  const { t, text, language } = useLanguage();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const [alarms, setAlarms] = useState<AlarmRow[]>();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const updating = useRef(false);
  const generation = useRef(0);

  const locale = language === 'hi' ? 'hi-IN' : 'en-IN';

  const refresh = useCallback(async () => {
    const request = ++generation.current;
    try {
      const rows = await listAlarms();
      if (request !== generation.current) return;
      setNowMs(Date.now());
      setAlarms(rows?.sort((a, b) => configTime(a).localeCompare(configTime(b)) || a.id.localeCompare(b.id)));
      setError('');
    } catch {
      if (request === generation.current) setError('Alarm settings could not be loaded. Please retry.');
    }
  }, []);

  useFocusEffect(useCallback(() => {
    if (!ritual.alarmReady) return;
    void refresh();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => { generation.current++; subscription.remove(); clearInterval(timer); };
  }, [refresh, ritual.alarmReady]));

  const edit = (id: string) => router.push({ pathname: '/alarm/setup', params: { alarmId: id } });

  async function update(action: () => Promise<void>) {
    if (updating.current) return;
    updating.current = true;
    setBusy(true);
    try {
      await action();
      await refresh();
      notificationScheduleChanged();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The alarm could not be saved. Please try again.');
    } finally {
      updating.current = false;
      setBusy(false);
    }
  }

  const nextInfo = useMemo(() => {
    if (!alarms || alarms.length === 0) return { alarmId: null, countdown: null };
    let earliest: { id: string; at: number } | null = null;

    for (const alarm of alarms) {
      if (!alarm.enabled) continue;
      const at = getNextAlarmTimestamp(alarm, nowMs);
      if (at !== null && (!earliest || at < earliest.at)) {
        earliest = { id: alarm.id, at };
      }
    }

    if (!earliest) return { alarmId: null, countdown: null };

    const totalMinutes = Math.ceil((earliest.at - nowMs) / 60000);
    if (totalMinutes <= 0) {
      return { alarmId: earliest.id, countdown: t('Alarm rings in less than a minute') };
    }

    const days = Math.floor(totalMinutes / (24 * 60));
    const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
    const minutes = totalMinutes % 60;
    const parts: string[] = [];
    if (days > 0) parts.push(t('daysCount', { count: days }));
    if (hours > 0) parts.push(t('hoursCount', { count: hours }));
    if (minutes > 0 || parts.length === 0) parts.push(t('minutesCount', { count: minutes }));
    return { alarmId: earliest.id, countdown: t('alarmIn', { duration: parts.join(' ') }) };
  }, [alarms, nowMs, t]);

  const addButton = !supportsMultipleAlarms ? (
    <OnboardingButton
      label={t('Set Alarm')}
      onPress={() => router.push('/alarm/setup')}
    />
  ) : (
    <OnboardingButton
      label={t('Add alarm')}
      icon={<Plus color={C.white} size={18} strokeWidth={2.6} />}
      disabled={busy || !alarms}
      onPress={() => edit('new')}
    />
  );

  return (
    <Screen contentContainerStyle={styles.scrollContent} contentStyle={[styles.screenContent, isCompact && styles.screenContentCompact]}>
      <View style={styles.innerWrap}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Go back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={({ pressed }) => [styles.circleBtn, pressed && styles.circleBtnPressed]}
        >
          <ArrowLeft size={20} color={C.ink} strokeWidth={2} />
        </Pressable>

        <View style={styles.headerCenter}>
          <TextR serif accessibilityRole="header" style={styles.title}>
            {t('Alarms')}
          </TextR>
          <TextR style={styles.eyebrow}>{t('Sacred Timing')}</TextR>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Alarm help')}
          onPress={() => router.push('/alarm/help')}
          style={({ pressed }) => [styles.circleBtn, pressed && styles.circleBtnPressed]}
        >
          <HelpCircle size={20} color={C.saffron} strokeWidth={2} />
        </Pressable>
      </View>

      {!!(error || ritual.loadError) && (
        <View style={styles.errorCard}>
          <View style={styles.errorRow}>
            <AlertTriangle size={18} color={C.primary} strokeWidth={2.2} />
            <TextR accessibilityRole="alert" style={styles.errorText}>
              {text(error || ritual.loadError || '')}
            </TextR>
          </View>
          <OnboardingButton
            secondary
            label={t('Retry')}
            onPress={() => {
              if (ritual.loadError) void ritual.retryLoad();
              else void refresh();
            }}
          />
        </View>
      )}

      {supportsMultipleAlarms && !alarms && !error && (
        <View style={styles.stateCard}>
          <ActivityIndicator size="small" color={C.saffron} />
          <TextR style={styles.stateText}>{t('Loading your alarm…')}</TextR>
        </View>
      )}

      {alarms && alarms.length === 0 && (
        <View style={styles.stateCard}>
          <View style={styles.emptyIcon}>
            <AlarmClock size={28} color={C.saffron} strokeWidth={1.9} />
          </View>
          <TextR serif style={styles.emptyTitle}>{t('No alarms yet')}</TextR>
          <TextR style={styles.stateText}>{t('Schedule your recurring alarm.')}</TextR>
        </View>
      )}

      {alarms && alarms.length > 0 && (
        <View style={styles.list}>
          {alarms.map(alarm => {
            const { full, main, period } = formatAlarmParts(alarm.hour, alarm.minute, locale);
            const isNext = nextInfo.alarmId === alarm.id;
            const isEveryDay = alarm.weekdays.length === ALARM_DAYS.length;
            const daysText = isEveryDay
              ? t('Every day')
              : ALARM_DAYS.flatMap((day, index) => (alarm.weekdays.includes(day.id) ? [t(dayLabels[index]!)] : [])).join(', ');
            const toneText = alarm.tone.kind === 'system'
              ? t('System alarm sound')
              : text(toneLabel(alarm.tone.key ?? 'gita'));
            const needsAttention = alarm.enabled && alarm.scheduleStatus !== 'scheduled';

            return (
              <Pressable
                key={alarm.id}
                accessibilityRole="button"
                accessibilityLabel={`${t('Edit alarm')} ${full}`}
                disabled={busy}
                onPress={() => edit(alarm.id)}
                style={({ pressed }) => [
                  styles.card,
                  isCompact && styles.cardCompact,
                  isNext && styles.cardNext,
                  !alarm.enabled && styles.cardDisabled,
                  pressed && styles.cardPressed,
                ]}
              >
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardTimeCol}>
                    {isNext ? (
                      <TextR style={styles.alarmKicker}>{t('Next alarm')}</TextR>
                    ) : null}
                    <View style={styles.timeRow}>
                      <TextR serif style={[styles.timeMain, isCompact && styles.timeMainCompact, !alarm.enabled && styles.textMuted]}>
                        {main}
                      </TextR>
                      {period ? (
                        <TextR style={[styles.periodText, isCompact && styles.periodTextCompact, !alarm.enabled && styles.textMuted]}>
                          {period}
                        </TextR>
                      ) : null}
                    </View>
                  </View>

                  <Pressable
                    accessibilityRole="switch"
                    accessibilityLabel={`${t('Alarm enabled')} ${full}`}
                    accessibilityState={{ checked: alarm.enabled, disabled: busy }}
                    disabled={busy}
                    hitSlop={8}
                    onPress={event => {
                      event.stopPropagation();
                      void update(() => setManagedAlarmEnabled(alarm.id, !alarm.enabled));
                    }}
                    style={[
                      styles.switchTrack,
                      alarm.enabled ? styles.switchTrackOn : styles.switchTrackOff,
                      busy && styles.switchDisabled,
                    ]}
                  >
                    <View
                      style={[
                        styles.switchKnob,
                        alarm.enabled ? styles.switchKnobOn : styles.switchKnobOff,
                      ]}
                    >
                      <Sun
                        size={14}
                        color={alarm.enabled ? C.saffron : C.mutedSoft}
                        fill={alarm.enabled ? C.saffron : 'transparent'}
                      />
                    </View>
                  </Pressable>
                </View>

                <View style={styles.metaBlock}>
                  <View style={styles.toneRow}>
                    <Music size={17} color={alarm.enabled ? C.primary : C.muted} strokeWidth={2.1} style={styles.noShrink} />
                    <TextR numberOfLines={2} style={[styles.toneText, !alarm.enabled && styles.textMuted]}>
                      {toneText}
                    </TextR>
                  </View>
                  {daysText ? (
                    <TextR style={[styles.daysText, !alarm.enabled && styles.textMuted]}>
                      {daysText}
                    </TextR>
                  ) : null}
                </View>

                {needsAttention && (
                  <View style={styles.warningRow}>
                    <AlertTriangle size={14} color={C.primary} strokeWidth={2.2} style={styles.noShrink} />
                    <TextR style={styles.warningText}>
                      {t(
                        alarm.scheduleStatus === 'needs-access'
                          ? 'Saved—needs setup'
                          : 'Alarm scheduling could not be confirmed. Open alarm setup and retry.',
                      )}
                    </TextR>
                  </View>
                )}

                <View style={styles.cardFooter}>
                  <View style={styles.editCue}>
                    <SlidersHorizontal size={15} color={alarm.enabled ? C.saffron : C.muted} style={styles.noShrink} />
                    <TextR style={[styles.editCueText, !alarm.enabled && styles.textMuted]}>
                      {t('Edit alarm')}
                    </TextR>
                  </View>

                  <View style={styles.footerRight}>
                    <View style={styles.statusRow}>
                      <View
                        style={[
                          styles.statusDot,
                          alarm.enabled
                            ? needsAttention
                              ? styles.dotWarning
                              : styles.dotScheduled
                            : styles.dotOff,
                        ]}
                      />
                      <TextR
                        style={[
                          styles.statusText,
                          alarm.enabled
                            ? needsAttention
                              ? styles.statusTextWarning
                              : styles.statusTextScheduled
                            : styles.statusTextOff,
                        ]}
                      >
                        {alarm.enabled
                          ? needsAttention
                            ? t('Saved—needs setup')
                            : t('SCHEDULED')
                          : t('OFF')}
                      </TextR>
                    </View>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${t('Delete alarm')} ${full}`}
                      disabled={busy}
                      hitSlop={8}
                      style={({ pressed }) => [styles.deleteBtn, pressed && styles.deleteBtnPressed]}
                      onPress={event => {
                        event.stopPropagation();
                        Alert.alert(t('Delete alarm'), full, [
                          { text: t('Cancel'), style: 'cancel' },
                          {
                            text: t('Delete'),
                            style: 'destructive',
                            onPress: () => void update(() => deleteManagedAlarm(alarm.id)),
                          },
                        ]);
                      }}
                    >
                      <Trash2 color={C.mutedSoft} size={16} strokeWidth={2} />
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={styles.ctaWrap}>{addButton}</View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  screenContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 16,
  },
  screenContentCompact: {
    paddingHorizontal: 14,
  },
  innerWrap: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  noShrink: {
    flexShrink: 0,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  circleBtn: {
    width: 42,
    height: 42,
    flexShrink: 0,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 252, 248, 0.94)',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(140, 64, 16, 0.16)',
    shadowColor: C.saffron,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  circleBtnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  headerCenter: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontSize: 26,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: C.ink,
  },
  eyebrow: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: C.saffron,
  },
  list: {
    gap: 14,
  },
  card: {
    backgroundColor: 'rgba(255, 248, 242, 0.94)',
    borderRadius: R.card,
    padding: 18,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(140, 64, 16, 0.15)',
    shadowColor: C.saffron,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  cardCompact: {
    padding: 15,
  },
  cardNext: {
    borderColor: 'rgba(229, 107, 39, 0.28)',
    borderTopColor: '#FFFFFF',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 4,
  },
  cardDisabled: {
    backgroundColor: 'rgba(255, 248, 242, 0.68)',
    borderBottomColor: 'rgba(140, 64, 16, 0.08)',
    shadowOpacity: 0.04,
    elevation: 1,
  },
  cardPressed: {
    transform: [{ scale: 0.99 }],
    opacity: 0.94,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTimeCol: {
    flex: 1,
    minWidth: 0,
  },
  alarmKicker: {
    fontSize: 11.5,
    lineHeight: 16,
    letterSpacing: 1.4,
    fontWeight: '800',
    color: C.saffron,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  timeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 6,
  },
  timeMain: {
    fontSize: 42,
    lineHeight: 48,
    fontWeight: '500',
    letterSpacing: -1,
    color: C.ink,
  },
  timeMainCompact: {
    fontSize: 36,
    lineHeight: 42,
  },
  periodText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    color: C.saffron,
    letterSpacing: 0.4,
  },
  periodTextCompact: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  textMuted: {
    color: C.mutedSoft,
  },
  switchTrack: {
    width: 58,
    height: 32,
    flexShrink: 0,
    borderRadius: 16,
    padding: 3,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    borderTopColor: 'rgba(0, 0, 0, 0.12)',
    borderBottomColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  switchTrackOn: {
    backgroundColor: C.gold,
  },
  switchTrackOff: {
    backgroundColor: C.surfaceHighest,
  },
  switchDisabled: {
    opacity: 0.6,
  },
  switchKnob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(0, 0, 0, 0.15)',
    borderBottomWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  switchKnobOn: {
    transform: [{ translateX: 25 }],
  },
  switchKnobOff: {
    transform: [{ translateX: 0 }],
  },
  metaBlock: {
    marginTop: 12,
    gap: 4,
  },
  toneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toneText: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '700',
    color: C.ink,
    flex: 1,
    minWidth: 0,
  },
  daysText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: C.muted,
    lineHeight: 20,
  },
  warningRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  warningText: {
    flex: 1,
    minWidth: 0,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
    color: C.primary,
  },
  cardFooter: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.divider,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    rowGap: 10,
    columnGap: 10,
  },
  editCue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  editCueText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '800',
    color: C.saffron,
    flexShrink: 1,
  },
  footerRight: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    flexShrink: 1,
    maxWidth: '100%',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    flexShrink: 0,
  },
  dotScheduled: {
    backgroundColor: C.green,
  },
  dotWarning: {
    backgroundColor: C.saffron,
  },
  dotOff: {
    backgroundColor: C.mutedSoft,
  },
  statusText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '800',
    letterSpacing: 0.8,
    flexShrink: 1,
  },
  statusTextScheduled: {
    color: C.greenDark,
  },
  statusTextWarning: {
    color: C.primary,
  },
  statusTextOff: {
    color: C.mutedSoft,
  },
  deleteBtn: {
    minWidth: 34,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  deleteBtnPressed: {
    opacity: 0.55,
  },
  ctaWrap: {
    marginTop: 'auto',
    paddingTop: 22,
  },
  stateCard: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 248, 242, 0.94)',
    borderRadius: R.card,
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(140, 64, 16, 0.15)',
    shadowColor: C.saffron,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: C.sand,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 22,
    lineHeight: 29,
    fontWeight: '700',
    color: C.ink,
    textAlign: 'center',
  },
  stateText: {
    fontSize: 14.5,
    color: C.muted,
    textAlign: 'center',
    lineHeight: 21,
  },
  errorCard: {
    gap: 12,
    backgroundColor: 'rgba(255, 244, 236, 0.95)',
    borderRadius: R.card,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.2,
    borderColor: 'rgba(168, 71, 12, 0.25)',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: '600',
    color: C.ink,
    lineHeight: 20,
  },
});
