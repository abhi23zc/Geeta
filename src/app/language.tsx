import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Header, Screen, TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { LanguagePicker } from '@/i18n/language-picker';
import { useLanguage } from '@/i18n/provider';

export default function LanguageScreen() {
  const { t } = useLanguage();
  const { width, fontScale } = useWindowDimensions();
  const isCompact = width < 360 || fontScale >= 1.25;

  return (
    <Screen contentStyle={isCompact ? s.screenContentCompact : undefined}>
      <Header
        title={t('Choose your language')}
        back
        responsive
        showActions={false}
      />

      <View style={s.body}>
        <LanguagePicker />
        <View style={s.noteCard}>
          <TextR style={s.noteText}>
            {t('Recordings and published teachings stay in their available language.')}
          </TextR>
        </View>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  screenContentCompact: {
    paddingHorizontal: 14,
  },
  body: {
    gap: 18,
    paddingTop: 4,
  },
  noteCard: {
    backgroundColor: 'rgba(255, 248, 240, 0.88)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(229, 107, 39, 0.16)',
  },
  noteText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: C.muted,
    fontWeight: '500',
  },
});
