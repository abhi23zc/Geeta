import React, { useCallback, useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  StyleProp,
  ViewStyle,
  TextStyle,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  useReducedMotion,
  Easing,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import {
  ChevronLeft,
  AlertCircle,
  Check,
  Volume2,
  VolumeX,
  X,
  Flame,
} from 'lucide-react-native';
import { C } from '@/constants/ritual-theme';
import { TourHelpButton, type ScreenTourId } from '@/features/screen-tour';
import { TourScrollProvider, useScrollViewTourBridge } from '@/features/screen-tour/scroll-context';
import { useQuiz } from './provider';
import { confirmAction } from './actions';
import { useLanguage } from '@/i18n/provider';
import { quizScreenCopy } from '@/i18n/quiz-screen-copy';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function useCopy() {
  const { language } = useLanguage();
  return useCallback(
    (en: string, hi: string) => quizScreenCopy(en, hi, language),
    [language]
  );
}

export function useQuizTextScale(): number {
  const { progress } = useQuiz();
  const size = progress?.settings.textSize ?? 'standard';
  switch (size) {
    case 'large':
      return 1.18;
    case 'extra':
      return 1.35;
    default:
      return 1.0;
  }
}

export function Copy({
  children,
  title = false,
  small = false,
  serif = false,
  style,
  color,
}: {
  children: React.ReactNode;
  title?: boolean;
  small?: boolean;
  serif?: boolean;
  style?: StyleProp<TextStyle>;
  color?: string;
}) {
  const { language } = useLanguage();
  const scale = useQuizTextScale();
  const flat = StyleSheet.flatten(style) || {};
  const baseSize = flat.fontSize ?? (title ? 20 : small ? 13 : 16);
  const size = Math.round(baseSize * scale);
  const isHindi = language === 'hi';
  const minLineHeight = Math.round(baseSize * (title ? 1.38 : 1.45));
  const baseLineHeight = flat.lineHeight ? Math.max(flat.lineHeight, minLineHeight) : minLineHeight;
  const lineHeight = Math.round(baseLineHeight * scale);

  return (
    <Text
      accessibilityRole={title ? 'header' : undefined}
      style={[
        styles.textBase,
        {
          fontWeight: title ? '800' : small ? '500' : '600',
          color: color ?? (title ? C.ink : small ? C.muted : C.inkSoft),
          fontFamily: !isHindi && serif ? (Platform.OS === 'ios' ? 'Georgia' : 'serif') : undefined,
        },
        style,
        {
          fontSize: size,
          lineHeight,
        },
        isHindi && {
          fontFamily: undefined,
          includeFontPadding: true,
          letterSpacing: 0,
        },
      ]}
    >
      {children}
    </Text>
  );
}

export function Panel({
  children,
  style,
  glow = false,
  gold = false,
  emerald = false,
}: React.PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  glow?: boolean;
  gold?: boolean;
  emerald?: boolean;
}>) {
  return (
    <View
      style={[
        styles.panel,
        gold && styles.panelGold,
        emerald && styles.panelEmerald,
        glow && styles.panelGlow,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  selected = false,
  disabled = false,
  primary = false,
  readOnly = false,
  radio = false,
  compact = false,
  numberOfLines,
  variant = 'default',
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  primary?: boolean;
  readOnly?: boolean;
  radio?: boolean;
  compact?: boolean;
  numberOfLines?: number;
  variant?: 'default' | 'primary' | 'secondary' | 'outline' | 'danger';
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { language } = useLanguage();
  const scale = useQuizTextScale();
  const pressed = useSharedValue(0);
  const reduced = useReducedMotion();
  const isHindi = language === 'hi';

  const isPrimary = primary || variant === 'primary';
  const isOutline = variant === 'outline';
  const isDanger = variant === 'danger';

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: reduced ? 1 : 1 - pressed.value * 0.02 },
      { translateY: reduced ? 0 : pressed.value * 1.5 },
    ],
  }));

  return (
    <AnimatedPressable
      accessibilityRole={radio ? 'radio' : 'button'}
      accessibilityState={{
        disabled: disabled || readOnly,
        selected,
        ...(radio ? { checked: selected } : {}),
      }}
      disabled={disabled || readOnly}
      onPress={onPress}
      onPressIn={() => {
        pressed.value = withTiming(1, { duration: 80 });
      }}
      onPressOut={() => {
        pressed.value = withTiming(0, { duration: 120 });
      }}
      style={[
        styles.button,
        compact && styles.buttonCompact,
        isPrimary && styles.buttonPrimary,
        selected && !isPrimary && styles.buttonSelected,
        isOutline && styles.buttonOutline,
        isDanger && styles.buttonDanger,
        ((disabled && !readOnly) || (disabled && isPrimary)) && { opacity: 0.55 },
        animStyle,
        style,
      ]}
    >
      <View style={styles.buttonContentRow}>
        {icon && <View style={styles.buttonIconWrap}>{icon}</View>}
        <Text
          numberOfLines={numberOfLines}
          adjustsFontSizeToFit={numberOfLines === 1}
          minimumFontScale={0.82}
            style={[
              styles.buttonText,
              isPrimary && styles.buttonTextPrimary,
              selected && !isPrimary && styles.buttonTextSelected,
              isOutline && styles.buttonTextOutline,
              isDanger && styles.buttonTextDanger,
              {
                fontSize: Math.round(15 * scale),
                lineHeight: Math.round(15 * scale * 1.38),
              },
              isHindi && {
                includeFontPadding: true,
                letterSpacing: 0,
              },
            ]}
        >
          {label}
        </Text>
        {selected && !radio && (
          <Check
            size={Math.round(14 * Math.min(scale, 1.15))}
            color={isPrimary ? '#FFFFFF' : C.primary}
            strokeWidth={2.75}
            style={{ flexShrink: 0 }}
          />
        )}
      </View>
    </AnimatedPressable>
  );
}

