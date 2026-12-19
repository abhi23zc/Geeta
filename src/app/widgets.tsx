import { getAlarmHomeSnapshot, supportsMultipleAlarms, type AlarmHomeSnapshot } from '@/services/alarm';
import { track } from '@/analytics/events';
import { Header, Screen, TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { stopWidgetInvitationAfterPlacement } from '@/features/home-widgets/invitation';
import {
  getPlacedHomeWidgets,
  isWidgetsSupported,
  requestPinHomeWidget,
} from '@/features/home-widgets/native';
import { getZodiacSignMeta } from '@/features/horoscope/model';
import { useHoroscope } from '@/features/horoscope/provider';
import { ZodiacGlyph } from '@/features/horoscope/zodiac-glyph';
import { HOROSCOPE_WIDGET_COPY } from '@/features/horoscope/widget';
import { activeSession, selectedMantra, todayTarget } from '@/features/jaap/model';
import { useJaap } from '@/features/jaap/provider';
import { dayKey, shiftDay } from '@/features/progress/model';
import { useProgress } from '@/features/progress/provider';
import { growthStage } from '@/features/progress/tree/model';
import { TourHelpButton, TourTarget, useScreenTour } from '@/features/screen-tour';
import type { AppLanguage } from '@/i18n/model';
import { useLanguage } from '@/i18n/provider';
import { taskDisplayTitle } from '@/i18n/task-copy';
import { useContent } from '@/state/content-store';
import { useMusicPlayer } from '@/state/music-player-store';
import { useRitual } from '@/state/ritual-store';
import { useTasks } from '@/state/tasks-store';
import { localizedHoroscopeText } from '@/services/horoscope';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  Check,
  CheckCircle2,
  Info,
  Music,
  Plus,
  Star,
  Sun,
  Trophy,
} from 'lucide-react-native';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { toneLabel } from '../../shared/content';

type WidgetId =
  | 'shloka'
  | 'horoscope'
  | 'jaap'
  | 'growth'
  | 'intentions'
  | 'alarm'
  | 'pause'
  | 'quiz'
  | 'listening';

type FilterTab = 'all' | 'added';
type LocalizedString = Record<AppLanguage, string>;

interface WidgetMeta {
  id: WidgetId;
  name: LocalizedString;
  description: LocalizedString;
}

const WIDGETS: readonly WidgetMeta[] = [
  {
    id: 'shloka',
    name: { en: 'Daily Shloka', hi: 'दैनिक श्लोक', hinglish: 'Daily Shloka' },
    description: {
      en: 'Read today’s Gita shloka and its simple meaning on your phone screen.',
      hi: 'अपने फ़ोन की मुख्य स्क्रीन पर आज का गीता श्लोक और उसका सरल अर्थ पढ़ें।',
      hinglish: 'Apne phone ki main screen par aaj ka Gita shloka aur uska saral arth padhein.',
    },
  },
  {
    id: 'horoscope',
    name: {
      en: HOROSCOPE_WIDGET_COPY.en.title,
      hi: HOROSCOPE_WIDGET_COPY.hi.title,
      hinglish: HOROSCOPE_WIDGET_COPY.hinglish.title,
    },
    description: {
      en: HOROSCOPE_WIDGET_COPY.en.description,
      hi: HOROSCOPE_WIDGET_COPY.hi.description,
      hinglish: HOROSCOPE_WIDGET_COPY.hinglish.description,
    },
  },
  {
    id: 'jaap',
    name: { en: 'My Jaap', hi: 'मेरा जाप', hinglish: 'Mera Jaap' },
    description: {
      en: 'See how many chants you finished today and open your mala in one tap.',
      hi: 'आज आपने कितने जाप किए यह देखें और एक टैप में अपनी माला खोलें।',
      hinglish: 'Aaj aapne kitne jaap kiye yeh dekhein aur ek tap mein mala kholein.',
    },
  },
  {
    id: 'growth',
    name: { en: 'My Growth Tree', hi: 'मेरा साधना वृक्ष', hinglish: 'Mera Sadhana Tree' },
    description: {
      en: 'Watch your tree grow day by day as you keep up your daily practice.',
      hi: 'अपनी रोज़ की साधना के साथ अपने वृक्ष को बढ़ते हुए देखें।',
      hinglish: 'Apni roz ki sadhana ke saath apne tree ko badhte hue dekhein.',
    },
  },
  {
    id: 'intentions',
    name: { en: 'Today’s Intentions', hi: 'आज के संकल्प', hinglish: 'Aaj ke Sankalp' },
    description: {
      en: 'Keep today’s tasks in sight so you never forget a morning or evening plan.',
      hi: 'आज के ज़रूरी काम सामने रखें ताकि कोई योजना छूटे नहीं।',
      hinglish: 'Aaj ke zaroori kaam saamne rakhein taaki koi plan chhoote nahi.',
    },
  },
  {
    id: 'alarm',
    name: { en: 'Next Morning Alarm', hi: 'अगला सुबह का अलार्म', hinglish: 'Agla Morning Alarm' },
    description: {
      en: 'Check your next wake-up alarm time at a glance and change it easily.',
      hi: 'एक नज़र में देखें कि आपका अगला अलार्म कब बजेगा और आसानी से बदलें।',
      hinglish: 'Ek nazar mein dekhein aapka agla alarm kab bajega aur aasani se badlein.',
    },
  },
  {
    id: 'pause',
    name: { en: 'One-Minute Pause', hi: 'एक मिनट का विराम', hinglish: 'Ek Minute Pause' },
    description: {
      en: 'Open a calm 1-minute breathing exercise whenever you want to relax.',
      hi: 'जब भी मन शांत करना हो, एक टैप में 1 मिनट का श्वास अभ्यास शुरू करें।',
      hinglish: 'Jab bhi mann shaant karna ho, ek tap mein 1 minute ka breathing abhyas shuru karein.',
    },
  },
  {
    id: 'quiz',
    name: { en: 'Daily Quiz', hi: 'दैनिक क्विज़', hinglish: 'Aaj ki Quiz' },
    description: {
      en: 'Play 5 gentle Gita & culture questions or continue where you stopped.',
      hi: 'गीता और संस्कृति के 5 सरल प्रश्न खेलें या अधूरी क्विज़ पूरी करें।',
      hinglish: 'Gita aur sanskriti ke 5 saral sawal khelein ya adhoori quiz poori karein.',
    },
  },
  {
    id: 'listening',
    name: { en: 'Continue Listening', hi: 'सुनना जारी रखें', hinglish: 'Sunte Rahein' },
    description: {
      en: 'Continue listening to your bhajan, mantra, or flute music right away.',
      hi: 'अपना भजन, मंत्र या बाँसुरी संगीत वहीं से फिर सुनें जहाँ छोड़ा था।',
      hinglish: 'Apna bhajan, mantra ya bansuri music wahin se phir sunein jahan chhoda tha.',
    },
  },
];

