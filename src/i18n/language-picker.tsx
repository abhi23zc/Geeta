import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Check } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { LANGUAGES, LANGUAGE_NAMES, type AppLanguage } from './model';
import { useLanguage } from './provider';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const LANGUAGE_META: Record<
  AppLanguage,
  { badge: string; hint: string; badgeBg: string; badgeBgSelected: string; badgeColor: string }
> = {
  en: {
    badge: 'A',
    hint: 'Read in English',
    badgeBg: '#FFEDD5',
    badgeBgSelected: '#E56B27',
    badgeColor: '#B84A12',
  },
  hi: {
    badge: 'अ',
    hint: 'हिंदी में पढ़ें',
    badgeBg: '#FEF3C7',
    badgeBgSelected: '#D97706',
    badgeColor: '#92400E',
  },
  hinglish: {
    badge: 'Aअ',
    hint: 'Hindi aur English, English letters mein',
    badgeBg: '#DCFCE7',
    badgeBgSelected: '#16A34A',
    badgeColor: '#166534',
  },
};

function LanguageCard({
  value,
  selected,
  disabled,
  compact,
  narrow,
  onSelect,
}: {
  value: AppLanguage;
  selected: boolean;
  disabled: boolean;
  compact: boolean;
  narrow: boolean;
  onSelect: () => void;
}) {
  const pressed = useSharedValue(0);
  const info = LANGUAGE_META[value];

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: withSpring(pressed.value ? 0.98 : 1, {
          damping: 16,
          stiffness: 260,
        }),
      },
    ],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="radio"
      accessibilityLabel={LANGUAGE_NAMES[value]}
      accessibilityHint={info.hint}
      aria-checked={selected}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onSelect}
      onPressIn={() => {
        pressed.value = 1;
      }}
      onPressOut={() => {
        pressed.value = 0;
      }}
      style={[
        s.card,
        compact && s.cardCompact,
        narrow && s.cardNarrow,
        selected ? s.cardSelected : s.cardUnselected,
        disabled && s.disabled,
        animStyle,
      ]}
    >
      <View style={[s.cardLeft, narrow && s.cardLeftNarrow]}>
        <View
          style={[
            s.badgeBox,
            compact && s.badgeBoxCompact,
            { backgroundColor: selected ? info.badgeBgSelected : info.badgeBg },
            selected && s.badgeBoxSelected,
          ]}
        >
          <TextR
            style={[
              s.badgeText,
              value === 'hinglish' && s.badgeTextSmall,
              compact && s.badgeTextCompact,
              { color: selected ? '#FFFFFF' : info.badgeColor },
            ]}
          >
            {info.badge}
          </TextR>
        </View>
        <View style={s.textGroup}>
          <TextR
            style={[
              s.title,
              compact && s.titleCompact,
              selected && s.titleSelected,
            ]}
          >
            {LANGUAGE_NAMES[value]}
          </TextR>
          <TextR
            style={[s.subtitle, compact && s.subtitleCompact]}
            numberOfLines={2}
          >
            {info.hint}
          </TextR>
        </View>
      </View>

      <View
        style={[
          s.radioCircle,
          selected ? s.radioCircleSelected : s.radioCircleUnselected,
        ]}
      >
        {selected && <Check size={14} color={C.white} strokeWidth={3} />}
      </View>
    </AnimatedPressable>
  );
}

export function LanguagePicker() {
  const { language, setLanguage, busy, error, nativeSyncError, t } = useLanguage();
  const { width, height, fontScale } = useWindowDimensions();
  const narrow = width < 360;
  const compact = height < 720 || fontScale >= 1.25;

  return (
    <View
      style={[s.container, compact && s.containerCompact]}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('App language')}
    >
      {LANGUAGES.map((value) => (
        <LanguageCard
          key={value}
          value={value}
          selected={language === value}
          disabled={busy}
          compact={compact}
          narrow={narrow}
          onSelect={() => {
            void setLanguage(value);
          }}
        />
      ))}

      {error && (
        <View style={s.alertBox}>
          <TextR accessibilityRole="alert" style={s.errorText}>
            {t('Language could not be saved. Please try again.')}
          </TextR>
        </View>
      )}

      {nativeSyncError && (
        <View style={s.alertBox}>
          <TextR accessibilityRole="alert" style={s.errorText}>
            {t('App language saved. Alarm language could not sync. Please retry.')}
          </TextR>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => {
              void setLanguage(language);
            }}
            style={({ pressed }) => [s.retryBtn, pressed && { opacity: 0.8 }]}
          >
            <TextR style={s.retryText}>{t('Retry')}</TextR>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    gap: 14,
    width: '100%',
  },
  containerCompact: {
    gap: 10,
  },
  card: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1.5,
  },
  cardCompact: {
    minHeight: 62,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 18,
  },
  cardNarrow: {
    paddingHorizontal: 12,
  },
  cardUnselected: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderColor: 'rgba(222, 192, 180, 0.55)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(140, 64, 16, 0.14)',
    borderBottomWidth: 2.5,
    shadowColor: '#8C4010',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardSelected: {
    backgroundColor: '#FFF5EC',
    borderColor: C.saffron,
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(196, 84, 24, 0.45)',
    borderBottomWidth: 3,
    shadowColor: C.saffron,
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  disabled: {
    opacity: 0.65,
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
    minWidth: 0,
  },
  cardLeftNarrow: {
    gap: 11,
  },
  badgeBox: {
    width: 46,
    height: 46,
    flexShrink: 0,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeBoxCompact: {
    width: 40,
    height: 40,
    borderRadius: 14,
  },
  badgeBoxSelected: {
    shadowColor: '#8C4010',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  badgeText: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '800',
  },
  badgeTextSmall: {
    fontSize: 15,
    lineHeight: 19,
  },
  badgeTextCompact: {
    fontSize: 17,
    lineHeight: 21,
  },
  textGroup: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    color: C.ink,
  },
  titleCompact: {
    fontSize: 16.5,
    lineHeight: 22,
  },
  titleSelected: {
    color: C.primary,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: C.muted,
    fontWeight: '500',
  },
  subtitleCompact: {
    fontSize: 12,
    lineHeight: 16,
  },
  radioCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    flexShrink: 0,
  },
  radioCircleUnselected: {
    borderColor: 'rgba(140, 64, 16, 0.28)',
    backgroundColor: '#FFFFFF',
  },
  radioCircleSelected: {
    backgroundColor: C.saffron,
    borderColor: C.saffron,
  },
  alertBox: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#FDE8E8',
    borderWidth: 1,
    borderColor: '#F8B4B4',
    gap: 8,
  },
  errorText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#9D2525',
    fontWeight: '600',
  },
  retryBtn: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    minHeight: 38,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#9D2525',
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '700',
  },
});
