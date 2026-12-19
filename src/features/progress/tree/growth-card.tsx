import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from 'expo-router/react-navigation';
import { Award, Check, ChevronRight, Flame, Leaf, RotateCcw, Sprout, Trophy } from 'lucide-react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { SacredLotusCoin } from '@/components/sacred-lotus-coin';
import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';
import { dayKey } from '../model';
import { useProgress } from '../provider';
import { useTreeSession } from './session';
import { TreeRecovery } from './recovery';
import { useAlarmPresentation } from '@/navigation/alarm-presentation';
import { treeAsset } from './assets';
import { TreeScene } from './scene';
import { useTreeEnvironment } from './use-motion';
import { growthStage } from './model';

export type GrowthHomeStats = {
  balance: number;
  currentStreak: number;
  bestStreak: number;
  completedDays: number;
  onPressProgress: () => void;
};

type GrowthCardProps = {
  streak: number; cycle?: number; screen?: 'home' | 'progress'; completed?: boolean; count?: number; compact?: boolean;
  reducedMotion?: boolean; simulateFailure?: boolean; homeStats?: GrowthHomeStats;
};

function stageBadgeKey(streak: number) {
  if (streak === 0) return 'Seed Stage' as const;
  if (streak <= 3) return 'First Sprout' as const;
  if (streak < 14) return 'Young Sapling' as const;
  if (streak < 30) return 'Growing Tree' as const;
  return 'Sacred Tree' as const;
}