const ASSETS = {
  diya: require('../../modules/morning-alarm/android/src/main/res/drawable-nodpi/daily_shloka_diya.png'),
  mala: require('../../modules/morning-alarm/android/src/main/res/drawable-nodpi/widget_mala_preview.png'),
  tree: require('../../modules/morning-alarm/android/src/main/res/drawable-nodpi/widget_tree_preview.jpg'),
  intentions: require('../../modules/morning-alarm/android/src/main/res/drawable-nodpi/ritual_widget_intentions.webp'),
  alarm: require('../../modules/morning-alarm/android/src/main/res/drawable-nodpi/ritual_widget_alarm.webp'),
  pause: require('../../modules/morning-alarm/android/src/main/res/drawable-nodpi/ritual_widget_pause.webp'),
};

const SCREEN_COPY = {
  en: {
    eyebrow: 'PHONE HOME SCREEN',
    title: 'Widgets',
    guideTitle: 'How it works in 3 easy steps',
    steps: [
      '1. Look at the cards below and pick one you like.',
      '2. Tap the orange Add to Phone Screen button.',
      '3. Tap Add when your phone asks to confirm.',
    ],
    activeSummary: (added: number, total: number) =>
      `${added} of ${total} already on your phone screen`,
    filterAll: (total: number) => `All (${total})`,
    filterAdded: (added: number) => `On my screen (${added})`,
    suggested: 'Recommended',
    added: 'On your screen',
    add: 'Add to Phone Screen',
    addAnother: 'Add another copy',
    adding: 'Opening…',
    manualTitle: 'Did not see the popup?',
    manualBody:
      'On your phone’s main screen, press and hold an empty spot, tap Widgets, find Aarambh, and drag the card you want onto your screen.',
    androidOnlyTitle: 'Available on Android phones',
    androidOnlyBody: 'Home screen widgets are currently available on Android phones.',
  },
  hi: {
    eyebrow: 'फ़ोन मुख्य स्क्रीन',
    title: 'विजेट',
    guideTitle: '3 आसान चरणों में जोड़ें',
    steps: [
      '1. नीचे अपनी पसंद का कोई कार्ड चुनें।',
      '2. नारंगी “फ़ोन स्क्रीन पर जोड़ें” बटन दबाएँ।',
      '3. फ़ोन के पूछने पर “जोड़ें” (Add) दबाएँ।',
    ],
    activeSummary: (added: number, total: number) =>
      `${total} में से ${added} आपके फ़ोन की स्क्रीन पर हैं`,
    filterAll: (total: number) => `सभी (${total})`,
    filterAdded: (added: number) => `स्क्रीन पर (${added})`,
    suggested: 'सुझाया गया',
    added: 'स्क्रीन पर है',
    add: 'फ़ोन स्क्रीन पर जोड़ें',
    addAnother: 'एक और जोड़ें',
    adding: 'खुल रहा है…',
    manualTitle: 'अगर पॉपअप न दिखे तो?',
    manualBody:
      'अपने फ़ोन की मुख्य स्क्रीन पर खाली जगह को दबाकर रखें, विजेट चुनें, फिर आरंभ (Aarambh) में जाकर मनपसंद कार्ड खींचकर लगाएँ।',
    androidOnlyTitle: 'केवल Android फ़ोन पर',
    androidOnlyBody: 'होम स्क्रीन विजेट अभी केवल Android फ़ोन पर उपलब्ध हैं।',
  },
  hinglish: {
    eyebrow: 'PHONE HOME SCREEN',
    title: 'Widgets',
    guideTitle: '3 aasaan steps mein jodein',
    steps: [
      '1. Neeche apni pasand ka koi bhi card chunein.',
      '2. Orange “Phone screen par jodein” button dabayein.',
      '3. Phone pooche to “Add” par tap karein.',
    ],
    activeSummary: (added: number, total: number) =>
      `${total} mein se ${added} aapki phone screen par hain`,
    filterAll: (total: number) => `Sabhi (${total})`,
    filterAdded: (added: number) => `Screen par (${added})`,
    suggested: 'Suggested',
    added: 'Screen par hai',
    add: 'Phone screen par jodein',
    addAnother: 'Ek aur jodein',
    adding: 'Khul raha hai…',
    manualTitle: 'Agar popup na dikhe to?',
    manualBody:
      'Apne phone ki main screen par khaali jagah daba kar rakhein, Widgets chunein, aur Aarambh se apna card drag karke rakhein.',
    androidOnlyTitle: 'Sirf Android phone par',
    androidOnlyBody: 'Home screen widgets abhi sirf Android phones par available hain.',
  },
} as const;

