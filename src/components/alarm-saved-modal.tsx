import React, { useEffect, useMemo } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { BellRing, Calendar, CheckCircle2, Music, Sun } from 'lucide-react-native';

import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';

export interface AlarmSavedModalProps {
  visible: boolean;
  isFirstTime: boolean;
  timeLabel: string;
  daysLabel: string;
  toneLabel: string;
  fullScreenIntentReady: boolean;
  onClose: () => void;
}

type SparkleSpec = {
  id: number;
  xRatio: number;
  size: number;
  delay: number;
  duration: number;
  sway: number;
  kind: 'star' | 'dot' | 'petal';
  color: string;
};

const SPARKLE_COLORS = ['#FFD54F', '#FFB300', '#FF8F00', '#FFE082', '#F57C00', '#FFF8E1'];

function RainingSparkle({
  spec,
  screenWidth,
  screenHeight,
}: {
  spec: SparkleSpec;
  screenWidth: number;
  screenHeight: number;
}) {
  const startX = spec.xRatio * screenWidth;
  const translateY = useSharedValue(-50);
  const translateX = useSharedValue(startX);
  const opacity = useSharedValue(0);
  const rotate = useSharedValue(0);
  const scale = useSharedValue(0.8);

  useEffect(() => {
    translateY.value = -50;
    translateX.value = startX;
    opacity.value = 0;
    rotate.value = 0;

    translateY.value = withDelay(
      spec.delay,
      withRepeat(
        withTiming(screenHeight + 60, {
          duration: spec.duration,
          easing: Easing.linear,
        }),
        -1,
        false
      )
    );

    translateX.value = withDelay(
      spec.delay,
      withRepeat(
        withSequence(
          withTiming(startX + spec.sway, {
            duration: spec.duration * 0.5,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(startX - spec.sway, {
            duration: spec.duration * 0.5,
            easing: Easing.inOut(Easing.sin),
          })
        ),
        -1,
        true
      )
    );

    opacity.value = withDelay(
      spec.delay,
      withRepeat(
        withSequence(
          withTiming(0.95, { duration: spec.duration * 0.12 }),
          withTiming(0.85, { duration: spec.duration * 0.7 }),
          withTiming(0, { duration: spec.duration * 0.18 })
        ),
        -1,
        false
      )
    );

    rotate.value = withDelay(
      spec.delay,
      withRepeat(
        withTiming(spec.id % 2 === 0 ? 360 : -360, {
          duration: spec.duration,
          easing: Easing.linear,
        }),
        -1,
        false
      )
    );

    scale.value = withDelay(
      spec.delay,
      withRepeat(
        withSequence(
          withTiming(1.15, { duration: 600, easing: Easing.inOut(Easing.quad) }),
          withTiming(0.75, { duration: 600, easing: Easing.inOut(Easing.quad) })
        ),
        -1,
        true
      )
    );
  }, [opacity, rotate, scale, screenHeight, spec, startX, translateX, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { rotate: `${rotate.value}deg` },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View pointerEvents="none" style={[s.sparkleParticle, animStyle]}>
      {spec.kind === 'star' ? (
        <Svg width={spec.size} height={spec.size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 1.5 L14.4 9.6 L22.5 12 L14.4 14.4 L12 22.5 L9.6 14.4 L1.5 12 L9.6 9.6 Z"
            fill={spec.color}
          />
        </Svg>
      ) : spec.kind === 'petal' ? (
        <Svg width={spec.size} height={spec.size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 2 C15.5 7 18.5 12 12 22 C5.5 12 8.5 7 12 2 Z"
            fill={spec.color}
          />
        </Svg>
      ) : (
        <View
          style={{
            width: spec.size * 0.55,
            height: spec.size * 0.55,
            borderRadius: spec.size,
            backgroundColor: spec.color,
          }}
        />
      )}
    </Animated.View>
  );
}

export function AlarmSavedModal({
  visible,
  isFirstTime,
  timeLabel,
  daysLabel,
  toneLabel,
  fullScreenIntentReady,
  onClose,
}: AlarmSavedModalProps) {
  const { t: translate } = useLanguage();
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();

  const isCompact = width < 360;
  const cardMaxWidth = width >= 600 ? 420 : 356;

  const cardScale = useSharedValue(0.86);
  const cardOpacity = useSharedValue(0);
  const badgePulse = useSharedValue(1);

  const sparkles = useMemo<SparkleSpec[]>(() => {
    const count = 28;
    return Array.from({ length: count }, (_, i) => {
      const kinds: SparkleSpec['kind'][] = ['star', 'dot', 'petal', 'star'];
      return {
        id: i,
        xRatio: ((i * 37 + 11) % 96 + 2) / 100,
        size: 12 + (i % 4) * 5,
        delay: (i % 9) * 260,
        duration: 2400 + (i % 5) * 420,
        sway: 14 + (i % 3) * 10,
        kind: kinds[i % kinds.length],
        color: SPARKLE_COLORS[i % SPARKLE_COLORS.length],
      };
    });
  }, []);

  useEffect(() => {
    if (visible) {
      cardScale.value = reducedMotion
        ? 1
        : withSpring(1, { damping: 14, stiffness: 190 });
      cardOpacity.value = withTiming(1, { duration: reducedMotion ? 100 : 240 });

      if (!reducedMotion && isFirstTime) {
        badgePulse.value = withRepeat(
          withSequence(
            withTiming(1.08, { duration: 900, easing: Easing.inOut(Easing.sin) }),
            withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) })
          ),
          -1,
          true
        );
      } else {
        badgePulse.value = 1;
      }
    } else {
      cardScale.value = withTiming(0.86, { duration: 180 });
      cardOpacity.value = withTiming(0, { duration: 180 });
      badgePulse.value = 1;
    }
  }, [badgePulse, cardOpacity, cardScale, isFirstTime, reducedMotion, visible]);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
    opacity: cardOpacity.value,
  }));

  const animatedBadgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgePulse.value }],
  }));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={s.backdrop}>
        {/* Top-to-bottom raining sparkles for first-time alarm setup */}
        {visible &&
          isFirstTime &&
          !reducedMotion &&
          sparkles.map((spec) => (
            <RainingSparkle
              key={spec.id}
              spec={spec}
              screenWidth={width}
              screenHeight={height}
            />
          ))}

        {/* Sacred Textured Card */}
        <Animated.View
          style={[
            s.card,
            isFirstTime && s.cardFirstTime,
            {
              maxWidth: cardMaxWidth,
              maxHeight: Math.round(height * 0.88),
            },
            animatedCardStyle,
          ]}
        >
          {/* Decorative SVG warm glow & sacred geometry texture */}
          <View pointerEvents="none" style={s.textureLayer}>
            <Svg width="100%" height="200" viewBox="0 0 360 200" preserveAspectRatio="xMidYMin slice">
              <Defs>
                <RadialGradient id="sacredGlow" cx="50%" cy="18%" r="65%">
                  <Stop offset="0%" stopColor={isFirstTime ? '#FFD54F' : '#FFCC80'} stopOpacity="0.38" />
                  <Stop offset="55%" stopColor="#FFE0B2" stopOpacity="0.14" />
                  <Stop offset="100%" stopColor="#FFFBF5" stopOpacity="0" />
                </RadialGradient>
                <LinearGradient id="topGoldLine" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0%" stopColor="#FFB74D" stopOpacity="0" />
                  <Stop offset="50%" stopColor="#F57C00" stopOpacity="0.45" />
                  <Stop offset="100%" stopColor="#FFB74D" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="360" height="200" fill="url(#sacredGlow)" />
              <Circle
                cx="180"
                cy="34"
                r="68"
                stroke="#F59E0B"
                strokeOpacity="0.14"
                strokeWidth="1"
                strokeDasharray="4 5"
                fill="none"
              />
              <Circle
                cx="180"
                cy="34"
                r="96"
                stroke="#EA580C"
                strokeOpacity="0.09"
                strokeWidth="1"
                strokeDasharray="2 6"
                fill="none"
              />
              <Rect x="24" y="0" width="312" height="3" rx="1.5" fill="url(#topGoldLine)" />
            </Svg>
          </View>

          <ScrollView
            style={s.cardScroll}
            contentContainerStyle={[
              s.cardScrollContent,
              {
                paddingHorizontal: isCompact ? 18 : 24,
                paddingVertical: isCompact ? 22 : 26,
              },
            ]}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
          {/* Celebratory Icon Halo */}
          <Animated.View style={[s.iconOuterRing, isFirstTime && s.iconOuterRingGold, animatedBadgeStyle]}>
            <View style={[s.iconInnerCircle, isFirstTime ? s.iconInnerFirstTime : s.iconInnerRegular]}>
              {isFirstTime ? (
                <Sun size={30} color="#FFFFFF" strokeWidth={2.2} />
              ) : (
                <BellRing size={28} color="#FFFFFF" strokeWidth={2.2} />
              )}
            </View>
          </Animated.View>

          {/* First-time Congratulations Pill */}
          {isFirstTime && (
            <View style={s.firstTimePill}>
              <Sun size={13} color={C.goldDark} style={{ flexShrink: 0 }} />
              <TextR style={s.firstTimePillText}>
                {translate('FIRST SACRED ALARM')}
              </TextR>
            </View>
          )}

          {/* Title & Subtitle */}
          <TextR style={[s.title, isCompact && s.titleCompact]}>
            {isFirstTime ? translate('Congratulations!') : translate('Alarm scheduled')}
          </TextR>
          <TextR style={s.subtitle}>
            {isFirstTime
              ? translate('Your sacred morning alarm is set. May every dawn begin with peace and purpose.')
              : translate('Your morning ritual schedule is updated and ready.')}
          </TextR>

          {/* Textured Schedule Summary Plaque */}
          <View style={s.summaryPlaque}>
            <View style={s.timeRow}>
              <TextR style={[s.timeText, isCompact && s.timeTextCompact]}>{timeLabel}</TextR>
              <View style={s.readyBadge}>
                <CheckCircle2 size={13} color={C.greenDark} style={{ flexShrink: 0 }} />
                <TextR style={s.readyBadgeText}>{translate('Active')}</TextR>
              </View>
            </View>

            <View style={s.metaDivider} />

            <View style={s.metaRow}>
              <Calendar size={15} color={C.primary} style={{ flexShrink: 0 }} />
              <TextR style={s.metaText}>{daysLabel}</TextR>
            </View>
            <View style={s.metaRow}>
              <Music size={15} color={C.primary} style={{ flexShrink: 0 }} />
              <TextR style={s.metaText} numberOfLines={2}>
                {toneLabel}
              </TextR>
            </View>
          </View>

          {/* Optional Full-screen intent notice */}
          {!fullScreenIntentReady && (
            <View style={s.noticeBox}>
              <TextR style={s.noticeText}>
                {translate('Full-screen access is off. Use the alarm notification to open or stop it.')}
              </TextR>
            </View>
          )}

          {/* Primary CTA */}
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [s.doneBtn, pressed && s.doneBtnPressed]}
          >
            <TextR style={s.doneBtnText}>
              {isFirstTime ? translate('Begin my mornings') : translate('Done')}
            </TextR>
          </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 14, 10, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  sparkleParticle: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 1,
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFBF5',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderBottomColor: 'rgba(217, 119, 6, 0.35)',
    borderBottomWidth: 3,
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.28,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
    overflow: 'hidden',
    zIndex: 2,
  },
  cardScroll: {
    width: '100%',
  },
  cardScrollContent: {
    alignItems: 'center',
  },
  cardFirstTime: {
    borderColor: 'rgba(244, 185, 66, 0.65)',
    borderBottomColor: 'rgba(217, 119, 6, 0.55)',
  },
  textureLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  iconOuterRing: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: 'rgba(229, 107, 39, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  iconOuterRingGold: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderWidth: 1.5,
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  iconInnerCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#BA501A',
    shadowOpacity: 0.32,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  iconInnerFirstTime: {
    backgroundColor: '#F59E0B',
  },
  iconInnerRegular: {
    backgroundColor: C.saffron,
  },
  firstTimePill: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    gap: 5,
    backgroundColor: 'rgba(254, 243, 199, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 10,
  },
  firstTimePillText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: C.goldDark,
    flexShrink: 1,
    textAlign: 'center',
  },
  title: {
    fontSize: 24,
    lineHeight: 31,
    fontWeight: '800',
    color: C.ink,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  titleCompact: {
    fontSize: 21,
    lineHeight: 28,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: C.inkSoft,
    textAlign: 'center',
    marginTop: 6,
    fontWeight: '500',
    paddingHorizontal: 4,
  },
  summaryPlaque: {
    width: '100%',
    backgroundColor: 'rgba(255, 246, 235, 0.95)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(229, 107, 39, 0.2)',
    padding: 14,
    marginTop: 18,
    gap: 8,
  },
  timeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timeText: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    color: C.ink,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  timeTextCompact: {
    fontSize: 21,
    lineHeight: 27,
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  readyBadgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
    color: C.greenDark,
  },
  metaDivider: {
    height: 1,
    backgroundColor: 'rgba(180, 130, 90, 0.16)',
    marginVertical: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: C.inkSoft,
  },
  noticeBox: {
    width: '100%',
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 12,
  },
  noticeText: {
    fontSize: 12.5,
    lineHeight: 17,
    color: '#92400E',
    fontWeight: '600',
    textAlign: 'center',
  },
  doneBtn: {
    width: '100%',
    minHeight: 52,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 26,
    backgroundColor: C.saffron,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.45)',
    borderBottomWidth: 3,
    borderBottomColor: '#BA501A',
    shadowColor: '#BA501A',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  doneBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  doneBtnText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
    textAlign: 'center',
    flexShrink: 1,
  },
});