export function GrowthCard({ streak: rawLevel, cycle = 1, screen, completed = false, count = 0, compact = false, reducedMotion = false, simulateFailure = false, homeStats }: GrowthCardProps) {
  const streak = growthStage(rawLevel);
  const { t, formatNumber } = useLanguage();
  const { width, fontScale } = useWindowDimensions();
  const useTwoColStats = width < 340 || fontScale >= 1.25;
  const [replay, setReplay] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stop = useCallback(() => setPlaying(false), [setPlaying]);
  const focused = useIsFocused();
  const { active, reduced, motionReady } = useTreeEnvironment();
  const session = useTreeSession();
  const { progress, ready, pendingGrowth, error, clockWarning } = useProgress();
  const alarm = useAlarmPresentation();
  const [mode, setMode] = useState<'entry' | 'replay' | 'recovery'>('entry');
  const [recovery, setRecovery] = useState<{ from: number; to: number; rollover: boolean } | null>(null);
  const attempted = useRef('');
  useEffect(() => {
    if (focused && active && !alarm.active && !pendingGrowth && !reduced && !reducedMotion) return;
    const timer = setTimeout(() => { setPlaying(false); setRecovery(null); }, 0);
    return () => clearTimeout(timer);
  }, [focused, active, alarm.active, pendingGrowth, reduced, reducedMotion]);
  useEffect(() => {
    if (!screen || !focused || !active || !ready || !motionReady || alarm.active || error || clockWarning || !progress || progress.lastObserved !== dayKey(new Date(), progress.timezone)) return;
    const identity = `${session.revision}:${progress.tree.revision}:${screen}`;
    if (attempted.current === identity) return;
    attempted.current = identity;
    let cancelled = false;
    const visit = session.claim(screen);
    const x = progress.tree.transition;
    void (async () => {
      const recovered = x && await session.claimTransition(progress.createdAt, x.revision);
      if (cancelled || pendingGrowth) return;
      if (recovered && x && x.kind !== 'growth' && !reduced && !reducedMotion) {
        setMode('recovery'); setRecovery({ from: x.from, to: x.to, rollover: x.kind === 'rollover' }); setPlaying(true);
      } else if (visit && !reduced && !reducedMotion) { setMode('entry'); setReplay(n => n + 1); setPlaying(true); }
    })();
    return () => { cancelled = true; };
  }, [screen, focused, active, ready, motionReady, alarm.active, error, clockWarning, progress, session, pendingGrowth, reduced, reducedMotion]);
  const hasGrowthVideo = !!treeAsset(streak).video;
  const canReplay = (compact ? (hasGrowthVideo || streak === 0) : hasGrowthVideo) && !reduced && !reducedMotion;
  const isPlaying = playing && focused && active && !alarm.active && !pendingGrowth && !reduced && !reducedMotion;
  const title = t(streak === 0 ? 'A new beginning' : streak === 1 ? 'Your first leaf.' : streak <= 3 ? 'Your first leaves' : streak < 14 ? 'Taking root' : streak < 30 ? 'Growing stronger' : 'Rooted in practice');
  const stageLabel = t(stageBadgeKey(streak));
  const triggerReplay = () => {
    setMode('replay');
    setRecovery(null);
    setReplay(n => n + 1);
    setPlaying(true);
  };

  if (compact) {
    return (
      <View style={s.compactRoot}>
        {/* Sacred Tree Sanctuary Viewport */}
        <View style={s.compactViewport}>
          <View style={s.floatingTopRow} pointerEvents="none">
            {/* Floating Level Tag */}
            <View style={s.floatingTag}>
              <Leaf size={12} color={C.saffron} />
              <TextR style={s.floatingTagText}>
                {t('Tree {count}', { count: formatNumber(cycle) })} · {t('Level {count} of 30', { count: formatNumber(streak) })}
              </TextR>
            </View>

            {/* Floating Completed Badge */}
            {completed && (
              <View style={s.floatingDoneBadge}>
                <Check size={11} color="#92400E" strokeWidth={2.8} />
                <TextR style={s.floatingDoneText}>{t('Today’s growth is complete')}</TextR>
              </View>
            )}
          </View>

          {recovery && isPlaying ? (
            <TreeRecovery {...recovery} onEnd={stop} />
          ) : (
            <TreeScene
              key={`${streak}:${replay}`}
              streak={streak}
              play={isPlaying}
              recap={mode !== 'entry'}
              priority={mode === 'entry' ? 2 : 1}
              reducedMotion={reducedMotion}
              simulateFailure={simulateFailure}
              onEnd={stop}
              onError={stop}
            />
          )}
        </View>

        {progress?.tree.transition?.kind === 'rollover' && (
          <TextR style={s.caption}>{t('A new tree begins')}</TextR>
        )}

        {/* Compact Footer: Status & Replay */}
        <View style={s.compactFooterRow}>
          <View style={s.compactStatusGroup}>
            {completed && (
              <View style={s.statusCheck}>
                <Check size={12} color="#92400E" strokeWidth={2.8} />
              </View>
            )}
            <TextR style={[s.caption, completed && s.completeCaption]}>
              {t(
                completed
                  ? 'Today’s growth is complete'
                  : count === 1
                    ? 'One more practice to grow'
                    : 'Complete both to grow your tree'
              )}
            </TextR>
          </View>

          {canReplay && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(isPlaying ? 'Playing growth' : 'Replay growth')}
              accessibilityState={{ disabled: isPlaying, busy: isPlaying }}
              disabled={isPlaying}
              onPress={triggerReplay}
              style={({ pressed }) => [
                s.compactReplayBtn,
                pressed && { opacity: 0.75 },
                isPlaying && s.replayActive,
              ]}
            >
              <RotateCcw size={13} color={C.primary} />
              <TextR style={s.compactReplayText}>
                {t(isPlaying ? 'Playing growth' : 'Replay growth')}
              </TextR>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  const cardBody = (
    <>
      {/* Soft top sunlit ambience confined to the header so TreeScene edge blending stays exact */}
      <View style={s.headerAmbience} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="growthCardAmbience" cx="25%" cy="18%" r="75%">
              <Stop offset="0%" stopColor="#FEE4C3" stopOpacity="0.35" />
              <Stop offset="55%" stopColor="#FFF2DE" stopOpacity="0.12" />
              <Stop offset="100%" stopColor="#FFF9F2" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#growthCardAmbience)" />
        </Svg>
      </View>

      <View style={s.heading}>
        <View style={s.headerTitleGroup}>
          <View style={s.goalIconCircle}>
            <Leaf size={18} color={C.saffron} />
          </View>
          <View style={s.headingText}>
            <TextR style={s.kicker}>{t('Your daily growth').toUpperCase()}</TextR>
            <TextR style={s.title}>{title}</TextR>
          </View>
        </View>
        <View style={s.badgePill}>
          <View style={s.badgeIconWrap}>
            <Sprout size={13} color="#8C5E0D" />
          </View>
          <TextR style={s.badgeText}>
            {t('Level {count} of 30', { count: formatNumber(streak) })}
          </TextR>
        </View>
      </View>

      <View style={s.viewportWrapper}>
        <View style={s.floatingTopRow} pointerEvents="none">
          <View style={s.floatingTag}>
            <Leaf size={11} color={C.saffron} />
            <TextR style={s.floatingTagText}>
              {t('Tree {count}', { count: formatNumber(cycle) })} · {stageLabel}
            </TextR>
          </View>

          {completed && (
            <View style={s.floatingDoneBadge}>
              <Check size={11} color="#92400E" strokeWidth={2.8} />
              <TextR style={s.floatingDoneText}>{t('Completed')}</TextR>
            </View>
          )}
        </View>

        {recovery && isPlaying ? (
          <TreeRecovery {...recovery} onEnd={stop} />
        ) : (
          <TreeScene
            key={`${streak}:${replay}`}
            streak={streak}
            play={isPlaying}
            recap={mode !== 'entry'}
            priority={mode === 'entry' ? 2 : 1}
            reducedMotion={reducedMotion}
            simulateFailure={simulateFailure}
            onEnd={stop}
            onError={stop}
          />
        )}

        {canReplay && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(isPlaying ? 'Playing growth' : 'Replay growth')}
            accessibilityState={{ disabled: isPlaying, busy: isPlaying }}
            disabled={isPlaying}
            onPress={triggerReplay}
            style={({ pressed }) => [
              s.floatingReplayBtn,
              pressed && { opacity: 0.78 },
              isPlaying && s.replayActive,
            ]}
          >
            <RotateCcw size={13} color={C.primary} />
            <TextR style={s.replayText}>
              {t(isPlaying ? 'Playing growth' : 'Replay growth')}
            </TextR>
          </Pressable>
        )}
      </View>

      {progress?.tree.transition?.kind === 'rollover' && (
        <TextR style={s.caption}>{t('A new tree begins')}</TextR>
      )}

      {homeStats && (
        <View style={s.homeStatsSection}>
          <View style={[s.homeStatsRow, useTwoColStats && s.homeStatsRowTwoCol]}>
            <View style={[s.homeStatItem, useTwoColStats && s.homeStatItemTwoCol]}>
              <SacredLotusCoin size={24} />
              <TextR style={s.homeStatValue}>{formatNumber(homeStats.balance)}</TextR>
              <TextR style={s.homeStatLabel}>{t('Points')}</TextR>
            </View>
            {!useTwoColStats && <View style={s.homeStatDivider} />}
            <View style={[s.homeStatItem, useTwoColStats && s.homeStatItemTwoCol]}>
              <View style={[s.homeStatIconCircle, { backgroundColor: '#FFEAD9' }]}>
                <Flame size={13} color={C.saffron} fill={homeStats.currentStreak > 0 ? C.saffron : 'none'} />
              </View>
              <TextR style={s.homeStatValue}>{formatNumber(homeStats.currentStreak)}d</TextR>
              <TextR style={s.homeStatLabel}>{t('Current streak')}</TextR>
            </View>
            {!useTwoColStats && <View style={s.homeStatDivider} />}
            <View style={[s.homeStatItem, useTwoColStats && s.homeStatItemTwoCol]}>
              <View style={[s.homeStatIconCircle, { backgroundColor: '#FEF3C7' }]}>
                <Trophy size={13} color="#B45309" />
              </View>
              <TextR style={s.homeStatValue}>{formatNumber(homeStats.bestStreak)}d</TextR>
              <TextR style={s.homeStatLabel}>{t('Best streak')}</TextR>
            </View>
            {!useTwoColStats && <View style={s.homeStatDivider} />}
            <View style={[s.homeStatItem, useTwoColStats && s.homeStatItemTwoCol]}>
              <View style={[s.homeStatIconCircle, { backgroundColor: '#FDE68A' }]}>
                <Award size={13} color="#92400E" />
              </View>
              <TextR style={s.homeStatValue}>{formatNumber(homeStats.completedDays)}d</TextR>
              <TextR style={s.homeStatLabel}>{t('Completed days')}</TextR>
            </View>
          </View>

          <View style={s.viewGrowthBtn}>
            <TextR style={s.viewGrowthBtnText}>{t('View Growth & Calendar')} →</TextR>
            <View style={s.viewGrowthChevron}>
              <ChevronRight size={14} color={C.saffron} />
            </View>
          </View>
        </View>
      )}
    </>
  );

  if (homeStats) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('View Growth & Calendar')}
        onPress={homeStats.onPressProgress}
        style={({ pressed }) => [
          s.card,
          pressed && { opacity: 0.96, transform: [{ scale: 0.99 }] },
        ]}
      >
        {cardBody}
      </Pressable>
    );
  }

  return <View style={s.card}>{cardBody}</View>;
}

