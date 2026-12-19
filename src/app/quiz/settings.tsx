import { trackControl } from '@/analytics/events';
import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  Globe,
  Type,
  Vibrate,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react-native';

import { useQuiz } from '@/features/quiz/provider';
import { confirmAction } from '@/features/quiz/actions';
import { Button, Copy, Panel, QuizScreen, useCopy, useQuizTextScale } from '@/features/quiz/ui';
import { LanguagePicker } from '@/i18n/language-picker';
import { C } from '@/constants/ritual-theme';
import { TourTarget, useScreenTour } from '@/features/screen-tour';

export default function Settings() {
  const { bank, progress, busy, commit, reset } = useQuiz();
  const t = useCopy();
  const { width } = useWindowDimensions();
  const textScale = useQuizTextScale();
  useScreenTour('quiz-settings', { enabled: !!progress });
  const useThreeColTextSize = width >= 440 && textScale <= 1.05;
  const stackTextSize = width < 340;

  return (
    <QuizScreen
      title={t('Quiz Settings', 'क्विज़ सेटिंग्स')}
      subtitle={t('Preferences & Storage', 'प्राथमिकताएं व डेटा')}
      helpScreenId="quiz-settings"
    >
      {/* Language Section */}
      <Panel style={s.sectionPanel}>
        <View style={s.sectionHeader}>
          <Globe size={20} color={C.primary} />
          <Copy title style={s.sectionTitle}>
            {t('App & Quiz Language', 'भाषा चयन')}
          </Copy>
        </View>
        <LanguagePicker />
      </Panel>

      {/* Text Size Customization */}
      <TourTarget id="quizSettings.options" style={{ gap: 12 }}>
      <Panel style={s.sectionPanel}>
        <View style={s.sectionHeader}>
          <Type size={20} color={C.primary} />
          <Copy title style={s.sectionTitle}>
            {t('Text Size', 'अक्षर आकार')}
          </Copy>
        </View>
        <View style={[s.textSizeRow, !useThreeColTextSize && s.textSizeWrapRow]}>
          {(['standard', 'large', 'extra'] as const).map(textSize => (
            <Button
              key={textSize}
              compact
              numberOfLines={1}
              label={
                {
                  standard: t('Standard', 'सामान्य'),
                  large: t('Large', 'बड़ा'),
                  extra: t('Extra large', 'बहुत बड़ा'),
                }[textSize]
              }
              selected={progress?.settings.textSize === textSize}
              disabled={busy}
              style={
                useThreeColTextSize
                  ? s.flexTextSizeBtn
                  : stackTextSize
                  ? s.fullTextSizeBtn
                  : s.wrapTextSizeBtn
              }
              onPress={() => {
                void commit(p => ({
                  ...p,
                  settings: { ...p.settings, textSize },
                })).then(saved => { if (saved) trackControl('quiz_settings', 'text_size_changed'); });
              }}
            />
          ))}
        </View>
      </Panel>

      {/* Haptics & Vibration Feedback */}
      <Panel style={s.sectionPanel}>
        <View style={s.sectionHeader}>
          <Vibrate size={20} color={C.primary} style={{ flexShrink: 0 }} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Copy title style={s.sectionTitle}>
              {t('Answer Vibration Feedback', 'उत्तर पर कंपन (Haptics)')}
            </Copy>
            <Copy small style={{ color: C.muted }}>
              {t(
                'Tactile vibration pulses on correct and incorrect selections.',
                'सही व गलत उत्तर चुनने पर स्पर्श कंपन महसूस करें।'
              )}
            </Copy>
          </View>
        </View>
        <Button
          label={
            progress?.settings.haptics
              ? t('Haptic Vibration: On', 'कंपन प्रतिक्रिया: चालू')
              : t('Haptic Vibration: Off', 'कंपन प्रतिक्रिया: बंद')
          }
          selected={!!progress?.settings.haptics}
          disabled={busy}
          onPress={() => {
            void commit(p => ({
              ...p,
              settings: { ...p.settings, haptics: !p.settings.haptics },
            })).then(saved => { if (saved) trackControl('quiz_settings', 'haptics_changed'); });
          }}
        />
      </Panel>
      </TourTarget>

      {/* Privacy & Storage Info */}
      <Panel style={s.infoPanel}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ShieldCheck size={20} color={C.greenDark} style={{ flexShrink: 0 }} />
          <Copy title style={{ fontSize: 16, color: C.greenDark, flex: 1, minWidth: 0 }}>
            {t('Available offline', 'ऑफलाइन उपलब्ध')}
          </Copy>
        </View>
        <Copy small style={{ color: C.inkSoft }}>
          {t(
            `Play ${bank?.questions.length ?? 0} available questions offline. New content downloads when you reconnect.`,
            `${bank?.questions.length ?? 0} उपलब्ध प्रश्न ऑफलाइन खेलें। इंटरनेट से जुड़ने पर नई सामग्री डाउनलोड होती है।`
          )}
        </Copy>
        <Copy small style={{ color: C.muted }}>
          {t(
            'Use My Quiz Progress to manage account sync.',
            'खाते की सिंक स्थिति मेरी क्विज़ प्रगति में देखें।'
          )}
        </Copy>
      </Panel>

      {/* Danger Zone: Reset Quiz Progress */}
      <Panel style={s.dangerPanel}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={20} color="#BA1A1A" style={{ flexShrink: 0 }} />
          <Copy title style={{ fontSize: 16, color: '#BA1A1A', flex: 1, minWidth: 0 }}>
            {t('Reset Quiz Progress', 'प्रगति रीसेट करें')}
          </Copy>
        </View>
        <Copy small style={{ color: '#7F1D1D' }}>
          {t(
            'This will clear your quiz mastery, scores, and saved questions. Your morning ritual alarms and other app data will remain untouched.',
            'यह केवल क्विज़ की प्रगति, अंक और सहेजे प्रश्न हटाएगा। आपका अलार्म व अन्य ऐप डेटा सुरक्षित रहेगा।'
          )}
        </Copy>
        <Button
          variant="danger"
          disabled={busy}
          icon={<RotateCcw size={16} color="#BA1A1A" />}
          label={t('Reset Quiz Data', 'क्विज़ डेटा रीसेट करें')}
          onPress={() =>
            confirmAction(
              t('Reset quiz?', 'क्विज़ रीसेट करें?'),
              t(
                'This removes only quiz progress, saved questions and the current round. Other app data stays intact.',
                'केवल क्विज़ प्रगति, सहेजे प्रश्न और वर्तमान क्विज़ हटेंगे। ऐप का अन्य डेटा सुरक्षित रहेगा।'
              ),
              t('Reset quiz', 'क्विज़ रीसेट करें'),
              () => {
                trackControl('quiz_settings', 'reset_confirmed');
                void reset();
              }
            )
          }
          style={s.dangerBtn}
        />
      </Panel>
    </QuizScreen>
  );
}

const s = StyleSheet.create({
  sectionPanel: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 20,
    flexShrink: 1,
  },
  textSizeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  textSizeWrapRow: {
    flexWrap: 'wrap',
  },
  flexTextSizeBtn: {
    flex: 1,
    minHeight: 46,
  },
  wrapTextSizeBtn: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: 46,
  },
  fullTextSizeBtn: {
    flexGrow: 1,
    flexBasis: '100%',
    minHeight: 46,
  },
  infoPanel: {
    backgroundColor: '#F0FDF4',
    borderColor: 'rgba(34, 197, 94, 0.35)',
    gap: 8,
  },
  dangerPanel: {
    backgroundColor: '#FEF2F2',
    borderColor: 'rgba(239, 68, 68, 0.35)',
    gap: 10,
    marginTop: 4,
  },
  dangerBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(239, 68, 68, 0.5)',
    borderBottomColor: '#BA1A1A',
  },
});
