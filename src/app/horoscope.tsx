import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Share2,
  Star,
} from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { track } from '@/analytics/events';
import { SmoothSegmentedTabs, type TabItem } from '@/components/music/smooth-segmented-tabs';
import { Header, Screen, TextR } from '@/components/ritual-ui';
import { C, R } from '@/constants/ritual-theme';
import {
  getZodiacSignMeta,
  ZODIAC_SIGNS,
  type HoroscopePeriod,
  type ZodiacSignId,
} from '@/features/horoscope/model';
import { useHoroscope } from '@/features/horoscope/provider';
import { ZodiacGlyph } from '@/features/horoscope/zodiac-glyph';
import { TourHelpButton, TourTarget, useScreenTour } from '@/features/screen-tour';
import { useHoroscopeReading } from '@/features/horoscope/use-reading';
import { HOROSCOPE_COPY } from '@/i18n/horoscope-copy';
import { LANGUAGES, LANGUAGE_NAMES } from '@/i18n/model';
import { useLanguage } from '@/i18n/provider';
import { HOROSCOPE_ATTRIBUTION_URL, localizedHoroscopeText } from '@/services/horoscope';

export default function HoroscopeScreen() {
  const { language, setLanguage, busy: languageBusy, formatDate } = useLanguage();
  const copy = HOROSCOPE_COPY[language];
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isCompact = width < 360 || fontScale >= 1.25;
  const isTablet = width >= 680;
  const router = useRouter();
  const { widget } = useLocalSearchParams<{ widget?: string }>();
  const fromWidget = widget === '1';
  const { ready, selectedSign: savedSign, setSign, day, daily } = useHoroscope();
  const refreshSavedDaily = daily.refresh;

  const [overrideSign, setOverrideSign] = useState<ZodiacSignId | null>(null);
  const viewingSign = fromWidget ? savedSign : overrideSign ?? savedSign;
  const [selectedPeriod, setPeriod] = useState<HoroscopePeriod>('daily');
  const period = fromWidget ? 'daily' : selectedPeriod;
  const [pickerExpanded, setPickerExpanded] = useState<boolean | null>(null);
  const pickerOpen = fromWidget ? ready && !savedSign : pickerExpanded ?? (ready && !viewingSign);

  useEffect(() => {
    if (!ready || !fromWidget) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setOverrideSign(null);
      setPeriod('daily');
      setPickerExpanded(null);
      void refreshSavedDaily(false);
      track('feature_opened', { feature: 'horoscope', entry_point: 'widget' });
      router.setParams({ widget: undefined });
    });
    return () => { active = false; };
  }, [fromWidget, ready, refreshSavedDaily, router]);

  useScreenTour('horoscope', { enabled: ready && !!viewingSign && !pickerOpen });

  const useSavedReading = viewingSign === savedSign && period === 'daily';
  const other = useHoroscopeReading(useSavedReading ? null : viewingSign, period, day);
  const { reading, loading, refreshing, stale, error: errorCode, refresh } = useSavedReading ? daily : other;
  const handleRefresh = () => refresh();

  const handleSelectSign = (sign: ZodiacSignId) => {
    setOverrideSign(sign);
    setPickerExpanded(false);
    if (!savedSign) {
      setSign(sign);
    }
    track('horoscope_sign_selected', { sign, via: 'grid' });
  };

  const handleSetAsMine = () => {
    if (!viewingSign) return;
    setSign(viewingSign);
    track('horoscope_sign_selected', { sign: viewingSign, via: 'pin' });
  };

  const handlePeriodChange = (next: HoroscopePeriod) => {
    setPeriod(next);
    if (viewingSign) {
      track('horoscope_period_changed', { sign: viewingSign, period: next });
    }
  };

  const handleShare = async () => {
    if (!reading) return;
    const meta = getZodiacSignMeta(reading.sign);
    const periodLabel = copy.periods[reading.period];
    const bodyText = localizedHoroscopeText(reading, language).text;
    try {
      await Share.share({
        title: `${meta.label[language]} · ${periodLabel} ${copy.shareTitle}`,
        message: `${meta.symbol} ${meta.label[language]} — ${periodLabel} (${reading.date})\n\n${bodyText}`,
      });
      track('horoscope_shared', { sign: reading.sign, period: reading.period });
    } catch {
      // User dismissed share sheet or share unavailable.
    }
  };

  const periodTabs = useMemo<TabItem<HoroscopePeriod>[]>(
    () => [
      { id: 'daily', label: copy.periods.daily },
      { id: 'weekly', label: copy.periods.weekly },
      { id: 'monthly', label: copy.periods.monthly },
    ],
    [copy.periods.daily, copy.periods.monthly, copy.periods.weekly],
  );

  const activeMeta = viewingSign ? getZodiacSignMeta(viewingSign) : null;
  const isSavedSign = viewingSign !== null && viewingSign === savedSign;
  const tileColumns = width < 375 || fontScale >= 1.2 ? 2 : width >= 600 && fontScale < 1.25 ? 4 : 3;
  const tileBasis = tileColumns === 2 ? '48.4%' : tileColumns === 4 ? '23.4%' : '31.6%';

  const rawReadingDate = reading?.date;
  const formattedReadingDate = useMemo(() => {
    if (!rawReadingDate) return copy.periods[period];
    if (/^\d{4}-\d{2}$/.test(rawReadingDate)) {
      return formatDate(new Date(`${rawReadingDate}-01T12:00:00`), { month: 'long', year: 'numeric' });
    }
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawReadingDate.trim());
    if (!isoMatch) return rawReadingDate;
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    if (Number.isNaN(d.getTime())) return rawReadingDate;
    return formatDate(d, { weekday: 'short', day: 'numeric', month: 'short' });
  }, [copy.periods, formatDate, period, rawReadingDate]);

  const errorMessage =
    errorCode === 'timeout'
      ? copy.errorTimeout
      : errorCode === 'server'
        ? copy.errorServer
        : errorCode === 'offline'
          ? copy.errorOffline
          : null;

  return (
    <Screen contentStyle={[s.screenContent, { paddingBottom: Math.max(insets.bottom + 24, 36) }]}>
      <Header
        back
        responsive
        title={copy.screenTitle}
        eyebrow={copy.screenSubtitle}
        showActions={false}
        rightAction={<TourHelpButton screenId="horoscope" />}
      />

      <View style={[s.pageBody, isTablet && s.pageBodyTablet]}>
      {/* Active Sign Hero + Quick Rashi Strip */}
      {activeMeta && !pickerOpen ? (
        <>
          <TourTarget id="horoscope.sign">
          <View style={[s.heroCard, isCompact && s.cardCompact]}>
            <View style={s.heroHeaderBar}>
              <View style={s.badgeRow}>
                <View style={s.elementBadge}>
                  <TextR style={s.elementText}>
                    {copy.elements[activeMeta.element]}
                  </TextR>
                </View>
                {isSavedSign && (
                  <View style={s.savedPill}>
                    <Check size={11} color={C.primary} strokeWidth={3} style={s.noShrink} />
                    <TextR style={s.savedPillText}>{copy.savedSignBadge}</TextR>
                  </View>
                )}
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.changeSign}
                onPress={() => setPickerExpanded(true)}
                style={({ pressed }) => [s.changeChip, pressed && s.pressed]}
              >
                <TextR style={s.changeChipText}>{copy.changeSign}</TextR>
                <ChevronDown size={14} color={C.primary} strokeWidth={2.4} style={s.noShrink} />
              </Pressable>
            </View>

            <View style={s.heroTopRow}>
              <View style={[s.heroGlyphWrap, isCompact && s.heroGlyphWrapCompact]}>
                <ZodiacGlyph sign={activeMeta.id} size={isCompact ? 32 : 38} />
              </View>
              <View style={s.heroInfo}>
                <TextR
                  serif
                  numberOfLines={2}
                  style={[s.heroTitle, isCompact && s.heroTitleCompact]}
                >
                  {activeMeta.label[language]}
                </TextR>
                <TextR style={s.heroDateRange}>
                  {language === 'hi'
                    ? `नाम अक्षर: ${activeMeta.nameLetters.hi}`
                    : language === 'hinglish'
                      ? `Naam akshar: ${activeMeta.nameLetters.hinglish}`
                      : `Name letters: ${activeMeta.nameLetters.en}`}
                </TextR>
              </View>
            </View>

            {!isSavedSign && (
              <View style={s.heroActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleSetAsMine}
                  style={({ pressed }) => [
                    s.primaryPillBtn,
                    isCompact && s.primaryPillBtnCompact,
                    pressed && s.pressed,
                  ]}
                >
                  <Star size={14} color="#FFFFFF" style={s.noShrink} />
                  <TextR style={s.primaryPillText}>{copy.setAsMySign}</TextR>
                </Pressable>
              </View>
            )}
          </View>
          </TourTarget>

          <TourTarget id="horoscope.switch">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.quickStrip}
          >
            {ZODIAC_SIGNS.map((sign) => {
              const selected = sign.id === viewingSign;
              return (
                <Pressable
                  key={sign.id}
                  accessibilityRole="button"
                  accessibilityLabel={sign.label[language]}
                  accessibilityState={{ selected }}
                  onPress={() => handleSelectSign(sign.id)}
                  style={({ pressed }) => [
                    s.quickChip,
                    selected && s.quickChipSelected,
                    pressed && s.pressed,
                  ]}
                >
                  <ZodiacGlyph sign={sign.id} size={18} />
                  <TextR
                    style={[
                      s.quickChipText,
                      selected && s.quickChipTextSelected,
                    ]}
                  >
                    {sign.shortName[language]}
                  </TextR>
                </Pressable>
              );
            })}
          </ScrollView>
          </TourTarget>
        </>
      ) : null}

      {pickerOpen ? (
        <View style={s.pickerSection}>
          <View style={s.pickerHeader}>
            <View style={s.pickerTitleWrap}>
              <TextR serif style={s.pickerTitle}>
                {copy.selectYourSign}
              </TextR>
              <TextR style={s.pickerSub}>{copy.selectSignHint}</TextR>
            </View>
            {activeMeta ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setPickerExpanded(false)}
                style={({ pressed }) => [s.closePickerBtn, pressed && s.pressed]}
              >
                <ChevronUp size={18} color={C.primary} />
              </Pressable>
            ) : null}
          </View>

          {/* 12 Zodiac / Rashi Grid */}
          <View style={s.signGrid}>
            {ZODIAC_SIGNS.map((sign) => {
              const selected = sign.id === viewingSign;
              return (
                <Pressable
                  key={sign.id}
                  accessibilityRole="button"
                  accessibilityLabel={sign.label[language]}
                  onPress={() => handleSelectSign(sign.id)}
                  style={({ pressed }) => [
                    s.signTile,
                    { width: tileBasis },
                    selected && s.signTileSelected,
                    pressed && s.pressed,
                  ]}
                >
                  <ZodiacGlyph sign={sign.id} size={34} />
                  <TextR
                    style={s.tileName}
                    numberOfLines={2}
                  >
                    {sign.label[language]}
                  </TextR>
                  <TextR style={s.tileDates} numberOfLines={2}>
                    {sign.nameLetters[language]}
                  </TextR>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Daily / Weekly / Monthly Forecast */}
      {activeMeta && (
        <View style={s.forecastSection}>
          <TourTarget id="horoscope.period">
          <View style={s.periodTrack}>
            <SmoothSegmentedTabs
              tabs={periodTabs}
              activeTab={period}
              onSelectTab={handlePeriodChange}
              containerStyle={s.periodTabsInner}
            />
          </View>
          </TourTarget>

          <TourTarget id="horoscope.reading">
          <View style={[s.readingCard, isCompact && s.cardCompact]}>
            <View style={s.readingMetaRow}>
              <View style={s.readingDateWrap}>
                <Calendar size={13} color={C.saffron} style={s.noShrink} />
                <TextR style={s.readingDate}>{formattedReadingDate}</TextR>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.refresh}
                hitSlop={6}
                onPress={() => void handleRefresh()}
                disabled={loading || refreshing}
                style={({ pressed }) => [s.iconBtn, pressed && s.iconBtnPressed]}
              >
                <RefreshCw size={15} color={C.primary} strokeWidth={2.2} />
              </Pressable>
            </View>

            <View
              style={s.langRow}
              accessibilityRole="radiogroup"
              accessibilityLabel={copy.screenTitle}
            >
              {LANGUAGES.map((lang) => {
                const active = lang === language;
                return (
                  <Pressable
                    key={lang}
                    accessibilityRole="radio"
                    accessibilityLabel={LANGUAGE_NAMES[lang]}
                    accessibilityState={{ checked: active, disabled: languageBusy }}
                    disabled={languageBusy}
                    onPress={() => {
                      if (!active) void setLanguage(lang);
                    }}
                    style={({ pressed }) => [
                      s.langPill,
                      active && s.langPillActive,
                      pressed && !active && s.pressed,
                    ]}
                  >
                    <TextR style={[s.langPillText, active && s.langPillTextActive]}>
                      {LANGUAGE_NAMES[lang]}
                    </TextR>
                  </Pressable>
                );
              })}
            </View>

            {stale && (
              <View style={s.staleBanner}>
                <TextR style={s.staleText}>{copy.staleBanner}</TextR>
              </View>
            )}

            {(loading || refreshing) && !reading ? (
              <View style={s.loadingBox}>
                <ActivityIndicator color={C.saffron} />
                <TextR style={s.loadingText}>{copy.loadingSummary}</TextR>
              </View>
            ) : errorMessage && !reading ? (
              <View style={s.errorBox}>
                <TextR style={s.errorText}>{errorMessage}</TextR>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleRefresh()}
                  style={({ pressed }) => [s.primaryPillBtn, pressed && s.pressed]}
                >
                  <TextR style={s.primaryPillText}>{copy.retry}</TextR>
                </Pressable>
              </View>
            ) : reading ? (
              (() => {
                const localized = localizedHoroscopeText(reading, language);
                return (
                  <>
                    <TextR style={[s.readingBody, isCompact && s.readingBodyCompact]}>
                      {localized.text}
                    </TextR>
                    {!localized.isTranslated && copy.englishNote ? (
                      <TextR style={s.englishNote}>{copy.englishNote}</TextR>
                    ) : null}
                    <View style={s.readingFooter}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={copy.share}
                        onPress={() => void handleShare()}
                        style={({ pressed }) => [s.shareFooterBtn, pressed && s.pressed]}
                      >
                        <Share2 size={15} color={C.primary} strokeWidth={2.2} style={s.noShrink} />
                        <TextR style={s.shareFooterText}>{copy.share}</TextR>
                      </Pressable>
                    </View>
                  </>
                );
              })()
            ) : null}
          </View>
          </TourTarget>
        </View>
      )}

      <Pressable
        accessibilityRole="link"
        onPress={() => void Linking.openURL(HOROSCOPE_ATTRIBUTION_URL).catch(() => undefined)}
        style={s.attributionLink}
      >
        <TextR style={s.attributionText}>{copy.poweredByPrefix}{copy.poweredByBrand}</TextR>
      </Pressable>

      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  noShrink: { flexShrink: 0 },
  attributionLink: { alignSelf: 'center', marginTop: 12, padding: 8, maxWidth: '100%' },
  attributionText: { color: C.primary, fontSize: 12, lineHeight: 18, textDecorationLine: 'underline', textAlign: 'center' },
  screenContent: {
    paddingBottom: 36,
  },
  pageBody: {
    width: '100%',
  },
  pageBodyTablet: {
    maxWidth: 620,
    alignSelf: 'center',
  },
  cardCompact: {
    padding: 14,
  },
  heroHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  heroCard: {
    backgroundColor: '#FFF9F3',
    borderRadius: R.card,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#F3DFCF',
    borderBottomColor: '#DFBFA8',
    borderBottomWidth: 3,
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroGlyphWrap: {
    width: 60,
    height: 60,
    flexShrink: 0,
    borderRadius: 30,
    backgroundColor: '#FCE9C8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 3,
    borderBottomColor: '#EBD0A5',
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  heroGlyphWrapCompact: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  heroInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
  },
  elementBadge: {
    maxWidth: '100%',
    backgroundColor: 'rgba(254, 236, 220, 0.95)',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  elementText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
    color: C.primary,
  },
  savedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    gap: 4,
    backgroundColor: '#FFEBDC',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#F3D0B5',
  },
  savedPillText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
    color: C.primary,
    flexShrink: 1,
  },
  changeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    flexShrink: 1,
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFF3E8',
    borderWidth: 1.2,
    borderColor: '#F0D5BE',
    borderBottomWidth: 2.5,
    borderBottomColor: '#DFBFA8',
  },
  changeChipText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
    color: C.primary,
    flexShrink: 1,
  },
  quickStrip: {
    gap: 8,
    paddingBottom: 14,
    paddingHorizontal: 2,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFDF9',
    borderWidth: 1.2,
    borderColor: '#F0DCCB',
    borderBottomWidth: 2.5,
    borderBottomColor: '#DFBFA8',
  },
  quickChipSelected: {
    backgroundColor: '#FFF0E2',
    borderColor: C.saffron,
    borderWidth: 1.8,
    borderBottomWidth: 3,
    borderBottomColor: C.saffron,
  },
  quickChipText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
    color: C.ink,
  },
  quickChipTextSelected: {
    color: C.primary,
  },
  heroTitle: {
    fontSize: 22,
    lineHeight: 29,
    fontWeight: '700',
    color: C.ink,
  },
  heroTitleCompact: {
    fontSize: 19,
    lineHeight: 25,
  },
  heroDateRange: {
    fontSize: 13,
    lineHeight: 19,
    color: C.muted,
    fontWeight: '500',
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'center',
  },
  secondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(254, 236, 220, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(222, 192, 180, 0.6)',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: C.primary,
  },
  primaryPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
    minHeight: 44,
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: C.saffron,
  },
  primaryPillBtnCompact: {
    width: '100%',
    justifyContent: 'center',
  },
  primaryPillText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    flexShrink: 1,
  },
  pickerSection: {
    backgroundColor: '#FFF9F3',
    borderRadius: R.card,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#F3DFCF',
    borderBottomColor: '#DFBFA8',
    borderBottomWidth: 3,
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    gap: 14,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  pickerTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  pickerTitle: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '700',
    color: C.ink,
  },
  pickerSub: {
    fontSize: 13,
    lineHeight: 19,
    color: C.muted,
    marginTop: 2,
  },
  closePickerBtn: {
    width: 36,
    height: 36,
    flexShrink: 0,
    borderRadius: 18,
    backgroundColor: 'rgba(254, 236, 220, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'stretch',
    rowGap: 10,
  },
  signTile: {
    backgroundColor: '#FFFDF9',
    borderRadius: 18,
    minHeight: 112,
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderColor: '#F0DCCB',
    borderBottomWidth: 3.5,
    borderBottomColor: '#DFBFA8',
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.07,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  signTileSelected: {
    backgroundColor: '#FFF0E2',
    borderColor: C.saffron,
    borderBottomColor: C.saffron,
    borderWidth: 1.8,
    borderBottomWidth: 3.5,
  },
  tileSymbol: {
    fontSize: 24,
    color: C.primary,
  },
  tileName: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
    color: C.ink,
    textAlign: 'center',
    width: '100%',
  },
  tileDates: {
    fontSize: 10.5,
    lineHeight: 15,
    color: C.muted,
    textAlign: 'center',
    width: '100%',
  },
  forecastSection: {
    gap: 14,
  },
  periodTrack: {
    backgroundColor: '#FFF2E5',
    borderRadius: 28,
    padding: 4,
    borderWidth: 1.2,
    borderColor: '#F0DCCB',
  },
  periodTabsInner: {
    marginBottom: 0,
  },
  readingCard: {
    backgroundColor: '#FFF9F3',
    borderRadius: R.card,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#F3DFCF',
    borderBottomColor: '#DFBFA8',
    borderBottomWidth: 3,
    gap: 12,
  },
  readingMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3E5D8',
  },
  langRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  langPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFF3E8',
    borderWidth: 1,
    borderColor: '#F0D5BE',
  },
  langPillActive: {
    backgroundColor: C.saffron,
    borderColor: C.saffron,
  },
  langPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.primary,
  },
  langPillTextActive: {
    color: '#FFFFFF',
  },
  readingDateWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  readingDate: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '700',
    color: C.saffron,
    flexShrink: 1,
  },
  readingActionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    flexShrink: 0,
    borderRadius: 18,
    backgroundColor: '#FFFDF9',
    borderWidth: 1.2,
    borderColor: '#F0DCCB',
    borderBottomWidth: 2.5,
    borderBottomColor: '#D9B99F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: {
    borderBottomWidth: 1.2,
    transform: [{ translateY: 1 }, { scale: 0.96 }],
  },
  staleBanner: {
    backgroundColor: 'rgba(252, 229, 174, 0.5)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  staleText: {
    fontSize: 12,
    lineHeight: 18,
    color: C.goldDark,
    fontWeight: '600',
  },
  loadingBox: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: C.muted,
    textAlign: 'center',
  },
  errorBox: {
    paddingVertical: 18,
    alignItems: 'center',
    gap: 12,
  },
  errorText: {
    fontSize: 14,
    color: C.inkSoft,
    textAlign: 'center',
    lineHeight: 20,
  },
  readingBody: {
    fontSize: 16,
    lineHeight: 25.5,
    color: '#3A2418',
    fontWeight: '500',
  },
  readingBodyCompact: {
    fontSize: 15,
    lineHeight: 24,
  },
  readingFooter: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3E5D8',
    alignItems: 'flex-start',
  },
  shareFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: '#FFF3E8',
    borderWidth: 1.2,
    borderColor: '#F0D5BE',
    borderBottomWidth: 2.5,
    borderBottomColor: '#DFBFA8',
  },
  shareFooterText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    color: C.primary,
    flexShrink: 1,
  },
  englishNote: {
    fontSize: 12,
    lineHeight: 18,
    color: C.muted,
    fontStyle: 'italic',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
