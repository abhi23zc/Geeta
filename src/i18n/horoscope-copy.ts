import type { ZodiacElement } from '@/features/horoscope/model';
import type { AppLanguage } from './model';

export interface HoroscopeCopy {
  eyebrow: string;
  screenTitle: string;
  screenSubtitle: string;
  choosePromptTitle: string;
  choosePromptSub: string;
  loadingSummary: string;
  tapToRead: string;
  homeA11y: string;
  selectYourSign: string;
  selectSignHint: string;
  changeSign: string;
  setAsMySign: string;
  savedSignBadge: string;
  periods: {
    daily: string;
    weekly: string;
    monthly: string;
  };
  elements: Record<ZodiacElement, string>;
  readingFor: string;
  refresh: string;
  share: string;
  shareTitle: string;
  staleBanner: string;
  retry: string;
  errorOffline: string;
  errorTimeout: string;
  errorServer: string;
  englishNote: string;
  poweredByPrefix: string;
  poweredByBrand: string;
  settingsRowLabel: string;
  settingsNotSet: string;
}

export const HOROSCOPE_COPY: Record<AppLanguage, HoroscopeCopy> = {
  en: {
    eyebrow: 'DAILY RASHIFAL',
    screenTitle: 'Daily Horoscope',
    screenSubtitle: 'Vedic Rashi & Zodiac Guidance',
    choosePromptTitle: 'Choose your Rashi / Zodiac',
    choosePromptSub: 'Read daily, weekly & monthly forecasts',
    loadingSummary: 'Loading today’s forecast…',
    tapToRead: 'Tap to read full forecast',
    homeA11y: 'Open your daily horoscope',
    selectYourSign: 'Choose your Rashi or Zodiac',
    selectSignHint: 'Pick your sign below to read your horoscope.',
    changeSign: 'Change sign',
    setAsMySign: 'Set as my sign',
    savedSignBadge: 'My Sign',
    periods: {
      daily: 'Daily',
      weekly: 'Weekly',
      monthly: 'Monthly',
    },
    elements: {
      fire: 'Fire · Agni',
      earth: 'Earth · Prithvi',
      air: 'Air · Vayu',
      water: 'Water · Jal',
    },
    readingFor: 'Reading for',
    refresh: 'Refresh',
    share: 'Share',
    shareTitle: 'Horoscope',
    staleBanner: 'Showing the last available reading.',
    retry: 'Try again',
    errorOffline: 'You appear to be offline. Connect to load this horoscope.',
    errorTimeout: 'The horoscope service took too long to respond. Please try again.',
    errorServer: 'Horoscope is temporarily unavailable. Please try again shortly.',
    englishNote: '',
    poweredByPrefix: 'Powered by ',
    poweredByBrand: 'FreeHoroscopeAPI',
    settingsRowLabel: 'My Rashi / Horoscope',
    settingsNotSet: 'Not set',
  },
  hi: {
    eyebrow: 'दैनिक राशिफल',
    screenTitle: 'दैनिक राशिफल',
    screenSubtitle: 'राशि और नक्षत्र मार्गदर्शन',
    choosePromptTitle: 'अपनी राशि चुनें',
    choosePromptSub: 'दैनिक, साप्ताहिक और मासिक राशिफल पढ़ें',
    loadingSummary: 'आज का राशिफल लोड हो रहा है…',
    tapToRead: 'पूरा राशिफल पढ़ने के लिए टैप करें',
    homeA11y: 'अपना दैनिक राशिफल खोलें',
    selectYourSign: 'अपनी राशि चुनें',
    selectSignHint: 'अपना राशिफल पढ़ने के लिए नीचे अपनी राशि चुनें।',
    changeSign: 'राशि बदलें',
    setAsMySign: 'मेरी राशि सेट करें',
    savedSignBadge: 'मेरी राशि',
    periods: {
      daily: 'दैनिक',
      weekly: 'साप्ताहिक',
      monthly: 'मासिक',
    },
    elements: {
      fire: 'अग्नि तत्व',
      earth: 'पृथ्वी तत्व',
      air: 'वायु तत्व',
      water: 'जल तत्व',
    },
    readingFor: 'राशिफल तिथि',
    refresh: 'रीफ़्रेश',
    share: 'शेयर करें',
    shareTitle: 'राशिफल',
    staleBanner: 'पिछला उपलब्ध राशिफल दिखाया जा रहा है।',
    retry: 'फिर से प्रयास करें',
    errorOffline: 'इंटरनेट उपलब्ध नहीं है। राशिफल लोड करने के लिए कनेक्ट करें।',
    errorTimeout: 'राशिफल सेवा से उत्तर आने में समय लग रहा है। कृपया पुनः प्रयास करें।',
    errorServer: 'राशिफल अभी उपलब्ध नहीं है। कृपया थोड़ी देर बाद प्रयास करें।',
    englishNote: 'राशिफल का मूल पाठ अंग्रेज़ी में उपलब्ध है।',
    poweredByPrefix: 'प्रदाता: ',
    poweredByBrand: 'FreeHoroscopeAPI',
    settingsRowLabel: 'मेरी राशि / राशिफल',
    settingsNotSet: 'चयनित नहीं',
  },
  hinglish: {
    eyebrow: 'DAILY RASHIFAL',
    screenTitle: 'Daily Rashifal',
    screenSubtitle: 'Rashi & Zodiac Guidance',
    choosePromptTitle: 'Apni Rashi / Zodiac chunein',
    choosePromptSub: 'Daily, weekly aur monthly rashifal padhein',
    loadingSummary: 'Aaj ka rashifal load ho raha hai…',
    tapToRead: 'Poora rashifal padhne ke liye tap karein',
    homeA11y: 'Apna daily rashifal kholein',
    selectYourSign: 'Apni Rashi ya Zodiac chunein',
    selectSignHint: 'Apna rashifal padhne ke liye neeche apni rashi chunein.',
    changeSign: 'Rashi badlein',
    setAsMySign: 'Meri Rashi set karein',
    savedSignBadge: 'Meri Rashi',
    periods: {
      daily: 'Daily',
      weekly: 'Weekly',
      monthly: 'Monthly',
    },
    elements: {
      fire: 'Fire · Agni',
      earth: 'Earth · Prithvi',
      air: 'Air · Vayu',
      water: 'Water · Jal',
    },
    readingFor: 'Reading date',
    refresh: 'Refresh',
    share: 'Share',
    shareTitle: 'Rashifal',
    staleBanner: 'Pichhla available rashifal dikhaya ja raha hai.',
    retry: 'Dobara try karein',
    errorOffline: 'Internet off lag raha hai. Rashifal load karne ke liye connect karein.',
    errorTimeout: 'Service se jawab aane mein der ho rahi hai. Dobara try karein.',
    errorServer: 'Rashifal abhi available nahi hai. Thodi der baad try karein.',
    englishNote: 'Forecast ka text English mein diya gaya hai.',
    poweredByPrefix: 'Powered by ',
    poweredByBrand: 'FreeHoroscopeAPI',
    settingsRowLabel: 'Meri Rashi / Horoscope',
    settingsNotSet: 'Set nahi hai',
  },
};
