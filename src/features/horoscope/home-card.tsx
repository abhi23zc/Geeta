import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, Plus, Sun } from 'lucide-react-native';
import { track } from '@/analytics/events';
import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { getZodiacSignMeta } from '@/features/horoscope/model';
import { useHoroscope } from '@/features/horoscope/provider';
import { localizedHoroscopeText } from '@/services/horoscope';
import { HOROSCOPE_COPY } from '@/i18n/horoscope-copy';
import { useLanguage } from '@/i18n/provider';

export function HoroscopeHomeCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const router = useRouter();
  const { language } = useLanguage();
  const copy = HOROSCOPE_COPY[language];
  const { ready, selectedSign, daily: { reading: dailyReading, loading: dailyLoading, stale } } = useHoroscope();

  const meta = selectedSign ? getZodiacSignMeta(selectedSign) : null;
  const isUnset = !meta;

  const eyebrow = meta
    ? `${copy.eyebrow} · ${meta.shortName[language].toUpperCase()}`
    : copy.eyebrow;

  const headline = meta ? meta.label[language] : copy.choosePromptTitle;

  const subtitle = !meta
    ? copy.choosePromptSub
    : dailyReading && !stale
      ? localizedHoroscopeText(dailyReading, language).text
      : dailyLoading && ready
        ? copy.loadingSummary
        : copy.tapToRead;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.homeA11y}
      onPress={() => {
        track('feature_opened', { feature: 'horoscope', entry_point: 'home' });
        router.push('/horoscope');
      }}
      style={({ pressed }) => [
        s.card,
        style,
        { transform: [{ scale: pressed ? 0.98 : 1 }] },
      ]}
    >
      <View style={s.topHighlight} />

      <View style={[s.medallion, meta && s.medallionSelected]}>
        {meta ? (
          <TextR style={s.glyph}>{meta.symbol}</TextR>
        ) : (
          <Sun size={26} color={C.primary} strokeWidth={2.1} />
        )}
      </View>

      <View style={s.infoCol}>
        <View style={s.tagRow}>
          <TextR style={s.eyebrow}>
            {eyebrow}
          </TextR>
        </View>

        <TextR serif style={s.headlineText} numberOfLines={2}>
          {headline}
        </TextR>

        <TextR style={s.subText} numberOfLines={2}>
          {subtitle}
        </TextR>
      </View>

      <View style={[s.chevronBtn, isUnset && s.addCircleBtn]}>
        {isUnset ? (
          <Plus size={18} color="#FFFFFF" strokeWidth={2.7} />
        ) : (
          <ChevronRight size={18} color={C.saffron} strokeWidth={2.5} />
        )}
      </View>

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
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(254, 236, 220, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(215, 150, 100, 0.2)',
    borderBottomWidth: 2,
    flexShrink: 0,
  },
  medallionSelected: {
    backgroundColor: 'rgba(252, 229, 174, 0.58)',
  },
  glyph: {
    fontSize: 30,
    lineHeight: 34,
    color: C.primary,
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
  },
  eyebrow: {
    fontSize: 10.5,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: C.saffron,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  headlineText: {
    fontSize: 18,
    fontWeight: '700',
    color: C.ink,
    lineHeight: 24,
  },
  subText: {
    fontSize: 13,
    lineHeight: 18,
    color: C.muted,
    fontWeight: '500',
  },
  chevronBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(254, 236, 220, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    flexShrink: 0,
  },
  addCircleBtn: {
    backgroundColor: C.saffron,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
});
