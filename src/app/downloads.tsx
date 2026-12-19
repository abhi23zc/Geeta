import { useLanguage } from '@/i18n/provider';
import { Alert, Pressable, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
import { CheckCircle2, CloudOff, HardDrive, Info, RefreshCw, Trash2, Wifi } from 'lucide-react-native';
import { Header, Screen, TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useContent } from '@/state/content-store';
import { clearContentDownloads, setWifiOnly } from '@/services/content-cache';
import { dateWindow, MB } from '../../shared/content';
import { localDateKey } from '@/data/gita-verses';

export default function Downloads() {
  const { formatDate, t: translate, text: translateText } = useLanguage();
  const { snapshot: s, refresh } = useContent();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const dates = dateWindow(localDateKey());

  return (
    <Screen contentStyle={isCompact ? st.screenContentCompact : undefined}>
      <Header
        title={translate('Offline downloads')}
        back
        responsive
        showActions={false}
      />

      {!s.configured ? (
        <View style={[st.noticeCard, isCompact && st.cardCompact]}>
          <Info size={18} color={C.saffron} style={st.noShrink} />
          <TextR style={st.noticeText}>
            {translate('Content delivery has not been configured. The bundled offline practice remains available.')}
          </TextR>
        </View>
      ) : null}

      <View style={[st.card, isCompact && st.cardCompact]}>
        {dates.map((date, idx) => {
          const ready = Boolean(s.days[date]?.narration);
          return (
            <View key={date}>
              {idx > 0 && <View style={st.divider} />}
              <View style={st.dayRow}>
                <TextR style={st.dayDate}>{date}</TextR>
                <View style={[st.statusPill, ready ? st.statusPillReady : st.statusPillEmpty]}>
                  {ready ? (
                    <CheckCircle2 size={13} color={C.greenDark} style={st.noShrink} />
                  ) : (
                    <CloudOff size={13} color={C.muted} style={st.noShrink} />
                  )}
                  <TextR style={[st.statusText, ready ? st.statusTextReady : st.statusTextEmpty]}>
                    {ready ? translate('Ready offline') : translate('Not downloaded')}
                  </TextR>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      <View style={[st.card, isCompact && st.cardCompact, st.metaCard]}>
        <View style={st.metaHeader}>
          <HardDrive size={17} color={C.saffron} style={st.noShrink} />
          <TextR style={st.budgetText}>
            {(s.bytes / MB).toFixed(1)} {translate('MB · Daily audio budget: 150 MB')}
          </TextR>
        </View>
        <TextR style={st.metaSubtext}>
          {translate('Last refresh:')}{' '}
          {s.lastSync
            ? formatDate(new Date(s.lastSync), { dateStyle: 'medium', timeStyle: 'short' })
            : translate('Not yet')}
        </TextR>
        {s.progress ? <TextR style={st.progressText}>{translateText(s.progress)}</TextR> : null}
        {s.error ? (
          <View style={st.errorBox}>
            <TextR accessibilityLiveRegion="polite" style={st.errorText}>
              {s.error.toLowerCase().includes('network') ||
              s.error.toLowerCase().includes('fetch') ||
              s.error.toLowerCase().includes('failed')
                ? translate('Unable to download content. Please check your internet connection.')
                : translateText(s.error)}
            </TextR>
          </View>
        ) : null}
      </View>

      <View style={[st.card, isCompact && st.cardCompact]}>
        <View style={st.switchRow}>
          <View style={st.switchLabelGroup}>
            <Wifi size={18} color={C.saffron} style={st.noShrink} />
            <TextR style={st.switchLabel}>{translate('Download on Wi-Fi only')}</TextR>
          </View>
          <Switch
            accessibilityLabel={translate('Download on Wi-Fi only')}
            value={s.wifiOnly}
            style={st.noShrink}
            onValueChange={value => {
              void setWifiOnly(value).catch(() =>
                Alert.alert(translate('Preference could not be saved'), translate('Please try again.')),
              );
            }}
          />
        </View>
      </View>

      <View style={st.actionsWrap}>
        <Pressable
          accessibilityRole="button"
          disabled={s.syncing}
          onPress={() => {
            void refresh().catch(() =>
              Alert.alert(
                translate('Refresh failed'),
                translate('Please check your internet connection and try again.'),
              ),
            );
          }}
          style={({ pressed }) => [
            st.primaryBtn,
            s.syncing && st.disabledBtn,
            pressed && st.pressed,
          ]}
        >
          <RefreshCw size={17} color={C.white} style={st.noShrink} />
          <TextR style={st.primaryBtnText}>
            {s.syncing ? translate('Downloading…') : translate('Refresh downloads')}
          </TextR>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert(
              translate('Clear daily downloads?'),
              translate('Saved teaching text, personal history, and the installed alarm sound will be kept.'),
              [
                { text: translate('Cancel') },
                {
                  text: translate('Clear'),
                  style: 'destructive',
                  onPress: () => {
                    void clearContentDownloads().catch(() =>
                      Alert.alert(translate('Could not clear downloads'), translate('Please try again.')),
                    );
                  },
                },
              ],
            )
          }
          style={({ pressed }) => [st.secondaryBtn, pressed && st.pressed]}
        >
          <Trash2 size={16} color="#A23020" style={st.noShrink} />
          <TextR style={st.secondaryBtnText}>{translate('Clear daily downloads')}</TextR>
        </Pressable>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  screenContentCompact: {
    paddingHorizontal: 14,
  },
  noShrink: {
    flexShrink: 0,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 244, 232, 0.96)',
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1.2,
    borderColor: 'rgba(229, 107, 39, 0.24)',
  },
  noticeText: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    lineHeight: 20,
    color: C.inkSoft,
    fontWeight: '600',
  },
  card: {
    backgroundColor: 'rgba(255, 252, 248, 0.98)',
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(216, 144, 64, 0.28)',
    borderBottomWidth: 2.5,
    shadowColor: '#8C4010',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardCompact: {
    padding: 13,
    borderRadius: 18,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(180, 130, 90, 0.14)',
    marginVertical: 4,
  },
  dayRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 8,
  },
  dayDate: {
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '700',
    color: C.ink,
    flexShrink: 1,
    minWidth: 0,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusPillReady: {
    backgroundColor: '#E8F7EC',
    borderColor: 'rgba(92, 157, 104, 0.35)',
  },
  statusPillEmpty: {
    backgroundColor: '#F6EBE0',
    borderColor: 'rgba(180, 130, 90, 0.25)',
  },
  statusText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
    flexShrink: 1,
  },
  statusTextReady: {
    color: C.greenDark,
  },
  statusTextEmpty: {
    color: C.muted,
  },
  metaCard: {
    gap: 8,
  },
  metaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  budgetText: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    color: C.ink,
  },
  metaSubtext: {
    fontSize: 13,
    lineHeight: 19,
    color: C.muted,
    fontWeight: '500',
  },
  progressText: {
    fontSize: 13,
    lineHeight: 19,
    color: C.saffron,
    fontWeight: '700',
  },
  errorBox: {
    marginTop: 4,
    backgroundColor: '#FBE3DF',
    borderRadius: 12,
    padding: 10,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#A23020',
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
  },
  switchLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  switchLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: C.ink,
  },
  actionsWrap: {
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 25,
    backgroundColor: C.saffron,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderBottomWidth: 2.5,
    borderBottomColor: '#A8470C',
  },
  primaryBtnText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '800',
    color: C.white,
    textAlign: 'center',
    flexShrink: 1,
  },
  secondaryBtn: {
    minHeight: 50,
    borderRadius: 25,
    backgroundColor: '#FDF0EE',
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(162, 48, 32, 0.22)',
  },
  secondaryBtnText: {
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '700',
    color: '#A23020',
    textAlign: 'center',
    flexShrink: 1,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
});