export function OptionTile({
  index,
  label,
  selected,
  answered,
  isCorrect,
  isUserChoice,
  disabled,
  onPress,
}: {
  index: number;
  label: string;
  selected: boolean;
  answered: boolean;
  isCorrect?: boolean;
  isUserChoice?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { language } = useLanguage();
  const scale = useQuizTextScale();
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const letter = letters[index % letters.length];
  const pressed = useSharedValue(0);
  const reduced = useReducedMotion();
  const isHindi = language === 'hi';

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduced ? 1 : 1 - pressed.value * 0.015 }],
  }));

  const isSelected = !answered && selected;

  return (
    <AnimatedPressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => {
        pressed.value = withTiming(1, { duration: 80 });
      }}
      onPressOut={() => {
        pressed.value = withTiming(0, { duration: 120 });
      }}
      style={[
        styles.optionTile,
        isSelected && styles.optionTileSelected,
        answered && isCorrect && styles.optionTileCorrect,
        answered && isUserChoice && !isCorrect && styles.optionTileWrong,
        answered && !isCorrect && !isUserChoice && styles.optionTileDimmed,
        animStyle,
      ]}
    >
      <View
        style={[
          styles.optionLetter,
          isSelected && styles.optionLetterSelected,
          answered && isCorrect && styles.optionLetterCorrect,
          answered && isUserChoice && !isCorrect && styles.optionLetterWrong,
        ]}
      >
        {answered && isCorrect ? (
          <Check size={16} color="#FFFFFF" strokeWidth={3} />
        ) : answered && isUserChoice ? (
          <X size={16} color="#FFFFFF" strokeWidth={3} />
        ) : (
          <Text style={[styles.optionLetterText, { fontSize: Math.round(14 * Math.min(scale, 1.15)) }]}>
            {letter}
          </Text>
        )}
      </View>
      <Text
        style={[
          styles.optionText,
          isSelected && styles.optionTextSelected,
          answered && isCorrect && styles.optionTextCorrect,
          answered && isUserChoice && !isCorrect && styles.optionTextWrong,
          {
            fontSize: Math.round(15 * scale),
            lineHeight: Math.round(22 * scale),
          },
          isHindi && {
            includeFontPadding: true,
            letterSpacing: 0,
          },
        ]}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const TIMER_SIZE = 62;