function firstSentence(text: string) {
  const trimmed = text.trim();
  return trimmed.match(/^.*?(?:[।॥]|[.!?](?=\s|$))/su)?.[0] || trimmed;
}

function formatAlarmDisplay(value: string) {
  const [rawHour = '6', minute = '30'] = value.split(':');
  const hour = Number(rawHour);
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
}

export default function Widgets() {
  const { widget } = useLocalSearchParams<{ widget?: string }>();
  const { language, text: translateText, formatNumber, formatDate } = useLanguage();
  const { width, fontScale } = useWindowDimensions();
  const isCompact = width < 360 || fontScale >= 1.25;
  const copy = SCREEN_COPY[language];

  const [added, setAdded] = useState<string[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const requesting = useRef(false);

  useScreenTour('widgets', { enabled: isWidgetsSupported });

  // Live store snapshots for clear, familiar previews
  const { practice } = useContent();
  const { selectedSign, daily } = useHoroscope();
  const jaap = useJaap();
  const { progress: dailyProgress, today } = useProgress();
  const { tasks, done } = useTasks();
  const legacyAlarm = useRitual();
  const [alarmSnapshot, setAlarmSnapshot] = useState<AlarmHomeSnapshot>();
  useFocusEffect(useCallback(() => {
    if (!supportsMultipleAlarms) return;
    let active = true;
    void getAlarmHomeSnapshot().then(snapshot => { if (active) setAlarmSnapshot(snapshot); }).catch(() => undefined);
    return () => { active = false; };
  }, []));
  const alarmTime = alarmSnapshot?.scheduledAt
    ? new Date(alarmSnapshot.scheduledAt).toTimeString().slice(0, 5) : legacyAlarm.alarmTime;
  const alarmTone = alarmSnapshot?.config?.tone.key ?? legacyAlarm.alarmTone;
  const alarmEnabled = supportsMultipleAlarms ? !!alarmSnapshot?.scheduled : legacyAlarm.alarmEnabled;
  const { currentTrack, positionMs, durationMs } = useMusicPlayer(false);

  useFocusEffect(
    useCallback(() => {
      if (!isWidgetsSupported) return;
      let active = true;
      const refresh = () => {
        void getPlacedHomeWidgets().then((ids) => {
          if (active) setAdded(ids);
          if (ids.length) return stopWidgetInvitationAfterPlacement();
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

  const orderedWidgets = useMemo(() => {
    const base = filter === 'added' && added.length > 0
      ? WIDGETS.filter((item) => added.includes(item.id))
      : [...WIDGETS];
    if (!widget) return base;
    return [...base].sort((a, b) => Number(b.id === widget) - Number(a.id === widget));
  }, [filter, added, widget]);

  async function handlePin(id: WidgetId) {
    if (requesting.current) return;
    requesting.current = true;
    setBusyId(id);
    track('control_used', { area: 'widgets', control: `pin_${id}` });
    try {
      const requested = await requestPinHomeWidget(id);
      if (!requested) {
        Alert.alert(copy.manualTitle, copy.manualBody);
      }
    } finally {
      requesting.current = false;
      setBusyId(null);
    }
  }

  // Derived live preview values
  const jaapDate = dayKey(new Date(), jaap.timezone);
  const jaapSession = activeSession(jaap.state);
  const jaapMantra = jaapSession?.mantra ?? selectedMantra(jaap.state);
  const jaapTarget = todayTarget(jaap.state, jaapDate);
  const jaapRatio = Math.min(1, jaapTarget.count / Math.max(1, jaapTarget.target));

  const treeLevel = dailyProgress ? growthStage(dailyProgress.tree.level) : 7;
  const treeCycle = dailyProgress?.tree.cycle ?? 1;
  const streak = dailyProgress?.current ?? 7;
  const dayData = dailyProgress?.days[today];
  const goalsDone = dailyProgress ? Number(!!dayData?.ritual) + Number(!!dayData?.quiz) : 1;
  const weekDots = dailyProgress && today
    ? Array.from({ length: 7 }, (_, i) => !!dailyProgress.days[shiftDay(today, i - 6)]?.rewarded)
    : [true, true, true, false, true, false, false];

  const totalTasks = tasks.length;
  const undoneTasks = tasks.filter((task) => !task.done).slice(0, 3);
  const alarmFormatted = formatAlarmDisplay(alarmTime);
  const listeningProgress =
    currentTrack && durationMs > 0
      ? Math.min(1, Math.max(0.05, positionMs / durationMs))
      : 0;

  const renderWidgetMockup = (id: WidgetId) => {
    switch (id) {
      case 'shloka': {
        const chapterRef =
          practice.chapter > 0 && (practice.kind ?? 'gita') === 'gita'
            ? `Gita ${practice.chapter}.${practice.verse}`
            : practice.referenceLabel ?? 'Gita 18.66';
        return (
          <View style={m.card}>
            <View style={m.rowBetween}>
              <View style={[m.rowCenter, m.flexMinZero]}>
                <View style={m.diyaWrap}>
                  <Image source={ASSETS.diya} style={m.diyaImg} resizeMode="contain" />
                </View>
                <TextR style={m.shlokaTitle} numberOfLines={1}>Daily Shloka</TextR>
              </View>
              <View style={[m.accentPill, s.noShrink]}>
                <TextR style={m.accentPillText}>{chapterRef}</TextR>
              </View>
            </View>
            <TextR style={m.shlokaVerse} numberOfLines={3}>
              {practice.sanskrit}
            </TextR>
            <TextR style={m.shlokaSummary} numberOfLines={2}>
              {firstSentence(practice.meaning)}
            </TextR>
            <View style={m.shlokaCta}>
              <TextR style={m.shlokaCtaText}>Read full meaning ↗</TextR>
            </View>
          </View>
        );
      }

      case 'horoscope': {
        const widgetCopy = HOROSCOPE_WIDGET_COPY[language];
        const sign = selectedSign ? getZodiacSignMeta(selectedSign) : null;
        const reading = daily.reading;
        const localized = reading ? localizedHoroscopeText(reading, language) : null;
        const date = reading ? formatDate(new Date(`${reading.date}T12:00:00`), {
          day: 'numeric', month: 'short',
        }) : null;
        const status = [
          daily.stale ? widgetCopy.last : '',
          localized && !localized.isTranslated ? widgetCopy.english : '',
        ].filter(Boolean).join(' · ');
        const headerTitle = sign ? `${sign.shortName[language]} · ${widgetCopy.title}` : widgetCopy.title;
        return (
          <View style={m.card}>
            <View style={m.rowBetween}>
              <View style={[m.rowCenter, { flex: 1, minWidth: 0, marginRight: 8 }]}>
                {sign ? (
                  <View style={s.noShrink}>
                    <ZodiacGlyph sign={sign.id} size={26} />
                  </View>
                ) : (
                  <View style={[{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FCE9C8' }, s.noShrink]}>
                    <Sun size={15} color={C.primary} />
                  </View>
                )}
                <TextR style={[m.shlokaTitle, { marginLeft: 8, flexShrink: 1 }]} numberOfLines={1}>
                  {headerTitle}
                </TextR>
              </View>
              {date && (
                <View style={[m.accentPill, s.noShrink]}>
                  <TextR style={m.accentPillText}>{date}</TextR>
                </View>
              )}
            </View>
            {status ? <TextR style={[m.accentPillText, { marginTop: 6 }]}>{status}</TextR> : null}
            <TextR style={m.shlokaSummary} numberOfLines={3}>
              {localized ? localized.text : widgetCopy.description}
            </TextR>
            <View style={m.shlokaCta}>
              <TextR style={m.shlokaCtaText}>
                {!sign ? widgetCopy.choose : reading ? widgetCopy.read : widgetCopy.load}
              </TextR>
            </View>
          </View>
        );
      }

      case 'jaap': {
        const primary = jaapMantra.text || jaapMantra.name;
        const secondary = `${formatNumber(jaapTarget.count)} / ${formatNumber(jaapTarget.target)} chants today`;
        const cta = jaapSession ? 'Continue Jaap ↗' : 'Start Jaap ↗';
        return (
          <View style={[m.card, m.rowCenter, isCompact && m.rowWrap, { gap: 12 }]}>
            <View style={m.wideArtBox}>
              <Image source={ASSETS.mala} style={{ width: 62, height: 48 }} resizeMode="contain" />
            </View>
            <View style={m.flexMinZero}>
              <TextR style={m.kicker}>MY JAAP</TextR>
              <TextR style={m.primary} numberOfLines={1}>{primary}</TextR>
              <TextR style={m.secondary} numberOfLines={1}>{secondary}</TextR>
              <View style={m.meterTrack}>
                <View style={[m.meterFill, { width: `${Math.max(8, jaapRatio * 100)}%` }]} />
              </View>
              <View style={m.ctaPill}>
                <TextR style={m.ctaPillText}>{cta}</TextR>
              </View>
            </View>
          </View>
        );
      }

      case 'growth': {
        const primary = `Tree ${formatNumber(treeCycle)} · Level ${formatNumber(treeLevel)} / 30`;
        const secondary = `${formatNumber(streak)}-day streak · ${formatNumber(goalsDone)}/2 goals`;
        return (
          <View style={[m.card, m.rowCenter, isCompact && m.rowWrap, { gap: 12 }]}>
            <View style={m.wideArtBox}>
              <Image source={ASSETS.tree} style={{ width: 64, height: 54, borderRadius: 8 }} resizeMode="cover" />
            </View>
            <View style={m.flexMinZero}>
              <TextR style={m.kicker}>MY GROWTH TREE</TextR>
              <TextR style={m.primary} numberOfLines={1}>{primary}</TextR>
              <TextR style={m.secondary} numberOfLines={1}>{secondary}</TextR>
              <View style={m.meterTrack}>
                <View style={[m.meterFill, { width: `${Math.max(8, (goalsDone / 2) * 100)}%` }]} />
              </View>
              <View style={m.dotsRow}>
                {weekDots.map((hit, idx) => (
                  <View key={idx} style={[m.dot, hit ? m.dotDone : m.dotEmpty]} />
                ))}
              </View>
              <View style={m.ctaPill}>
                <TextR style={m.ctaPillText}>View growth ↗</TextR>
              </View>
            </View>
          </View>
        );
      }

      case 'intentions': {
        const displayRows =
          undoneTasks.length > 0
            ? undoneTasks.map((t) => taskDisplayTitle(t, language))
            : totalTasks > 0
              ? []
              : ['Read 1 Gita Verse', '10 min Meditation'];
        const summaryText =
          totalTasks > 0
            ? `${formatNumber(done)} of ${formatNumber(totalTasks)} done`
            : '2 plans for today';
        const ratio = totalTasks > 0 ? done / totalTasks : 0.33;
        return (
          <View style={m.card}>
            <View style={m.rowBetween}>
              <TextR style={m.kicker}>TODAY’S INTENTIONS</TextR>
              <View style={m.smallArtBox}>
                <Image source={ASSETS.intentions} style={{ width: 26, height: 26 }} resizeMode="contain" />
              </View>
            </View>
            <TextR style={m.secondary}>{summaryText}</TextR>
            <View style={m.meterTrack}>
              <View style={[m.meterFill, { width: `${Math.max(10, ratio * 100)}%` }]} />
            </View>
            <View style={{ gap: 5, marginTop: 7 }}>
              {displayRows.map((rowTitle, i) => (
                <View key={i} style={m.taskPill}>
                  <TextR style={m.taskCircle}>○</TextR>
                  <TextR style={m.taskText} numberOfLines={1}>{rowTitle}</TextR>
                </View>
              ))}
            </View>
            <View style={[m.rowCenter, m.rowWrap, { gap: 6, marginTop: 8 }]}>
              <View style={[m.ctaPill, m.intentionsPill]}>
                <TextR style={m.ctaPillText} numberOfLines={1}>
                  ☀ {alarmEnabled ? alarmFormatted : 'Alarm off'}
                </TextR>
              </View>
              <View style={[m.ctaPill, m.intentionsPill]}>
                <TextR style={m.ctaPillText} numberOfLines={1}>1-min pause ↗</TextR>
              </View>
            </View>
          </View>
        );
      }

      case 'alarm': {
        const primary = alarmEnabled ? alarmFormatted : 'Alarm off';
        const detail = alarmEnabled
          ? `Next · ${translateText(toneLabel(alarmTone))}`
          : 'Review your morning alarm';
        return (
          <View style={[m.card, m.compactCard]}>
            <View style={m.rowBetween}>
              <TextR style={m.kicker}>NEXT MORNING ALARM</TextR>
              <View style={m.smallArtBox}>
                <Image source={ASSETS.alarm} style={{ width: 26, height: 26 }} resizeMode="contain" />
              </View>
            </View>
            <TextR style={m.primary} numberOfLines={1}>{primary}</TextR>
            <TextR style={m.secondary} numberOfLines={1}>{detail}</TextR>
            <View style={m.ctaPill}>
              <TextR style={m.ctaPillText}>{alarmEnabled ? 'Edit alarm ↗' : 'Set alarm ↗'}</TextR>
            </View>
          </View>
        );
      }

      case 'pause':
        return (
          <View style={[m.card, m.compactCard]}>
            <View style={m.rowBetween}>
              <TextR style={m.kicker}>ONE-MINUTE PAUSE</TextR>
              <View style={m.smallArtBox}>
                <Image source={ASSETS.pause} style={{ width: 26, height: 26 }} resizeMode="contain" />
              </View>
            </View>
            <TextR style={m.primary}>1:00</TextR>
            <TextR style={m.secondary} numberOfLines={1}>Inhale gently · Exhale slowly</TextR>
            <View style={m.ctaPill}>
              <TextR style={m.ctaPillText}>Start breathing ↗</TextR>
            </View>
          </View>
        );

      case 'quiz':
        return (
          <View style={[m.card, m.compactCard]}>
            <View style={m.rowBetween}>
              <TextR style={m.kicker}>DAILY QUIZ</TextR>
              <View style={m.iconBadge}>
                <Trophy size={16} color={C.primary} strokeWidth={2.2} />
              </View>
            </View>
            <TextR style={m.primary} numberOfLines={1}>Today’s quest</TextR>
            <TextR style={m.secondary} numberOfLines={1}>5 questions to explore</TextR>
            <View style={m.ctaPill}>
              <TextR style={m.ctaPillText}>Start quiz ↗</TextR>
            </View>
          </View>
        );

      case 'listening': {
        const hasTrack = currentTrack?.availability === 'available';
        return (
          <View style={[m.card, { maxWidth: 280 }]}>
            <View style={m.rowBetween}>
              <TextR style={m.kicker}>CONTINUE LISTENING</TextR>
              <View style={m.iconBadge}>
                <Music size={16} color={C.primary} strokeWidth={2.2} />
              </View>
            </View>
            <TextR style={m.primary} numberOfLines={1}>
              {hasTrack ? currentTrack.title : 'Explore sacred audio'}
            </TextR>
            <TextR style={m.secondary} numberOfLines={1}>
              {hasTrack ? currentTrack.artist || 'Pick up where you left off' : 'Chants, music & more'}
            </TextR>
            {hasTrack && listeningProgress > 0 && (
              <View style={m.meterTrack}>
                <View style={[m.meterFill, { width: `${listeningProgress * 100}%` }]} />
              </View>
            )}
            <View style={m.ctaPill}>
              <TextR style={m.ctaPillText}>{hasTrack ? 'Resume ↗' : 'Open Library ↗'}</TextR>
            </View>
          </View>
        );
      }
    }
  };

  return (
    <Screen contentStyle={isCompact ? s.screenContentCompact : undefined}>
      <Header
        title={copy.title}
        eyebrow={copy.eyebrow}
        back
        responsive
        showActions={false}
        rightAction={isWidgetsSupported ? <TourHelpButton screenId="widgets" /> : undefined}
      />

      {!isWidgetsSupported ? (
        <View style={[s.noticeCard, isCompact && s.cardCompact]}>
          <Info size={24} color={C.primary} style={s.noShrink} />
          <TextR serif style={s.noticeTitle}>{copy.androidOnlyTitle}</TextR>
          <TextR style={s.noticeBody}>{copy.androidOnlyBody}</TextR>
        </View>
      ) : (
        <View style={s.list}>
          {/* Simple 3-Step Guide Banner */}
          <View style={[s.heroCard, isCompact && s.cardCompact]}>
            <TextR serif style={s.heroTitle}>
              {copy.guideTitle}
            </TextR>
            <View style={s.stepsList}>
              {copy.steps.map((stepText) => (
                <TextR key={stepText} style={s.stepLine}>
                  {stepText}
                </TextR>
              ))}
            </View>

            {added.length > 0 && (
              <View style={s.statusBanner}>
                <CheckCircle2 size={16} color={C.greenDark} style={s.noShrink} />
                <TextR style={s.statusBannerText}>
                  {copy.activeSummary(added.length, WIDGETS.length)}
                </TextR>
              </View>
            )}

            {added.length > 0 && (
              <View style={s.filterRow}>
                {(
                  [
                    { id: 'all', label: copy.filterAll(WIDGETS.length) },
                    { id: 'added', label: copy.filterAdded(added.length) },
                  ] as const
                ).map((tab) => {
                  const active = filter === tab.id;
                  return (
                    <Pressable
                      key={tab.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setFilter(tab.id)}
                      style={[s.filterChip, active && s.filterChipActive]}
                    >
                      <TextR style={[s.filterChipText, active && s.filterChipTextActive]}>
                        {tab.label}
                      </TextR>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* Widget Cards */}
          {orderedWidgets.map((item, idx) => {
            const placed = added.includes(item.id);
            const isSuggested = widget === item.id;
            const isBusy = busyId === item.id;
            const name = item.name[language];

            const previewStage = (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[s.previewStage, isCompact && s.previewStageCompact]}
              >
                {renderWidgetMockup(item.id)}
              </View>
            );

            const actionButton = (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${placed ? copy.addAnother : copy.add} · ${name}`}
                disabled={busyId !== null}
                onPress={() => {
                  void handlePin(item.id);
                }}
                style={({ pressed }) => [
                  s.addBtn,
                  placed && s.addBtnPlaced,
                  busyId !== null && !isBusy && s.addBtnDisabled,
                  pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
                ]}
              >
                {isBusy ? (
                  <ActivityIndicator size="small" color={placed ? C.primary : C.white} style={s.noShrink} />
                ) : placed ? (
                  <Check size={19} color={C.primary} strokeWidth={2.6} style={s.noShrink} />
                ) : (
                  <Plus size={19} color={C.white} strokeWidth={2.7} style={s.noShrink} />
                )}
                <TextR style={[s.addBtnText, placed && s.addBtnTextPlaced]}>
                  {isBusy ? copy.adding : placed ? copy.addAnother : copy.add}
                </TextR>
              </Pressable>
            );

            return (
              <View
                key={item.id}
                style={[s.widgetCard, isCompact && s.cardCompact, isSuggested && s.widgetCardHighlighted]}
              >
                <View style={s.cardTopHighlight} />

                <View style={s.cardHeader}>
                  {(isSuggested || placed) && (
                    <View style={s.badgeRow}>
                      {isSuggested && (
                        <View style={s.suggestedBadge}>
                          <Star size={12} color={C.primary} style={s.noShrink} />
                          <TextR style={s.suggestedBadgeText}>{copy.suggested}</TextR>
                        </View>
                      )}
                      {placed && (
                        <View style={s.addedBadge}>
                          <CheckCircle2 size={13} color={C.greenDark} style={s.noShrink} />
                          <TextR style={s.addedBadgeText}>{copy.added}</TextR>
                        </View>
                      )}
                    </View>
                  )}
                  <TextR serif accessibilityRole="header" style={s.cardTitle}>
                    {name}
                  </TextR>
                  <TextR style={s.cardDesc}>{item.description[language]}</TextR>
                </View>

                {idx === 0 ? (
                  <TourTarget id="widgets.preview">{previewStage}</TourTarget>
                ) : (
                  previewStage
                )}

                {idx === 0 ? (
                  <TourTarget id="widgets.add">{actionButton}</TourTarget>
                ) : (
                  actionButton
                )}
              </View>
            );
          })}

          {/* Manual Placement Help */}
          <View style={[s.manualCard, isCompact && s.cardCompact]}>
            <View style={s.manualHeader}>
              <Info size={18} color={C.primary} style={s.noShrink} />
              <TextR style={s.manualTitle}>{copy.manualTitle}</TextR>
            </View>
            <TextR style={s.manualBody}>{copy.manualBody}</TextR>
          </View>
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  screenContentCompact: {
    paddingHorizontal: 14,
  },
  cardCompact: {
    padding: 14,
    borderRadius: 20,
  },
  noShrink: {
    flexShrink: 0,
  },
  list: {
    gap: 18,
    paddingTop: 4,
  },
  heroCard: {
    backgroundColor: '#FFF8F2',
    borderRadius: 24,
    padding: 18,
    gap: 12,
    borderWidth: 1.5,
    borderColor: '#F3DFCF',
    borderBottomColor: '#DFBFA8',
    borderBottomWidth: 3,
  },
  heroTitle: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '700',
    color: C.ink,
  },
  stepsList: {
    gap: 6,
  },
  stepLine: {
    fontSize: 15,
    lineHeight: 23,
    color: C.inkSoft,
    fontWeight: '500',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E5F5E9',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
  },
  statusBannerText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    color: C.greenDark,
    flex: 1,
    minWidth: 0,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 2,
  },
  filterChip: {
    maxWidth: '100%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#FFF5EC',
    borderWidth: 1,
    borderColor: 'rgba(168, 71, 12, 0.18)',
  },
  filterChipActive: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  filterChipText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    color: C.inkSoft,
    flexShrink: 1,
  },
  filterChipTextActive: {
    color: C.white,
  },
  widgetCard: {
    backgroundColor: '#FFFAF5',
    borderRadius: 24,
    padding: 18,
    gap: 14,
    borderWidth: 1.5,
    borderColor: '#F4E1D1',
    borderBottomColor: '#DFBFA8',
    borderBottomWidth: 3,
  },
  widgetCardHighlighted: {
    borderColor: '#E56B27',
    borderTopWidth: 2,
  },
  cardTopHighlight: {
    height: 0,
  },
  cardHeader: {
    gap: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  suggestedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#FFEBDC',
  },
  suggestedBadgeText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
    color: C.primary,
    flexShrink: 1,
  },
  addedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#E5F5E9',
  },
  addedBadgeText: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '800',
    color: C.greenDark,
    flexShrink: 1,
  },
  cardTitle: {
    fontSize: 22,
    lineHeight: 29,
    color: C.ink,
    fontWeight: '700',
  },
  cardDesc: {
    fontSize: 15,
    lineHeight: 23,
    color: C.inkSoft,
  },
  previewStage: {
    backgroundColor: '#ECDDD0',
    borderRadius: 20,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DEC8B6',
  },
  previewStageCompact: {
    padding: 10,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.primary,
    minHeight: 54,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderBottomWidth: 2.5,
    borderBottomColor: '#7D3206',
  },
  addBtnPlaced: {
    backgroundColor: '#FFF3E8',
    borderWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: '#D98E62',
    borderBottomColor: '#D98E62',
  },
  addBtnDisabled: {
    opacity: 0.6,
  },
  addBtnText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    color: C.white,
    flexShrink: 1,
    textAlign: 'center',
  },
  addBtnTextPlaced: {
    color: C.primary,
  },
  manualCard: {
    backgroundColor: '#FEECE0',
    borderRadius: 20,
    padding: 18,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E8C5AE',
  },
  manualHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  manualTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    lineHeight: 22,
    fontWeight: '800',
    color: C.ink,
  },
  manualBody: {
    fontSize: 14.5,
    lineHeight: 22,
    color: C.inkSoft,
  },
  noticeCard: {
    backgroundColor: '#FFF8F2',
    borderRadius: 24,
    padding: 22,
    gap: 10,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: '#F3DFCF',
  },
  noticeTitle: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '700',
    color: C.ink,
  },
  noticeBody: {
    fontSize: 15.5,
    lineHeight: 23,
    color: C.inkSoft,
  },
});

// Faithful React Native replicas of the native Android RemoteViews widgets
const m = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: '#FFFAF3',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E7CCB7',
    borderBottomWidth: 2,
    borderBottomColor: '#D8B79D',
  },
  compactCard: {
    maxWidth: 220,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  rowWrap: {
    flexWrap: 'wrap',
  },
  flexMinZero: {
    flex: 1,
    minWidth: 0,
  },
  intentionsPill: {
    flexGrow: 1,
    flexBasis: 100,
    minWidth: 0,
    marginTop: 0,
    alignItems: 'center',
  },
  diyaWrap: {
    width: 24,
    height: 24,
    flexShrink: 0,
    borderRadius: 7,
    backgroundColor: '#FDE8D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  diyaImg: {
    width: 16,
    height: 16,
  },
  shlokaTitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    color: '#5F2A10',
    flexShrink: 1,
  },
  accentPill: {
    maxWidth: '100%',
    backgroundColor: '#FDE8D5',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  accentPillText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
    color: '#934411',
  },
  shlokaVerse: {
    marginTop: 7,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '700',
    color: '#381F12',
  },
  shlokaSummary: {
    marginTop: 4,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#674936',
  },
  shlokaCta: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginTop: 8,
    backgroundColor: '#FDE8D5',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
  },
  shlokaCtaText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
    color: '#9C420B',
    flexShrink: 1,
  },
  kicker: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#C25314',
    flexShrink: 1,
  },
  smallArtBox: {
    width: 34,
    height: 34,
    flexShrink: 0,
    borderRadius: 10,
    backgroundColor: '#FDE8D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wideArtBox: {
    width: 78,
    height: 78,
    flexShrink: 0,
    borderRadius: 14,
    backgroundColor: '#FDE8D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: {
    width: 32,
    height: 32,
    flexShrink: 0,
    borderRadius: 10,
    backgroundColor: '#FDE8D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    marginTop: 3,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    color: '#2B180E',
  },
  secondary: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 17,
    color: '#6E4E37',
  },
  meterTrack: {
    marginTop: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: '#EFE0D1',
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#E56B27',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotDone: {
    backgroundColor: '#4B713D',
  },
  dotEmpty: {
    backgroundColor: '#C8AE96',
  },
  ctaPill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginTop: 8,
    backgroundColor: '#C25314',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ctaPillText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  taskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#F6E8DA',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  taskCircle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#C25314',
  },
  taskText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#381F12',
  },
});
