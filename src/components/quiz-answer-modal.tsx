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
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Lightbulb,
  Sparkles,
  X,
} from 'lucide-react-native';

import { AruMascot } from '@/components/aru-mascot';
import { C } from '@/constants/ritual-theme';
import { Copy, useCopy } from '@/features/quiz/ui';

export interface QuizAnswerModalProps {
  visible: boolean;
  correct: boolean;
  timedOut: boolean;
  correctAnswerLabel: string;
  explanation: string;
  isSaved: boolean;
  isLastQuestion: boolean;
  busy: boolean;
  onSave: () => void;
  onNext: () => void;
  onDismiss: () => void;
}

type BurstSpec = {
  id: number;
  dx: number;
  dy: number;
  size: number;
  delay: number;
  color: string;
  kind: 'star' | 'dot' | 'petal';
};

const BURST_COLORS = ['#E56B27', '#F4B942', '#FFB300', '#F88448', '#A8470C', '#FFD580'];

function CelebrationBurstParticle({ spec }: { spec: BurstSpec }) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.3);
  const rotate = useSharedValue(0);

  useEffect(() => {
    tx.value = 0;
    ty.value = 0;
    opacity.value = 0;
    scale.value = 0.3;
    rotate.value = 0;

    const dur = 1150;
    tx.value = withDelay(
      spec.delay,
      withTiming(spec.dx, { duration: dur, easing: Easing.out(Easing.cubic) })
    );
    ty.value = withDelay(
      spec.delay,
      withTiming(spec.dy, { duration: dur, easing: Easing.out(Easing.cubic) })
    );
    opacity.value = withDelay(
      spec.delay,
      withSequence(
        withTiming(1, { duration: 160 }),
        withTiming(0.9, { duration: 500 }),
        withTiming(0, { duration: 490 })
      )
    );
    scale.value = withDelay(
      spec.delay,
      withSequence(
        withSpring(1.1, { damping: 10, stiffness: 200 }),
        withTiming(0.45, { duration: 600 })
      )
    );
    rotate.value = withDelay(
      spec.delay,
      withTiming(spec.id % 2 === 0 ? 180 : -180, { duration: dur })
    );
  }, [opacity, rotate, scale, spec, tx, ty]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
      { rotate: `${rotate.value}deg` },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View pointerEvents="none" style={[s.burstParticle, animStyle]}>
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
            width: spec.size * 0.52,
            height: spec.size * 0.52,
            borderRadius: spec.size,
            backgroundColor: spec.color,
          }}
        />
      )}
    </Animated.View>
  );
}