const TIMER_STROKE = 5;
const TIMER_RADIUS = (TIMER_SIZE - TIMER_STROKE) / 2;
const TIMER_CIRCUMFERENCE = 2 * Math.PI * TIMER_RADIUS;
const TIMER_DOT_RADIUS = TIMER_RADIUS - 6;

export function QuizProgressBar({
  current,
  total,
  streak = 0,
  secondsLeft,
  totalSeconds = 60,
  soundMuted = false,
  onToggleSound,
}: {
  current: number;
  total: number;
  streak?: number;
  secondsLeft?: number;
  totalSeconds?: number;
  soundMuted?: boolean;
  onToggleSound?: () => void;
}) {
  const reduced = useReducedMotion();
  const progressPercent = Math.min(Math.max((current / Math.max(total, 1)) * 100, 0), 100);
  const ratio =
    secondsLeft !== undefined
      ? Math.min(Math.max(secondsLeft / Math.max(totalSeconds, 1), 0), 1)
      : 1;
  const urgent = secondsLeft !== undefined && secondsLeft <= 10;
  const warning = secondsLeft !== undefined && secondsLeft <= 20 && secondsLeft > 10;
  const ringColor = urgent ? '#DC2626' : warning ? '#D97706' : C.saffron;
  const trackColor = urgent
    ? 'rgba(220, 38, 38, 0.16)'
    : warning
    ? 'rgba(217, 119, 6, 0.16)'
    : 'rgba(229, 107, 39, 0.16)';

  const animatedOffset = useSharedValue(TIMER_CIRCUMFERENCE * (1 - ratio));
  const tickScale = useSharedValue(1);

  useEffect(() => {
    if (secondsLeft === undefined) return;
    const targetOffset = TIMER_CIRCUMFERENCE * (1 - ratio);
    animatedOffset.value = reduced
      ? targetOffset
      : withTiming(targetOffset, { duration: 850, easing: Easing.linear });

    if (!reduced && secondsLeft < totalSeconds) {
      const bump = urgent ? 1.09 : 1.035;
      tickScale.value = withSequence(
        withTiming(bump, { duration: 100, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 200, easing: Easing.inOut(Easing.quad) })
      );
    } else {
      tickScale.value = 1;
    }
  }, [animatedOffset, ratio, reduced, secondsLeft, tickScale, totalSeconds, urgent]);

  const circleAnimatedProps = useAnimatedProps(() => ({
    strokeDashoffset: animatedOffset.value,
  }));

  const ringPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: tickScale.value }],
  }));

  const center = TIMER_SIZE / 2;

  return (
    <View style={styles.progressContainer}>
      <View style={styles.progressTopRow}>
        <View style={styles.progressBarsCol}>
          <View style={styles.progressMetaRow}>
            <Text style={styles.progressStepText}>
              {current} / {total}
            </Text>
            {streak > 1 && (
              <View style={styles.streakBadge}>
                <Flame size={12} color={C.saffron} />
                <Text style={styles.streakBadgeText}>{streak}x Combo</Text>
              </View>
            )}
          </View>

          <View style={styles.progressBarTrack}>
            <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
          </View>
        </View>

        {secondsLeft !== undefined && (
          <View style={styles.timerControlsRow}>
            {onToggleSound && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={soundMuted ? 'Unmute timer sound' : 'Mute timer sound'}
                onPress={onToggleSound}
                style={({ pressed }) => [
                  styles.soundToggleBtn,
                  soundMuted && styles.soundToggleBtnMuted,
                  pressed && { opacity: 0.72, transform: [{ scale: 0.94 }] },
                ]}
              >
                {soundMuted ? (
                  <VolumeX size={15} color={C.muted} />
                ) : (
                  <Volume2 size={15} color={C.primary} />
                )}
              </Pressable>
            )}

            <Animated.View
              accessibilityLabel={`${secondsLeft} seconds remaining`}
              style={[
                styles.timerRingWrap,
                urgent && styles.timerRingWrapUrgent,
                ringPulseStyle,
              ]}
            >
              <Svg width={TIMER_SIZE} height={TIMER_SIZE} style={styles.timerSvg}>
                <Circle
                  cx={center}
                  cy={center}
                  r={TIMER_RADIUS}
                  stroke={trackColor}
                  strokeWidth={TIMER_STROKE}
                  fill={urgent ? '#FEF2F2' : '#FFFFFF'}
                />
                {/* Subtle stopwatch cardinal ticks */}
                <Circle cx={center} cy={center - TIMER_DOT_RADIUS} r={1.2} fill={trackColor} />
                <Circle cx={center + TIMER_DOT_RADIUS} cy={center} r={1.2} fill={trackColor} />
                <Circle cx={center} cy={center + TIMER_DOT_RADIUS} r={1.2} fill={trackColor} />
                <Circle cx={center - TIMER_DOT_RADIUS} cy={center} r={1.2} fill={trackColor} />
                <AnimatedCircle
                  cx={center}
                  cy={center}
                  r={TIMER_RADIUS}
                  stroke={ringColor}
                  strokeWidth={TIMER_STROKE}
                  strokeDasharray={TIMER_CIRCUMFERENCE}
                  animatedProps={circleAnimatedProps}
                  strokeLinecap="round"
                  fill="none"
                  rotation="-90"
                  origin={`${center}, ${center}`}
                />
              </Svg>
              <View style={styles.timerCenterLabel}>
                <Text
                  style={[
                    styles.timerRingText,
                    warning && styles.timerRingTextWarning,
                    urgent && styles.timerRingTextUrgent,
                  ]}
                >
                  {secondsLeft}
                </Text>
                <Text
                  style={[
                    styles.timerRingUnit,
                    warning && styles.timerRingTextWarning,
                    urgent && styles.timerRingTextUrgent,
                  ]}
                >
                  SEC
                </Text>
              </View>
            </Animated.View>
          </View>
        )}
      </View>
    </View>
  );
}

