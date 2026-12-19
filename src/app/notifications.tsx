import { track } from '@/analytics/events';
import React, { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, StyleSheet, Switch, useWindowDimensions, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Notifications from 'expo-notifications';
import { Bell, BellOff, Copy, MessageSquare } from 'lucide-react-native';
import { Header, Screen, TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { hydrateOwnerNotifications, onOwnerStatus, ownerStatus, setOwnerEnabled, configureOwnerChannels } from '@/services/owner-notifications';
import { notificationScheduleChanged, requestEngagementNotificationPermission } from '@/services/engagement-notifications';
import { useLanguage } from '@/i18n/provider';
import { cancelWidgetTipNotification } from '@/features/home-widgets/invitation';
import { REMINDER_CATEGORIES, setReminderPreference, useReminderPreferences, type ReminderCategory } from '@/services/reminder-preferences';

const labels: Record<ReminderCategory, [string, string, string]> = {
  gita: ['Morning Gita', 'सुबह की गीता', 'Subah ki Gita'],
  quiz: ['Daily quiz', 'दैनिक क्विज़', 'Daily quiz'],
  horoscope: ['Daily Rashifal (6:00 AM)', 'दैनिक राशिफल (सुबह 6:00)', 'Daily Rashifal (6:00 AM)'],
  evening: ['Evening practice', 'शाम की साधना', 'Shaam ki sadhana'],
  saved: ['Saved teachings', 'सहेजे हुए उपदेश', 'Save kiye updesh'],
  returnToPractice: ['Return to practice', 'साधना पर लौटें', 'Sadhana par lautein'],
  widgets: ['Widget tips', 'विजेट सुझाव', 'Widget tips'],
};

export default function NotificationSettings() {
  const [status, update] = useState(ownerStatus), [busy, setBusy] = useState(false), [permission, setPermission] = useState<boolean | undefined>();
  const preferences = useReminderPreferences();
  const [changingCategory, setChangingCategory] = useState<ReminderCategory>();
  const { language } = useLanguage();
  const { width, fontScale } = useWindowDimensions();
  const isCompact = width < 360 || fontScale >= 1.25;
  const copy = (en: string, hi: string, hinglish: string) => language === 'hi' ? hi : language === 'hinglish' ? hinglish : en;

  useEffect(() => {
    const unsubscribe = onOwnerStatus(() => update(ownerStatus()));
    if (Platform.OS === 'android') void hydrateOwnerNotifications().catch(() => undefined);
    const refresh = () => {
      if (Platform.OS === 'web') return;
      void Notifications.getPermissionsAsync().then(value => setPermission(value.granted)).catch(() => undefined);
    };
    refresh();
    const foreground = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { unsubscribe(); foreground.remove(); };
  }, []);

  const saveError = () => Alert.alert(copy('Could not save. Please retry.', 'सेव नहीं हुआ। फिर प्रयास करें।', 'Save nahi hua. Phir try karein.'));

  async function toggle(enabled: boolean) {
    setBusy(true);
    try {
      await setOwnerEnabled(enabled);
      track('notification_preference_changed', { enabled });
    } catch { saveError(); }
    finally { setBusy(false); }
  }

  async function toggleReminder(category: ReminderCategory, enabled: boolean) {
    setChangingCategory(category);
    try {
      await setReminderPreference(category, enabled);
      if (category === 'widgets' && !enabled) await cancelWidgetTipNotification();
    } catch { saveError(); }
    finally { setChangingCategory(undefined); }
  }

  async function allowNotifications() {
    try {
      await configureOwnerChannels();
      const allowed = await requestEngagementNotificationPermission();
      setPermission(allowed);
      track('permission_reviewed', { permission: 'notifications', entry_point: 'manual', outcome: allowed ? 'ready' : 'not_ready' });
      notificationScheduleChanged();
      if (!allowed) await Linking.openSettings();
    } catch { saveError(); }
  }

  const visibleCategories = REMINDER_CATEGORIES.filter(category => category !== 'widgets' || Platform.OS === 'android');

  return (
    <Screen contentStyle={[s.screenContent, isCompact && s.screenContentCompact]}>
      <Header
        title={copy('Notification settings', 'सूचना सेटिंग्स', 'Notification settings')}
        back
        responsive
        showActions={false}
      />

      <View style={s.sections}>
        {Platform.OS !== 'web' && (
          <>
            {permission !== undefined && (
              <View style={[s.statusCard, isCompact && s.cardCompact, !permission && s.statusCardPaused]}>
                <View style={s.statusRow}>
                  <View style={[s.statusIcon, !permission && s.statusIconPaused]}>
                    {permission ? (
                      <Bell size={18} color={C.greenDark} strokeWidth={2.2} />
                    ) : (
                      <BellOff size={18} color={C.primary} strokeWidth={2.2} />
                    )}
                  </View>
                  <TextR accessibilityRole="text" style={s.statusText}>
                    {permission
                      ? copy('Device notifications are allowed.', 'डिवाइस पर सूचनाओं की अनुमति है।', 'Device notifications allowed hain.')
                      : copy('Device notifications are paused.', 'डिवाइस पर सूचनाएँ बंद हैं।', 'Device notifications paused hain.')}
                  </TextR>
                </View>

                {permission === false && (
                  <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [s.primaryBtn, pressed && s.pressed]}
                    onPress={() => { void allowNotifications(); }}
                  >
                    <Bell size={16} color={C.white} strokeWidth={2.3} style={s.noShrink} />
                    <TextR style={s.primaryBtnText}>
                      {copy('Allow notifications', 'सूचनाओं की अनुमति दें', 'Notifications allow karein')}
                    </TextR>
                  </Pressable>
                )}
              </View>
            )}

            <View style={s.sectionBlock}>
              <TextR accessibilityRole="header" style={s.sectionTitle}>
                {copy('Automatic reminders', 'अपने आप आने वाले रिमाइंडर', 'Automatic reminders')}
              </TextR>
              <View style={s.card}>
                {visibleCategories.map((category, index) => {
                  const label = copy(...labels[category]);
                  return (
                    <View key={category}>
                      {index > 0 && <View style={s.divider} />}
                      <View style={[s.switchRow, isCompact && s.switchRowCompact]}>
                        <TextR style={s.switchLabel}>{label}</TextR>
                        <Switch
                          accessibilityLabel={label}
                          value={preferences?.[category] ?? false}
                          disabled={!preferences || changingCategory !== undefined}
                          style={s.noShrink}
                          onValueChange={enabled => { void toggleReminder(category, enabled); }}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          </>
        )}

        {Platform.OS === 'android' && (
          <View style={s.sectionBlock}>
            <View style={[s.card, s.ownerCard, isCompact && s.cardCompact]}>
              <View style={s.switchRowNoPad}>
                <View style={s.ownerTitleGroup}>
                  <View style={s.ownerIconWrap}>
                    <MessageSquare size={17} color={C.primary} strokeWidth={2.1} />
                  </View>
                  <TextR style={s.ownerTitle}>
                    {copy('Messages from Aarambh', 'आरंभ के संदेश', 'Aarambh ke messages')}
                  </TextR>
                </View>
                <Switch
                  accessibilityLabel={copy('Messages from Aarambh', 'आरंभ के संदेश', 'Aarambh ke messages')}
                  disabled={busy || Platform.OS !== 'android'}
                  value={status.enabled}
                  style={s.noShrink}
                  onValueChange={v => { void toggle(v); }}
                />
              </View>

              <TextR style={s.helperText}>
                {copy(
                  'Turn this on to get messages from Aarambh. Your reminders and alarm will work as usual.',
                  'आरंभ के संदेश पाने के लिए इसे चालू करें। आपके रिमाइंडर और अलार्म पहले जैसे काम करेंगे।',
                  'Aarambh ke messages paane ke liye ise on karein. Aapke reminders aur alarm pehle jaise kaam karenge.',
                )}
              </TextR>

              <View style={s.codeBox}>
                <TextR style={s.codeText}>
                  {copy('Your app user code', 'आपका ऐप यूज़र कोड', 'Aapka app user code')}: {status.code ?? '…'}
                </TextR>
                <Pressable
                  accessibilityRole="button"
                  disabled={!status.code}
                  style={({ pressed }) => [s.copyBtn, !status.code && s.disabledBtn, pressed && s.pressed]}
                  onPress={() => { if (status.code) void Clipboard.setStringAsync(status.code); }}
                >
                  <Copy size={15} color={C.primary} strokeWidth={2.2} style={s.noShrink} />
                  <TextR style={s.copyBtnText}>
                    {copy('Copy code', 'कोड कॉपी करें', 'Code copy karein')}
                  </TextR>
                </Pressable>
              </View>

              <TextR style={s.helperText}>
                {copy(
                  'Share this code with the Aarambh team to get messages meant for you. If you install the app again or erase its data, you may get a new code.',
                  'अपने लिए भेजे गए संदेश पाने के लिए यह कोड आरंभ की टीम को दें। ऐप दोबारा डालने या उसका डेटा मिटाने पर नया कोड मिल सकता है।',
                  'Apne liye bheje gaye messages paane ke liye yeh code Aarambh ki team ko dein. App dobara daalne ya uska data mitaane par naya code mil sakta hai.',
                )}
              </TextR>

              {status.pending && (
                <View style={s.pendingBox}>
                  <TextR style={s.pendingText}>
                    {copy(
                      'We’ll send your change when you’re back online.',
                      'इंटरनेट वापस आने पर आपका बदलाव भेज देंगे।',
                      'Internet wapas aane par aapka badlaav bhej denge.',
                    )}
                  </TextR>
                </View>
              )}

              {status.error && (
                <View style={s.errorBox}>
                  <TextR accessibilityRole="alert" style={s.errorText}>
                    {(() => {
                      const lower = status.error.toLowerCase();
                      if (lower.includes('firebase') || lower.includes('google-services') || lower.includes('fcm')) {
                        return copy('Aarambh messages aren’t available right now.', 'आरंभ के संदेश अभी नहीं मिल सकते।', 'Aarambh ke messages abhi nahi mil sakte.');
                      }
                      if (lower.includes('network') || lower.includes('failed to fetch') || lower.includes('internet') || lower.includes('timeout')) {
                        return copy('Please check your internet connection and try again.', 'कृपया इंटरनेट कनेक्शन जांचें और पुनः प्रयास करें।', 'Internet connection check karke dobara try karein.');
                      }
                      return copy('Could not update your message settings. Try again later.', 'संदेश की सेटिंग नहीं बदल पाई। थोड़ी देर बाद फिर कोशिश करें।', 'Message ki settings nahi badal paayi. Thodi der baad phir koshish karein.');
                    })()}
                  </TextR>
                </View>
              )}
            </View>
          </View>
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  screenContent: {
    paddingBottom: 36,
  },
  screenContentCompact: {
    paddingHorizontal: 14,
  },
  noShrink: {
    flexShrink: 0,
  },
  sections: {
    gap: 20,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 25,
    fontWeight: '800',
    color: C.ink,
    paddingHorizontal: 4,
  },
  card: {
    backgroundColor: 'rgba(255, 252, 248, 0.98)',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#F3DFCF',
    borderBottomWidth: 3,
    borderBottomColor: '#DFBFA8',
    overflow: 'hidden',
  },
  cardCompact: {
    padding: 14,
    borderRadius: 18,
  },
  statusCard: {
    backgroundColor: '#EAF7EE',
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1.2,
    borderColor: 'rgba(92, 157, 104, 0.3)',
  },
  statusCardPaused: {
    backgroundColor: '#FFF3E8',
    borderColor: 'rgba(229, 107, 39, 0.28)',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusIcon: {
    width: 36,
    height: 36,
    flexShrink: 0,
    borderRadius: 18,
    backgroundColor: 'rgba(92, 157, 104, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusIconPaused: {
    backgroundColor: 'rgba(229, 107, 39, 0.14)',
  },
  statusText: {
    flex: 1,
    minWidth: 0,
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '700',
    color: C.ink,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: C.saffron,
    paddingHorizontal: 18,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderBottomWidth: 2.5,
    borderBottomColor: '#A8470C',
  },
  primaryBtnText: {
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '800',
    color: C.white,
    textAlign: 'center',
    flexShrink: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#F3E5D8',
    marginHorizontal: 16,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  switchRowCompact: {
    paddingHorizontal: 13,
  },
  switchLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    lineHeight: 22,
    fontWeight: '600',
    color: C.ink,
  },
  ownerCard: {
    padding: 16,
    gap: 12,
  },
  switchRowNoPad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
  },
  ownerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  ownerIconWrap: {
    width: 34,
    height: 34,
    flexShrink: 0,
    borderRadius: 17,
    backgroundColor: '#FEE6D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 16.5,
    lineHeight: 23,
    fontWeight: '700',
    color: C.ink,
  },
  helperText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: C.muted,
  },
  codeBox: {
    backgroundColor: '#FFF4E8',
    borderRadius: 16,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: '#F0D5BE',
  },
  codeText: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
    color: C.ink,
  },
  copyBtn: {
    minHeight: 44,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1.2,
    borderColor: '#E8C5AE',
    borderBottomWidth: 2,
    borderBottomColor: '#D6AE91',
  },
  copyBtnText: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
    color: C.primary,
    flexShrink: 1,
  },
  pendingBox: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 10,
  },
  pendingText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#92400E',
    fontWeight: '600',
  },
  errorBox: {
    backgroundColor: '#FBE3DF',
    borderRadius: 12,
    padding: 10,
  },
  errorText: {
    color: '#B3261E',
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
});