export function QuizAnswerModal({
  visible,
  correct,
  timedOut,
  correctAnswerLabel,
  explanation,
  isSaved,
  isLastQuestion,
  busy,
  onSave,
  onNext,
  onDismiss,
}: QuizAnswerModalProps) {
  const t = useCopy();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();

  const isCompact = width < 360;
  const maxCardWidth = width >= 600 ? 440 : 368;
  const maxBodyHeight = Math.min(Math.max(height * 0.28, 120), 220);

  const cardScale = useSharedValue(0.84);
  const cardOpacity = useSharedValue(0);
  const cardTranslateY = useSharedValue(24);
  const iconBounce = useSharedValue(0.6);

  const bursts = useMemo<BurstSpec[]>(() => {
    const count = 16;
    const kinds: BurstSpec['kind'][] = ['star', 'petal', 'dot', 'star'];
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;
      const dist = 74 + (i % 3) * 34;
      return {
        id: i,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist * 0.72 - 18,
        size: 11 + (i % 3) * 5,
        delay: (i % 4) * 45,
        color: BURST_COLORS[i % BURST_COLORS.length],
        kind: kinds[i % kinds.length],
      };
    });
  }, []);

  useEffect(() => {
    if (visible) {
      if (reduced) {
        cardScale.value = 1;
        cardOpacity.value = 1;
        cardTranslateY.value = 0;
        iconBounce.value = 1;
      } else {
        cardScale.value = withSpring(1, { damping: 14, stiffness: 210 });
        cardOpacity.value = withTiming(1, { duration: 200 });
        cardTranslateY.value = withSpring(0, { damping: 16, stiffness: 200 });
        iconBounce.value = withSequence(
          withDelay(70, withSpring(1.12, { damping: 8, stiffness: 240 })),
          withSpring(1, { damping: 12, stiffness: 200 })
        );
      }
    } else {
      cardScale.value = withTiming(0.88, { duration: 150 });
      cardOpacity.value = withTiming(0, { duration: 150 });
      cardTranslateY.value = withTiming(16, { duration: 150 });
      iconBounce.value = 0.6;
    }
  }, [cardOpacity, cardScale, cardTranslateY, iconBounce, reduced, visible]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [
      { translateY: cardTranslateY.value },
      { scale: cardScale.value },
    ],
  }));

  const iconAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconBounce.value }],
  }));

  const glowColor = correct ? '#F4B942' : timedOut ? '#F4B942' : '#F88448';
  const accentColor = correct ? C.primary : timedOut ? '#9A5B13' : C.saffron;
  const accentBottom = correct ? '#7A3207' : timedOut ? '#6E3F0A' : '#BA501A';
  const ringBg = correct
    ? 'rgba(244, 185, 66, 0.22)'
    : timedOut
    ? 'rgba(244, 185, 66, 0.18)'
    : 'rgba(229, 107, 39, 0.16)';
  const pillBg = correct ? '#FEF1D6' : timedOut ? '#FEF3C7' : '#FFEDE0';
  const pillBorder = correct
    ? 'rgba(229, 107, 39, 0.28)'
    : timedOut
    ? 'rgba(180, 120, 20, 0.32)'
    : 'rgba(229, 107, 39, 0.3)';
  const pillTextColor = correct ? C.primary : timedOut ? C.goldDark : '#9A3412';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <View style={s.backdrop}>
        <Pressable
          accessibilityLabel={t('Review question', 'प्रश्न देखें')}
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
        />

        <Animated.View
          style={[
            s.card,
            {
              maxWidth: maxCardWidth,
              backgroundColor: '#FFF9F2',
              borderColor: correct
                ? 'rgba(244, 185, 66, 0.5)'
                : timedOut
                ? 'rgba(244, 185, 66, 0.45)'
                : 'rgba(229, 107, 39, 0.38)',
              borderBottomColor: correct
                ? 'rgba(168, 71, 12, 0.42)'
                : timedOut
                ? 'rgba(140, 94, 13, 0.42)'
                : 'rgba(168, 71, 12, 0.42)',
              paddingHorizontal: isCompact ? 18 : 22,
              paddingTop: isCompact ? 20 : 24,
              paddingBottom: isCompact ? 18 : 22,
            },
            cardAnimStyle,
          ]}
        >
          {/* Warm SVG radial glow & top accent bar */}
          <View pointerEvents="none" style={s.textureLayer}>
            <Svg width="100%" height="180" viewBox="0 0 360 180" preserveAspectRatio="xMidYMin slice">
              <Defs>
                <RadialGradient id="answerGlow" cx="50%" cy="22%" r="65%">
                  <Stop offset="0%" stopColor={glowColor} stopOpacity="0.28" />
                  <Stop offset="60%" stopColor={glowColor} stopOpacity="0.08" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </RadialGradient>
                <LinearGradient id="answerTopLine" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0%" stopColor={accentColor} stopOpacity="0" />
                  <Stop offset="50%" stopColor={accentColor} stopOpacity="0.65" />
                  <Stop offset="100%" stopColor={accentColor} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="360" height="180" fill="url(#answerGlow)" />
              <Circle
                cx="180"
                cy="42"
                r="64"
                stroke={accentColor}
                strokeOpacity="0.12"
                strokeWidth="1"
                strokeDasharray="4 6"
                fill="none"
              />
              <Rect x="28" y="0" width="304" height="3.5" rx="2" fill="url(#answerTopLine)" />
            </Svg>
          </View>

          {/* Dismiss X button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Review question', 'प्रश्न देखें')}
            onPress={onDismiss}
            style={({ pressed }) => [s.closeBtn, pressed && { opacity: 0.7 }]}
          >
            <X size={18} color={C.inkSoft} />
          </Pressable>

          {/* Hero Badge + Optional Sparkle Burst / Mascot */}
          <View style={s.heroWrap}>
            {visible && correct && !reduced && (
              <View pointerEvents="none" style={s.burstOrigin}>
                {bursts.map(spec => (
                  <CelebrationBurstParticle key={spec.id} spec={spec} />
                ))}
              </View>
            )}

            {correct && !reduced ? (
              <View style={s.mascotWrap}>
                <AruMascot clip="streak_celebration" size={86} interactive={false} />
              </View>
            ) : (
              <Animated.View
                style={[
                  s.iconOuterRing,
                  { backgroundColor: ringBg },
                  iconAnimStyle,
                ]}
              >
                <View style={[s.iconInnerCircle, { backgroundColor: accentColor }]}>
                  {correct ? (
                    <CheckCircle2 size={30} color="#FFFFFF" strokeWidth={2.5} />
                  ) : timedOut ? (
                    <Clock size={28} color="#FFFFFF" strokeWidth={2.4} />
                  ) : (
                    <Lightbulb size={28} color="#FFFFFF" strokeWidth={2.3} />
                  )}
                </View>
              </Animated.View>
            )}
          </View>

          {/* Status Pill */}
          <View style={[s.statusPill, { backgroundColor: pillBg, borderColor: pillBorder }]}>
            {correct ? (
              <Sparkles size={12} color={pillTextColor} />
            ) : timedOut ? (
              <Clock size={12} color={pillTextColor} />
            ) : (
              <Lightbulb size={12} color={pillTextColor} />
            )}
            <Copy small style={[s.statusPillText, { color: pillTextColor }]}>
              {correct
                ? t('BRILLIANT ANSWER', 'शानदार उत्तर')
                : timedOut
                ? t('TIME IS UP', 'समय समाप्त')
                : t('KEEP LEARNING', 'सीखते रहें')}
            </Copy>
          </View>

          {/* Headline */}
          <Copy
            serif
            title
            style={[
              s.title,
              { color: correct ? C.primary : C.ink },
              isCompact && { fontSize: 21 },
            ]}
          >
            {correct
              ? t('Awesome! You got it!', 'वाह! बिल्कुल सही!')
              : timedOut
              ? t('Time ran out!', 'समय समाप्त हो गया!')
              : t('Good try! Let’s learn', 'अच्छा प्रयास! आइए समझें')}
          </Copy>

          {/* Correct answer highlight box (shown when incorrect or timed out) */}
          {!correct && (
            <View style={s.correctAnswerBox}>
              <CheckCircle2 size={16} color={C.green} style={{ flexShrink: 0 }} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Copy small style={s.correctAnswerLabel}>
                  {t('Correct answer', 'सही उत्तर')}
                </Copy>
                <Copy style={s.correctAnswerText}>{correctAnswerLabel}</Copy>
              </View>
            </View>
          )}

          {/* Scrollable Explanation */}
          <ScrollView
            style={[s.explanationScroll, { maxHeight: maxBodyHeight }]}
            contentContainerStyle={s.explanationContent}
            showsVerticalScrollIndicator={false}
          >
            <Copy style={s.explanationText}>{explanation}</Copy>
          </ScrollView>

          {/* Action Row */}
          <View style={s.actionsRow}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onSave}
              style={({ pressed }) => [
                s.saveBtn,
                isSaved && s.saveBtnSaved,
                busy && { opacity: 0.55 },
                pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
              ]}
            >
              <Bookmark
                size={16}
                color={isSaved ? C.primary : C.inkSoft}
                fill={isSaved ? C.primary : 'none'}
              />
              <Copy
                small
                style={[s.saveBtnText, isSaved && { color: C.primary }]}
              >
                {isSaved ? t('Saved ✓', 'सहेजा ✓') : t('Save', 'सहेजें')}
              </Copy>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onNext}
              style={({ pressed }) => [
                s.nextBtn,
                {
                  backgroundColor: accentColor,
                  borderBottomColor: accentBottom,
                  shadowColor: accentColor,
                },
                busy && { opacity: 0.55 },
                pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
              ]}
            >
              <Copy style={s.nextBtnText}>
                {isLastQuestion
                  ? t('See results →', 'परिणाम देखें →')
                  : t('Next question →', 'अगला प्रश्न →')}
              </Copy>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 14, 10, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  card: {
    width: '100%',
    borderRadius: 28,
    alignItems: 'center',
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    shadowColor: '#3B1D0A',
    shadowOpacity: 0.28,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  textureLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 180,
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(210, 190, 175, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  heroWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 82,
    marginBottom: 8,
    position: 'relative',
  },
  burstOrigin: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  burstParticle: {
    position: 'absolute',
  },
  mascotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconOuterRing: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconInnerCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.24,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 8,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 10,
  },
  correctAnswerBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EDF6EE',
    borderWidth: 1,
    borderColor: 'rgba(94, 158, 104, 0.35)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  correctAnswerLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: C.greenDark,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  correctAnswerText: {
    fontSize: 15,
    fontWeight: '800',
    color: C.greenDark,
  },
  explanationScroll: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(222, 192, 180, 0.65)',
    marginBottom: 16,
  },
  explanationContent: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  explanationText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: C.ink,
    textAlign: 'center',
    fontWeight: '500',
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  saveBtn: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(215, 195, 180, 0.9)',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(180, 150, 130, 0.45)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveBtnSaved: {
    backgroundColor: '#FFF5EB',
    borderColor: C.saffron,
    borderBottomColor: '#BA501A',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: C.inkSoft,
  },
  nextBtn: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.4)',
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  nextBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
});
