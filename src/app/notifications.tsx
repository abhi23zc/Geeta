import React, { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { hydrateOwnerNotifications, onOwnerStatus, ownerStatus, setOwnerEnabled, configureOwnerChannels } from '@/services/owner-notifications';
import { notificationScheduleChanged } from '@/services/engagement-notifications';
import { useLanguage } from '@/i18n/provider';

export default function NotificationSettings() {
  const [status, update] = useState(ownerStatus), [busy, setBusy] = useState(false), [permission, setPermission] = useState(false);
  const { language } = useLanguage();
  const copy = (en: string, hi: string, hinglish: string) => language === 'hi' ? hi : language === 'hinglish' ? hinglish : en;
  useEffect(() => { const unsubscribe = onOwnerStatus(() => update(ownerStatus())); void hydrateOwnerNotifications().catch(() => undefined); const refresh = () => { if (Platform.OS !== 'web') void Notifications.getPermissionsAsync().then(p => setPermission(p.granted)); }; refresh(); const foreground = AppState.addEventListener('change', state => { if (state === 'active') refresh(); }); return () => { unsubscribe(); foreground.remove(); };  }, []);
  async function toggle(enabled: boolean) { setBusy(true); try { await setOwnerEnabled(enabled); } catch { Alert.alert(copy('Could not save. Please retry.', 'सेव नहीं हुआ। फिर प्रयास करें।', 'Save nahi hua. Phir try karein.')); } finally { setBusy(false); } }
  return <ScrollView style={{ flex: 1, backgroundColor: '#FFF9F5' }} contentContainerStyle={{ padding: 24, paddingTop: 60, gap: 22 }}>
    <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: 48 }}><Text>{copy('← Back', '← वापस', '← Wapas')}</Text></Pressable>
    <Text style={{ fontSize: 28, fontWeight: '700' }}>{copy('Notification settings', 'सूचना सेटिंग्स', 'Notification settings')}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text style={{ flex: 1, fontSize: 18 }}>{copy('Messages from Aarambh', 'आरंभ के संदेश', 'Aarambh ke messages')}</Text>
      <Switch accessibilityLabel={copy('Messages from Aarambh', 'आरंभ के संदेश', 'Aarambh ke messages')} disabled={busy || Platform.OS !== 'android'} value={status.enabled} onValueChange={v => { void toggle(v); }} />
    </View>
    <Text>{copy('Turn this on to get messages from Aarambh. Your reminders and alarm will work as usual.', 'आरंभ के संदेश पाने के लिए इसे चालू करें। आपके रिमाइंडर और अलार्म पहले जैसे काम करेंगे।', 'Aarambh ke messages paane ke liye ise on karein. Aapke reminders aur alarm pehle jaise kaam karenge.')}</Text>
    <Text style={{ fontSize: 18 }}>{copy('Your app user code', 'आपका ऐप यूज़र कोड', 'Aapka app user code')}: {status.code ?? '…'}</Text>
    <Pressable accessibilityRole="button" disabled={!status.code} style={{ minHeight: 48 }} onPress={() => { if (status.code) void Clipboard.setStringAsync(status.code); }}><Text>{copy('Copy code', 'कोड कॉपी करें', 'Code copy karein')}</Text></Pressable>
    <Text>{copy('Share this code with the Aarambh team to get messages meant for you. If you install the app again or erase its data, you may get a new code.', 'अपने लिए भेजे गए संदेश पाने के लिए यह कोड आरंभ की टीम को दें। ऐप दोबारा डालने या उसका डेटा मिटाने पर नया कोड मिल सकता है।', 'Apne liye bheje gaye messages paane ke liye yeh code Aarambh ki team ko dein. App dobara daalne ya uska data mitaane par naya code mil sakta hai.')}</Text>
    {Platform.OS !== 'android' ? <Text>{copy('Owner push announcements are available on Android.', 'ये सूचनाएँ Android पर उपलब्ध हैं।', 'Owner announcements Android par available hain.')}</Text> : !permission && <Pressable accessibilityRole="button" style={{ minHeight: 48 }} onPress={() => { void configureOwnerChannels().then(() => Notifications.requestPermissionsAsync()).then(p => { setPermission(p.granted); notificationScheduleChanged(); if (!p.granted) return Linking.openSettings(); }); }}><Text>{copy('Allow notifications', 'सूचनाओं की अनुमति दें', 'Notifications allow karein')}</Text></Pressable>}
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
  </ScrollView>;
}
