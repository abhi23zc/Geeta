import type { AppLanguage } from '../../i18n/model.ts';
import type { VideoOnboardingId } from './model.ts';

type LocaleCopy = Record<AppLanguage, string>;

export const videoGuideUiCopy = {
  watchGuide: {
    en: 'Watch guide',
    hi: 'गाइड वीडियो देखें',
    hinglish: 'Guide video dekhein',
  },
  skip: {
    en: 'Skip',
    hi: 'छोड़ें',
    hinglish: 'Skip',
  },
  close: {
    en: 'Close video guide',
    hi: 'वीडियो गाइड बंद करें',
    hinglish: 'Video guide band karein',
  },
  gotIt: {
    en: 'Got it',
    hi: 'समझ गया',
    hinglish: 'Samajh gaya',
  },
  replay: {
    en: 'Replay',
    hi: 'फिर देखें',
    hinglish: 'Phir dekhein',
  },
  play: {
    en: 'Play',
    hi: 'चलाएँ',
    hinglish: 'Play',
  },
  pause: {
    en: 'Pause',
    hi: 'रोकें',
    hinglish: 'Pause',
  },
  mute: {
    en: 'Mute',
    hi: 'आवाज़ बंद करें',
    hinglish: 'Mute',
  },
  unmute: {
    en: 'Unmute',
    hi: 'आवाज़ चालू करें',
    hinglish: 'Unmute',
  },
  loading: {
    en: 'Loading guide video…',
    hi: 'गाइड वीडियो लोड हो रहा है…',
    hinglish: 'Guide video load ho raha hai…',
  },
  errorTitle: {
    en: 'Could not play video',
    hi: 'वीडियो नहीं चल पाया',
    hinglish: 'Video play nahi ho paaya',
  },
  errorBody: {
    en: 'Please try again, or skip for now and explore the screen.',
    hi: 'कृपया फिर प्रयास करें या अभी छोड़कर आगे बढ़ें।',
    hinglish: 'Kripya phir try karein ya abhi skip karke aage badhein.',
  },
  retry: {
    en: 'Retry',
    hi: 'फिर प्रयास करें',
    hinglish: 'Retry',
  },
  completedBadge: {
    en: 'Guide complete',
    hi: 'गाइड पूरी हुई',
    hinglish: 'Guide poori hui',
  },
  seekLabel: {
    en: 'Video progress',
    hi: 'वीडियो की प्रगति',
    hinglish: 'Video progress',
  },
  speedLabel: {
    en: 'Playback speed',
    hi: 'वीडियो गति',
    hinglish: 'Playback speed',
  },
} satisfies Record<string, LocaleCopy>;

export const videoGuideMeta: Record<
  VideoOnboardingId,
  { badge: LocaleCopy; title: LocaleCopy; subtitle: LocaleCopy }
> = {
  home: {
    badge: {
      en: 'HOME GUIDE',
      hi: 'होम गाइड',
      hinglish: 'HOME GUIDE',
    },
    title: {
      en: 'Welcome to Aarambh',
      hi: 'आरंभ में आपका स्वागत है',
      hinglish: 'Aarambh mein swagat hai',
    },
    subtitle: {
      en: 'Quick tour of your Home screen & daily ritual',
      hi: 'होम स्क्रीन और दैनिक साधना का त्वरित परिचय',
      hinglish: 'Home screen aur daily ritual ka quick tour',
    },
  },
  quiz: {
    badge: {
      en: 'QUIZ GUIDE',
      hi: 'क्विज़ गाइड',
      hinglish: 'QUIZ GUIDE',
    },
    title: {
      en: 'Daily Culture Quiz',
      hi: 'दैनिक ज्ञान क्विज़',
      hinglish: 'Daily Culture Quiz',
    },
    subtitle: {
      en: 'Learn how daily quests, journeys & family mode work',
      hi: 'जानें क्वेस्ट, यात्रा और परिवार मोड कैसे काम करते हैं',
      hinglish: 'Jaanein quest, journey aur family mode kaise kaam karte hain',
    },
  },
  jaap: {
    badge: {
      en: 'JAAP GUIDE',
      hi: 'जप गाइड',
      hinglish: 'JAAP GUIDE',
    },
    title: {
      en: 'My Jaap Counter',
      hi: 'मेरा जप काउंटर',
      hinglish: 'Mera Jaap Counter',
    },
    subtitle: {
      en: 'Pull beads smoothly to count your 108-bead mala',
      hi: '108 मनकों की माला गिनने का आसान तरीका',
      hinglish: '108-bead mala ginne ka aasaan tareeka',
    },
  },
};