const s = StyleSheet.create({
  compactRoot: {
    gap: 8,
  },
  compactViewport: {
    position: 'relative',
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#FFF9F2',
  },
  viewportWrapper: {
    position: 'relative',
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#FFF9F2',
  },
  floatingTopRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 6,
    zIndex: 4,
  },
  floatingTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
    maxWidth: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(229, 107, 39, 0.18)',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  floatingTagText: {
    flexShrink: 1,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.2,
  },
  floatingDoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
    maxWidth: '100%',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.3)',
    shadowColor: '#8C5E0D',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  floatingDoneText: {
    flexShrink: 1,
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '800',
    color: '#92400E',
  },
  compactFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 2,
  },
  compactStatusGroup: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compactReplayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#FFF2E6',
    borderWidth: 1,
    borderColor: 'rgba(229, 107, 39, 0.25)',
  },
  compactReplayText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.primary,
  },
  card: {
    padding: 16,
    gap: 12,
    borderRadius: 24,
    backgroundColor: '#FFF9F2',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(229, 107, 39, 0.22)',
    borderBottomWidth: 2,
    shadowColor: C.saffron,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    position: 'relative',
    overflow: 'hidden',
  },
  headerAmbience: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 82,
  },
  heading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 130,
  },
  goalIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFF2E0',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
    borderColor: 'rgba(229, 107, 39, 0.35)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(140, 64, 16, 0.25)',
    shadowColor: C.saffron,
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    flexShrink: 0,
  },
  headingText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  kicker: {
    color: C.saffron,
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 1.1,
    fontWeight: '800',
  },
  title: {
    color: C.ink,
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    maxWidth: '100%',
    backgroundColor: 'rgba(255, 248, 230, 0.95)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(244, 185, 66, 0.7)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(140, 94, 13, 0.35)',
    shadowColor: '#8C5E0D',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  badgeIconWrap: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(244, 185, 66, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  badgeText: {
    flexShrink: 1,
    color: '#633D00',
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '800',
  },
  floatingReplayBtn: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 248, 240, 0.94)',
    borderWidth: 1,
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(229, 107, 39, 0.28)',
    borderLeftColor: 'rgba(255, 255, 255, 0.9)',
    borderRightColor: 'rgba(229, 107, 39, 0.18)',
    shadowColor: '#8C4010',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
    zIndex: 4,
  },
  statusCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    flex: 1,
    color: C.muted,
    fontSize: 13.5,
    lineHeight: 19,
  },
  completeCaption: {
    color: '#92400E',
    fontWeight: '700',
  },
  replayActive: {
    opacity: 0.6,
  },
  replayText: {
    color: C.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  homeStatsSection: {
    gap: 10,
  },
  homeStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255, 243, 228, 0.72)',
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(140, 64, 16, 0.12)',
    borderLeftColor: 'rgba(255, 255, 255, 0.9)',
    borderRightColor: 'rgba(217, 119, 6, 0.1)',
  },
  homeStatsRowTwoCol: {
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 12,
    rowGap: 12,
    columnGap: 8,
  },
  homeStatItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 3,
    paddingHorizontal: 3,
    minWidth: 0,
  },
  homeStatItemTwoCol: {
    flex: 0,
    width: '48%',
    paddingHorizontal: 4,
  },
  homeStatIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeStatValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#2A1808',
  },
  homeStatLabel: {
    fontSize: 10.5,
    lineHeight: 14.5,
    fontWeight: '700',
    color: '#7A583E',
    textAlign: 'center',
    paddingHorizontal: 1,
  },
  homeStatDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(140, 64, 16, 0.12)',
  },
  viewGrowthBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#FFF8EE',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(229, 107, 39, 0.22)',
    borderLeftColor: 'rgba(255, 255, 255, 0.9)',
    borderRightColor: 'rgba(229, 107, 39, 0.14)',
  },
  viewGrowthBtnText: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '800',
    color: C.saffron,
  },
  viewGrowthChevron: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(229, 107, 39, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
