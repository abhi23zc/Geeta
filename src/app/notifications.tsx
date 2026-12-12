import { track } from '@/analytics/events';
import React, { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { hydrateOwnerNotifications, onOwnerStatus, ownerStatus, setOwnerEnabled, configureOwnerChannels } from '@/services/owner-notifications';
import { notificationScheduleChanged, requestEngagementNotificationPermission } from '@/services/engagement-notifications';
import { useLanguage } from '@/i18n/provider';
import { cancelWidgetTipNotification } from '@/features/home-widgets/invitation';
import { REMINDER_CATEGORIES, setReminderPreference, useReminderPreferences, type ReminderCategory } from '@/services/reminder-preferences';

const labels: Record<ReminderCategory, [string, string, string]> = {
  gita: ['Morning Gita', 'सुबह की गीता', 'Subah ki Gita'],
  quiz: ['Daily quiz', 'दैनिक क्विज़', 'Daily quiz'],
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
  return <ScrollView style={{ flex: 1, backgroundColor: '#FFF9F5' }} contentContainerStyle={{ padding: 24, paddingTop: 60, gap: 22 }}>
    <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: 48 }}><Text>{copy('← Back', '← वापस', '← Wapas')}</Text></Pressable>
    <Text style={{ fontSize: 28, fontWeight: '700' }}>{copy('Notification settings', 'सूचना सेटिंग्स', 'Notification settings')}</Text>
    {Platform.OS !== 'web' && <>
      {permission !== undefined && <Text accessibilityRole="text">{permission
        ? copy('Device notifications are allowed.', 'डिवाइस पर सूचनाओं की अनुमति है।', 'Device notifications allowed hain.')
        : copy('Device notifications are paused.', 'डिवाइस पर सूचनाएँ बंद हैं।', 'Device notifications paused hain.')}</Text>}
      {permission === false && <Pressable accessibilityRole="button" style={{ minHeight: 48 }} onPress={() => { void allowNotifications(); }}>
        <Text>{copy('Allow notifications', 'सूचनाओं की अनुमति दें', 'Notifications allow karein')}</Text>
      </Pressable>}
      <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '700' }}>
        {copy('Automatic reminders', 'अपने आप आने वाले रिमाइंडर', 'Automatic reminders')}
      </Text>
      {REMINDER_CATEGORIES.filter(category => category !== 'widgets' || Platform.OS === 'android').map(category => {
        const label = copy(...labels[category]);
        return <View key={category} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
          <Text style={{ flex: 1, fontSize: 16 }}>{label}</Text>
          <Switch accessibilityLabel={label} value={preferences?.[category] ?? false}
            disabled={!preferences || changingCategory !== undefined}
            onValueChange={enabled => { void toggleReminder(category, enabled); }} />
        </View>;
      })}
    </>}
    {Platform.OS === 'android' && <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text style={{ flex: 1, fontSize: 18 }}>{copy('Messages from Aarambh', 'आरंभ के संदेश', 'Aarambh ke messages')}</Text>
      <Switch accessibilityLabel={copy('Messages from Aarambh', 'आरंभ के संदेश', 'Aarambh ke messages')} disabled={busy || Platform.OS !== 'android'} value={status.enabled} onValueChange={v => { void toggle(v); }} />
    </View>
    <Text>{copy('Turn this on to get messages from Aarambh. Your reminders and alarm will work as usual.', 'आरंभ के संदेश पाने के लिए इसे चालू करें। आपके रिमाइंडर और अलार्म पहले जैसे काम करेंगे।', 'Aarambh ke messages paane ke liye ise on karein. Aapke reminders aur alarm pehle jaise kaam karenge.')}</Text>
    <Text style={{ fontSize: 18 }}>{copy('Your app user code', 'आपका ऐप यूज़र कोड', 'Aapka app user code')}: {status.code ?? '…'}</Text>
    <Pressable accessibilityRole="button" disabled={!status.code} style={{ minHeight: 48 }} onPress={() => { if (status.code) void Clipboard.setStringAsync(status.code); }}><Text>{copy('Copy code', 'कोड कॉपी करें', 'Code copy karein')}</Text></Pressable>
    <Text>{copy('Share this code with the Aarambh team to get messages meant for you. If you install the app again or erase its data, you may get a new code.', 'अपने लिए भेजे गए संदेश पाने के लिए यह कोड आरंभ की टीम को दें। ऐप दोबारा डालने या उसका डेटा मिटाने पर नया कोड मिल सकता है।', 'Apne liye bheje gaye messages paane ke liye yeh code Aarambh ki team ko dein. App dobara daalne ya uska data mitaane par naya code mil sakta hai.')}</Text>
    {status.pending && <Text>{copy('We’ll send your change when you’re back online.', 'इंटरनेट वापस आने पर आपका बदलाव भेज देंगे।', 'Internet wapas aane par aapka badlaav bhej denge.')}</Text>}
    {status.error && (
      <Text accessibilityRole="alert" style={{ color: '#B3261E', fontSize: 13, lineHeight: 18 }}>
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
      </Text>
    )}
    </>}
  </ScrollView>;
}
