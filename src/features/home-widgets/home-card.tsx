import { track } from '@/analytics/events';
import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';
import { useFocusEffect, useRouter } from 'expo-router';
import { Check, ChevronRight, LayoutGrid } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { AppState, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { getPlacedHomeWidgets, isWidgetsSupported } from './native';

const COPY = {
  en: {
    eyebrow: 'PHONE WIDGETS',
    title: 'Widgets for your phone',
    subtitle: 'Shloka, jaap & alarm on home screen',
    addedBadge: (count: string) => `${count} on screen`,
    availableBadge: '8 available',
    a11y: 'Open widgets for your phone home screen',
  },
  hi: {
    eyebrow: 'फ़ोन विजेट',
    title: 'फ़ोन स्क्रीन के लिए विजेट',
    subtitle: 'श्लोक, जाप और अलार्म मुख्य स्क्रीन पर',
    addedBadge: (count: string) => `${count} स्क्रीन पर`,
    availableBadge: '8 उपलब्ध',
    a11y: 'फ़ोन की मुख्य स्क्रीन के लिए विजेट देखें',
  },
  hinglish: {
    eyebrow: 'PHONE WIDGETS',
    title: 'Phone screen ke liye widgets',
    subtitle: 'Shloka, jaap aur alarm home screen par',
    addedBadge: (count: string) => `${count} screen par`,
    availableBadge: '8 available',
    a11y: 'Phone screen ke liye widgets dekhein',
  },
} as const;

/** Compact, single-row Home card matching JaapHomeCard and TodayHomeCard. */
export function HomeWidgetsCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const router = useRouter();
  const { language, formatNumber } = useLanguage();
  const [placedCount, setPlacedCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!isWidgetsSupported) return;
      let active = true;
      const refresh = () => {
        void getPlacedHomeWidgets().then((ids) => {
          if (active) setPlacedCount(ids.length);
        });
      };
      refresh();
      const listener = AppState.addEventListener('change', (state) => {
        if (state === 'active') refresh();
      });
      return () => {
        active = false;
        listener.remove();
      };
    }, []),
  );

  if (!isWidgetsSupported) return null;

  const copy = COPY[language];
  const hasPlaced = placedCount > 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.a11y}
      onPress={() => {
        track('feature_opened', { feature: 'widgets', entry_point: 'home' });
        router.push('/widgets');
      }}
      style={({ pressed }) => [
        s.card,
        style,
        { transform: [{ scale: pressed ? 0.985 : 1 }] },
      ]}
    >
      <View style={s.medallion}>
        <LayoutGrid size={24} color={C.primary} strokeWidth={2.1} />
      </View>

      <View style={s.infoCol}>
        <View style={s.tagRow}>
          <TextR style={s.eyebrow}>{copy.eyebrow}</TextR>
          <View style={[s.badge, hasPlaced && s.badgeActive]}>
            {hasPlaced && <Check size={10} color={C.greenDark} strokeWidth={3} />}
            <TextR style={[s.badgeText, hasPlaced && s.badgeTextActive]}>
              {hasPlaced
                ? copy.addedBadge(formatNumber(placedCount))
                : copy.availableBadge}
            </TextR>
          </View>
        </View>

        <TextR serif style={s.title} numberOfLines={2}>
          {copy.title}
        </TextR>

        <TextR style={s.subtitle} numberOfLines={2}>
          {copy.subtitle}
        </TextR>
      </View>

      <View style={s.chevronBtn}>
        <ChevronRight size={18} color={C.saffron} strokeWidth={2.5} />
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: '#FFF9F3',
    borderRadius: 24,
    marginBottom: 18,
    paddingVertical: 15,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1.5,
    borderColor: '#F3DFCF',
    borderBottomColor: '#DFBFA8',
    borderBottomWidth: 3,
  },
  medallion: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FEE6D2',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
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
    letterSpacing: 1,
    color: C.saffron,
    flexShrink: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
    backgroundColor: '#FFEBDC',
    maxWidth: '100%',
    flexShrink: 1,
  },
  badgeActive: {
    backgroundColor: '#E5F5E9',
  },
  badgeText: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '800',
    color: C.primary,
    flexShrink: 1,
  },
  badgeTextActive: {
    color: C.greenDark,
  },
  title: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '700',
    color: C.ink,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    color: C.muted,
  },
  chevronBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFF3E8',
    borderWidth: 1,
    borderColor: '#F3D6BE',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
