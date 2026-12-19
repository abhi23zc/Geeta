import { useRouter } from 'expo-router';
import { Bell, ChevronRight, Globe, MessageSquare, Star, Sun } from 'lucide-react-native';
import { Alert, Linking, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { track } from '@/analytics/events';
import { Header, Screen, TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { AARAMBH_PLAY_STORE_URL } from '@/features/reels/share-model';
import { ProgressAccountControls } from '@/features/progress/account-controls';
import { TourHelpButton, TourTarget, useScreenTour } from '@/features/screen-tour';
import { useLanguage } from '@/i18n/provider';
import { getZodiacSignMeta } from '@/features/horoscope/model';
import { useHoroscope } from '@/features/horoscope/provider';
import { HOROSCOPE_COPY } from '@/i18n/horoscope-copy';

function getFeedbackUrl() {
  try {
    const value = process.env.EXPO_PUBLIC_FEEDBACK_SURVEY_URL?.trim();
    if (!value) return null;
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname && !url.username && !url.password &&
      !url.searchParams.has('distinct_id') ? url.href : null;
  } catch {
    return null;
  }
}

const feedbackUrl = getFeedbackUrl();

export default function SettingsScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { width, fontScale } = useWindowDimensions();
  const isCompact = width < 360 || fontScale >= 1.25;
  const { selectedSign } = useHoroscope();
  const horoscopeCopy = HOROSCOPE_COPY[language];
  const rashiLabel = selectedSign
    ? `${horoscopeCopy.settingsRowLabel} · ${getZodiacSignMeta(selectedSign).shortName[language]}`
    : `${horoscopeCopy.settingsRowLabel} · ${horoscopeCopy.settingsNotSet}`;
  const canRate = Platform.OS === 'android';

  useScreenTour('settings');

  const open = async (url: string, feedback: boolean) => {
    if (!feedback) track('play_store_rating_link_tapped', { entry_point: 'settings' });
    try {
      await Linking.openURL(url);
      if (feedback) track('feedback_opened', { entry_point: 'settings' });
    } catch {
      Alert.alert(t(feedback ? 'Could not open feedback. Please try again.' : 'Could not open Google Play. Please try again.'));
    }
  };

  return (
    <Screen contentStyle={[styles.screenContent, isCompact && styles.screenContentCompact]}>
      <Header
        title={t('Settings')}
        back
        responsive
        showActions={false}
        rightAction={<TourHelpButton screenId="settings" />}
      />

      <View style={[styles.section, isCompact && styles.sectionCompact]}>
        <View style={styles.card}>
          <TourTarget id="settings.language">
            <SettingsAction label={t('App language')} Icon={Globe} compact={isCompact} onPress={() => router.push('/language')} />
          </TourTarget>
          <View style={styles.divider} />
          <TourTarget id="settings.horoscope">
            <SettingsAction label={rashiLabel} Icon={Sun} compact={isCompact} onPress={() => router.push('/horoscope')} />
          </TourTarget>
          {Platform.OS !== 'web' && (
            <>
              <View style={styles.divider} />
              <TourTarget id="settings.notifications">
                <SettingsAction label={t('Notification settings')} Icon={Bell} compact={isCompact} onPress={() => router.push('/notifications')} />
              </TourTarget>
            </>
          )}
        </View>
      </View>

      {canRate && (
        <View style={[styles.section, isCompact && styles.sectionCompact]}>
          <TextR accessibilityRole="header" style={styles.heading}>{t('Progress account')}</TextR>
          <View style={styles.card}>
            <View style={[styles.cardInset, isCompact && styles.cardInsetCompact]}>
              <ProgressAccountControls />
            </View>
          </View>
        </View>
      )}

      {(feedbackUrl || canRate) && (
        <View style={[styles.section, isCompact && styles.sectionCompact]}>
          <TextR accessibilityRole="header" style={styles.heading}>{t('Feedback & ratings')}</TextR>
          <View style={styles.card}>
            {feedbackUrl && (
              <SettingsAction
                label={t('Send feedback')}
                Icon={MessageSquare}
                compact={isCompact}
                onPress={() => { void open(feedbackUrl, true); }}
              />
            )}
            {feedbackUrl && canRate && <View style={styles.divider} />}
            {canRate && (
              <SettingsAction
                label={t('Rate on Google Play')}
                Icon={Star}
                compact={isCompact}
                onPress={() => { void open(AARAMBH_PLAY_STORE_URL, false); }}
              />
            )}
          </View>
        </View>
      )}
    </Screen>
  );
}

function SettingsAction({ label, Icon, onPress, destructive = false, compact = false }: {
  label: string;
  Icon: typeof Star;
  onPress: () => void;
  destructive?: boolean;
  compact?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, compact && styles.rowCompact, pressed && styles.pressed]}
    >
      <View style={[styles.iconMedallion, compact && styles.iconMedallionCompact, destructive && styles.iconMedallionDestructive]}>
        <Icon size={compact ? 17 : 19} color={destructive ? '#B93829' : C.primary} strokeWidth={2.1} />
      </View>
      <TextR style={[styles.label, destructive && styles.labelDestructive]}>{label}</TextR>
      <View style={styles.chevronBtn}>
        <ChevronRight size={16} color={C.primary} strokeWidth={2.3} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screenContent: { paddingBottom: 36 },
  screenContentCompact: { paddingHorizontal: 14 },
  section: { marginHorizontal: 4, marginTop: 22, gap: 10 },
  sectionCompact: { marginHorizontal: 0, marginTop: 18 },
  heading: {
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: C.saffron,
    marginHorizontal: 6,
  },
  card: {
    backgroundColor: '#FFF9F3',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#F3DFCF',
    borderBottomWidth: 3,
    borderBottomColor: '#DFBFA8',
    overflow: 'hidden',
  },
  cardInset: {
    padding: 16,
  },
  cardInsetCompact: {
    padding: 13,
  },
  divider: {
    height: 1,
    backgroundColor: '#F3E5D8',
    marginHorizontal: 16,
  },
  row: {
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  rowCompact: {
    paddingHorizontal: 13,
    gap: 11,
  },
  iconMedallion: {
    width: 40,
    height: 40,
    flexShrink: 0,
    borderRadius: 20,
    backgroundColor: '#FEE6D2',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconMedallionCompact: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  iconMedallionDestructive: {
    backgroundColor: '#FDE8E5',
  },
  label: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    lineHeight: 22,
    fontWeight: '600',
    color: C.ink,
  },
  labelDestructive: {
    color: '#9F2F22',
  },
  chevronBtn: {
    width: 30,
    height: 30,
    flexShrink: 0,
    borderRadius: 15,
    backgroundColor: '#FFF3E8',
    borderWidth: 1,
    borderColor: '#F3D6BE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: '#FFF2E5',
  },
});