export function QuizScreen({
  title,
  subtitle,
  children,
  onBack,
  scroll = true,
  showBack = true,
  leftElement,
  rightElement,
  helpScreenId,
}: React.PropsWithChildren<{
  title: string;
  subtitle?: string;
  onBack?: () => void;
  scroll?: boolean;
  showBack?: boolean;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
  helpScreenId?: ScreenTourId;
}>) {
  const { language, text: translateText } = useLanguage();
  const isHindi = language === 'hi';
  const router = useRouter();
  const t = useCopy();
  const { busy, error, bank, progress, retry, reset } = useQuiz();
  const { scrollRef, onScroll, scrollBy } = useScrollViewTourBridge();
  const { width } = useWindowDimensions();
  const horizontalPadding = width < 360 ? 12 : width >= 768 ? 24 : 16;

  const handleBack = useCallback(() => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [onBack, router]);

  const content = (
    <View style={[styles.content, { paddingHorizontal: horizontalPadding }, !scroll && { flex: 1 }]}>
      {/* Top Header Bar */}
      <View style={styles.headerRow}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Back', 'वापस')}
            onPress={handleBack}
            disabled={busy}
            style={({ pressed }) => [
              styles.backBtn,
              pressed && styles.backBtnPressed,
            ]}
          >
            <ChevronLeft size={22} color={C.ink} strokeWidth={2.4} />
          </Pressable>
        ) : leftElement ? (
          <View style={styles.headerLeftWrap}>{leftElement}</View>
        ) : (
          <View style={{ width: 40 }} />
        )}

        <View style={styles.headerTitleWrap}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            style={[styles.headerTitle, isHindi && styles.hindiText]}
          >
            {title}
          </Text>
          {subtitle && (
            <Text
              numberOfLines={2}
              style={[styles.headerSubtitle, isHindi && styles.hindiText]}
            >
              {subtitle}
            </Text>
          )}
        </View>

        {rightElement || helpScreenId ? (
          <View style={[styles.headerRightWrap, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
            {rightElement}
            {helpScreenId ? <TourHelpButton screenId={helpScreenId} /> : null}
          </View>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {error && (
        <Panel style={styles.errorPanel}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={20} color="#BA1A1A" />
            <Text accessibilityRole="alert" style={styles.errorText}>
              {t('Quiz could not be loaded or saved.', 'क्विज़ लोड या सेव नहीं हो सकी।')}{' '}
              {translateText(error)}
            </Text>
          </View>
          {!progress && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              <Button primary label={t('Retry', 'फिर प्रयास करें')} onPress={retry} style={{ flexGrow: 1, flexBasis: 130 }} />
              <Button label={t('Reset data', 'डेटा रीसेट')} onPress={() => router.push('/quiz/settings')} style={{ flexGrow: 1, flexBasis: 130 }} />
            </View>
          )}
        </Panel>
      )}

      {busy && (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color={C.saffron} />
        </View>
      )}

      {bank && progress ? (
        children
      ) : !error ? (
        <View style={styles.initialLoading}>
          <ActivityIndicator size="large" color={C.saffron} />
          <Copy style={{ marginTop: 12 }}>{t('Preparing your sacred questions…', 'आपके प्रश्न तैयार हो रहे हैं…')}</Copy>
        </View>
      ) : helpScreenId === 'quiz-settings' ? (
        <Button
          label={t('Reset quiz data only', 'केवल क्विज़ डेटा रीसेट करें')}
          onPress={() =>
            confirmAction(
              t('Reset quiz?', 'क्विज़ रीसेट करें?'),
              t('Remove existing quiz progress?', 'पुरानी क्विज़ प्रगति हटाएं?'),
              t('Reset', 'रीसेट'),
              () => {
                void reset();
              }
            )
          }
        />
      ) : null}
    </View>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <TourScrollProvider scrollBy={scrollBy}>
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            onScroll={(e) => onScroll(e.nativeEvent.contentOffset.y)}
            scrollEventThrottle={16}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
          >
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </TourScrollProvider>
    </SafeAreaView>
  );
}

export const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  scroll: {
    flexGrow: 1,
    paddingBottom: 120, // Generous padding so content never gets covered by the bottom tab bar
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 6,
    gap: 12,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  textBase: {
    color: C.ink,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    paddingVertical: 6,
    marginBottom: 2,
  },
  headerLeftWrap: {
    minWidth: 40,
    alignItems: 'flex-start',
    flexShrink: 0,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFDF9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#F0DCCB',
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 3.5,
    borderBottomColor: '#D9B99F',
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    flexShrink: 0,
  },
  backBtnPressed: {
    borderBottomWidth: 1.5,
    transform: [{ translateY: 1.5 }, { scale: 0.96 }],
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  headerTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    color: C.ink,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  headerSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: C.muted,
    textAlign: 'center',
    marginTop: 1,
  },
  headerRightWrap: {
    minWidth: 40,
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  hindiText: {
    includeFontPadding: true,
    letterSpacing: 0,
  },
  panel: {
    backgroundColor: 'rgba(255, 252, 248, 0.96)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderBottomColor: 'rgba(190, 140, 110, 0.35)',
    borderBottomWidth: 2.5,
    borderRadius: 22,
    padding: 16,
    gap: 10,
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  panelGold: {
    backgroundColor: 'rgba(255, 249, 235, 0.98)',
    borderColor: 'rgba(244, 185, 66, 0.45)',
    borderBottomColor: 'rgba(210, 150, 40, 0.55)',
  },
  panelEmerald: {
    backgroundColor: 'rgba(240, 253, 244, 0.98)',
    borderColor: 'rgba(94, 158, 104, 0.35)',
    borderBottomColor: 'rgba(42, 92, 51, 0.5)',
  },
  panelGlow: {
    shadowColor: C.saffron,
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 5,
  },
  button: {
    minHeight: 52,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(225, 205, 190, 0.9)',
    borderBottomColor: 'rgba(180, 135, 105, 0.45)',
    borderBottomWidth: 3,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'center',
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  buttonCompact: {
    minHeight: 46,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  buttonPrimary: {
    backgroundColor: C.saffron,
    borderColor: '#F88448',
    borderBottomColor: '#BA501A',
    borderBottomWidth: 3.5,
    shadowColor: '#BA501A',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  buttonSelected: {
    backgroundColor: 'rgba(255, 244, 230, 0.98)',
    borderColor: C.saffron,
    borderWidth: 2,
  },
  buttonOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: 'rgba(180, 140, 115, 0.4)',
    borderBottomWidth: 1.5,
    shadowOpacity: 0,
    elevation: 0,
  },
  buttonDanger: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderBottomColor: '#BA1A1A',
  },
  buttonContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  buttonIconWrap: {
    marginRight: 2,
    flexShrink: 0,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
    color: C.ink,
    textAlign: 'center',
    flexShrink: 1,
  },
  buttonTextPrimary: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  buttonTextSelected: {
    color: C.primary,
    fontWeight: '800',
  },
  buttonTextOutline: {
    color: C.muted,
    fontWeight: '600',
  },
  buttonTextDanger: {
    color: '#BA1A1A',
    fontWeight: '700',
  },
  optionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1.5,
    borderColor: 'rgba(225, 205, 190, 0.85)',
    borderBottomColor: 'rgba(185, 140, 110, 0.35)',
    borderBottomWidth: 3,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  optionTileSelected: {
    backgroundColor: '#FFF6EC',
    borderColor: C.saffron,
    borderBottomColor: '#BA501A',
    borderWidth: 2,
  },
  optionTileCorrect: {
    backgroundColor: '#EDFAF0',
    borderColor: '#34A853',
    borderBottomColor: '#2A5C33',
    borderWidth: 2,
  },
  optionTileWrong: {
    backgroundColor: '#FDF2F0',
    borderColor: '#EA4335',
    borderBottomColor: '#900',
    borderWidth: 2,
  },
  optionTileDimmed: {
    opacity: 0.5,
  },
  optionLetter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(242, 223, 209, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  optionLetterSelected: {
    backgroundColor: C.saffron,
  },
  optionLetterCorrect: {
    backgroundColor: '#34A853',
  },
  optionLetterWrong: {
    backgroundColor: '#EA4335',
  },
  optionLetterText: {
    fontSize: 14,
    fontWeight: '800',
    color: C.ink,
  },
  optionText: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
    color: C.ink,
  },
  optionTextSelected: {
    color: C.primary,
    fontWeight: '700',
  },
  optionTextCorrect: {
    color: '#1B5E20',
    fontWeight: '700',
  },
  optionTextWrong: {
    color: '#900',
    fontWeight: '700',
  },
  progressContainer: {
    marginVertical: 2,
  },
  progressTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressBarsCol: {
    flex: 1,
    gap: 8,
  },
  progressBarTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(235, 215, 200, 0.65)',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
    backgroundColor: C.saffron,
  },
  progressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressStepText: {
    fontSize: 13,
    fontWeight: '800',
    color: C.inkSoft,
  },
  timerControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  soundToggleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(225, 205, 190, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  soundToggleBtnMuted: {
    backgroundColor: 'rgba(245, 240, 236, 0.9)',
    borderColor: 'rgba(210, 195, 185, 0.7)',
    shadowOpacity: 0,
    elevation: 0,
  },
  timerRingWrap: {
    width: TIMER_SIZE,
    height: TIMER_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: TIMER_SIZE / 2,
    backgroundColor: '#FFFFFF',
    shadowColor: '#8C4010',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  timerRingWrapUrgent: {
    backgroundColor: '#FEF2F2',
    shadowColor: '#DC2626',
    shadowOpacity: 0.32,
    shadowRadius: 12,
  },
  timerSvg: {
    position: 'absolute',
  },
  timerCenterLabel: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  timerRingText: {
    fontSize: 19,
    lineHeight: 20,
    fontWeight: '900',
    color: C.ink,
    fontVariant: ['tabular-nums'],
  },
  timerRingUnit: {
    fontSize: 8,
    lineHeight: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: C.muted,
  },
  timerRingTextWarning: {
    color: '#B45309',
  },
  timerRingTextUrgent: {
    color: '#DC2626',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 237, 215, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(229, 107, 39, 0.35)',
  },
  streakBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: C.primary,
  },
  errorPanel: {
    backgroundColor: '#FDF2F2',
    borderColor: '#F8B4B4',
  },
  errorText: {
    flex: 1,
    color: '#991B1B',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  loadingWrap: {
    paddingVertical: 4,
    alignItems: 'center',
  },
  initialLoading: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    fontSize: 16,
    lineHeight: 22,
    minHeight: 50,
    borderWidth: 1.5,
    borderColor: 'rgba(215, 188, 165, 0.8)',
    backgroundColor: '#FFFFFF',
    color: C.ink,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontWeight: '600',
  },
});
