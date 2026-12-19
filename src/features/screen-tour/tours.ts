import type { AruClip } from '@/components/aru-mascot';
import type { ScreenTourId } from './model';
import type { TourCopyKey } from './copy';

export type TourStep = {
  id: string;
  targetId: string;
  titleKey: TourCopyKey;
  bodyKey: TourCopyKey;
  clip?: AruClip;
  padding?: number;
  radius?: number;
};

export type ScreenTourDefinition = {
  night?: boolean;
  scope?: 'root' | 'player';
  steps: readonly TourStep[];
};

export const SCREEN_TOURS: Record<ScreenTourId, ScreenTourDefinition> = {
  home: {
    steps: [
      {
        id: 'home-settings',
        targetId: 'home.settings',
        titleKey: 'home.settings.title',
        bodyKey: 'home.settings.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 999,
      },
      {
        id: 'home-daily-goal',
        targetId: 'home.dailyGoal',
        titleKey: 'home.dailyGoal.title',
        bodyKey: 'home.dailyGoal.body',
        clip: 'tasks_pointing',
        padding: 6,
        radius: 24,
      },
      {
        id: 'home-alarm',
        targetId: 'home.alarm',
        titleKey: 'home.alarm.title',
        bodyKey: 'home.alarm.body',
        clip: 'start_my_day_wake',
        padding: 6,
        radius: 24,
      },
      {
        id: 'home-growth',
        targetId: 'home.growth',
        titleKey: 'home.growth.title',
        bodyKey: 'home.growth.body',
        clip: 'streak_celebration',
        padding: 6,
        radius: 24,
      },
      {
        id: 'home-jaap',
        targetId: 'home.jaap',
        titleKey: 'home.jaap.title',
        bodyKey: 'home.jaap.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 24,
      },
      {
        id: 'home-today',
        targetId: 'home.today',
        titleKey: 'home.today.title',
        bodyKey: 'home.today.body',
        clip: 'tasks_pointing',
        padding: 6,
        radius: 24,
      },
      {
        id: 'home-horoscope',
        targetId: 'home.horoscope',
        titleKey: 'home.horoscope.title',
        bodyKey: 'home.horoscope.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 24,
      },
      {
        id: 'home-gateways',
        targetId: 'home.gateways',
        titleKey: 'home.gateways.title',
        bodyKey: 'home.gateways.body',
        clip: 'teaching_guidance',
        padding: 8,
        radius: 20,
      },
      {
        id: 'home-widgets',
        targetId: 'home.widgets',
        titleKey: 'home.widgets.title',
        bodyKey: 'home.widgets.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 24,
      },
    ],
  },

  progress: {
    steps: [
      {
        id: 'progress-tree',
        targetId: 'progress.tree',
        titleKey: 'progress.tree.title',
        bodyKey: 'progress.tree.body',
        clip: 'streak_celebration',
        padding: 6,
        radius: 24,
      },
      {
        id: 'progress-stats',
        targetId: 'progress.stats',
        titleKey: 'progress.stats.title',
        bodyKey: 'progress.stats.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 24,
      },
      {
        id: 'progress-milestones',
        targetId: 'progress.milestones',
        titleKey: 'progress.milestones.title',
        bodyKey: 'progress.milestones.body',
        clip: 'tasks_pointing',
        padding: 6,
        radius: 20,
      },
      {
        id: 'progress-calendar',
        targetId: 'progress.calendar',
        titleKey: 'progress.calendar.title',
        bodyKey: 'progress.calendar.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 24,
      },
      {
        id: 'progress-rules',
        targetId: 'progress.rules',
        titleKey: 'progress.rules.title',
        bodyKey: 'progress.rules.body',
        clip: 'gita_reading',
        padding: 6,
        radius: 20,
      },
    ],
  },

  today: {
    steps: [
      {
        id: 'today-teaching',
        targetId: 'today.teaching',
        titleKey: 'today.teaching.title',
        bodyKey: 'today.teaching.body',
        clip: 'gita_reading',
        padding: 6,
        radius: 20,
      },
      {
        id: 'today-rhythm',
        targetId: 'today.rhythm',
        titleKey: 'today.rhythm.title',
        bodyKey: 'today.rhythm.body',
        clip: 'tasks_pointing',
        padding: 6,
        radius: 20,
      },
      {
        id: 'today-tasks',
        targetId: 'today.tasks',
        titleKey: 'today.tasks.title',
        bodyKey: 'today.tasks.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 18,
      },
      {
        id: 'today-add',
        targetId: 'today.add',
        titleKey: 'today.add.title',
        bodyKey: 'today.add.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 28,
      },
    ],
  },

  'alarm-setup': {
    steps: [
      {
        id: 'alarm-time',
        targetId: 'alarm.time',
        titleKey: 'alarm.time.title',
        bodyKey: 'alarm.time.body',
        clip: 'start_my_day_wake',
        padding: 6,
        radius: 24,
      },
      {
        id: 'alarm-days',
        targetId: 'alarm.days',
        titleKey: 'alarm.days.title',
        bodyKey: 'alarm.days.body',
        clip: 'tasks_pointing',
        padding: 8,
        radius: 18,
      },
      {
        id: 'alarm-save',
        targetId: 'alarm.save',
        titleKey: 'alarm.save.title',
        bodyKey: 'alarm.save.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 28,
      },
    ],
  },

  breathe: {
    steps: [
      {
        id: 'breathe-orb',
        targetId: 'breathe.orb',
        titleKey: 'breathe.orb.title',
        bodyKey: 'breathe.orb.body',
        clip: 'breathing_loop',
        padding: 6,
        radius: 24,
      },
      {
        id: 'breathe-ribbon',
        targetId: 'breathe.ribbon',
        titleKey: 'breathe.ribbon.title',
        bodyKey: 'breathe.ribbon.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 22,
      },
    ],
  },

  gita: {
    steps: [
      {
        id: 'gita-mascot',
        targetId: 'gita.mascot',
        titleKey: 'gita.mascot.title',
        bodyKey: 'gita.mascot.body',
        clip: 'gita_reading',
        padding: 6,
        radius: 24,
      },
      {
        id: 'gita-tabs',
        targetId: 'gita.tabs',
        titleKey: 'gita.tabs.title',
        bodyKey: 'gita.tabs.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 24,
      },
      {
        id: 'gita-complete',
        targetId: 'gita.complete',
        titleKey: 'gita.complete.title',
        bodyKey: 'gita.complete.body',
        clip: 'task_completed_namaste',
        padding: 6,
        radius: 26,
      },
    ],
  },

  library: {
    steps: [
      {
        id: 'library-search',
        targetId: 'library.search',
        titleKey: 'library.search.title',
        bodyKey: 'library.search.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 20,
      },
      {
        id: 'library-tabs',
        targetId: 'library.tabs',
        titleKey: 'library.tabs.title',
        bodyKey: 'library.tabs.body',
        clip: 'tasks_pointing',
        padding: 6,
        radius: 20,
      },
      {
        id: 'library-content',
        targetId: 'library.content',
        titleKey: 'library.content.title',
        bodyKey: 'library.content.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 22,
      },
      {
        id: 'library-categories',
        targetId: 'library.categories',
        titleKey: 'library.categories.title',
        bodyKey: 'library.categories.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 20,
      },
    ],
  },

  playlist: {
    steps: [
      {
        id: 'playlist-actions',
        targetId: 'playlist.actions',
        titleKey: 'playlist.actions.title',
        bodyKey: 'playlist.actions.body',
        clip: 'happy_standing',
        padding: 8,
        radius: 24,
      },
    ],
  },

  player: {
    scope: 'player',
    steps: [
      {
        id: 'player-tabs',
        targetId: 'player.tabs',
        titleKey: 'player.tabs.title',
        bodyKey: 'player.tabs.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 20,
      },
      {
        id: 'player-scrubber',
        targetId: 'player.scrubber',
        titleKey: 'player.scrubber.title',
        bodyKey: 'player.scrubber.body',
        clip: 'tasks_pointing',
        padding: 8,
        radius: 22,
      },
      {
        id: 'player-utilities',
        targetId: 'player.utilities',
        titleKey: 'player.utilities.title',
        bodyKey: 'player.utilities.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 20,
      },
    ],
  },

  reels: {
    night: true,
    steps: [
      {
        id: 'reels-pager',
        targetId: 'reels.pager',
        titleKey: 'reels.pager.title',
        bodyKey: 'reels.pager.body',
        clip: 'night_reflection_lamp',
        padding: 8,
        radius: 24,
      },
      {
        id: 'reels-category',
        targetId: 'reels.category',
        titleKey: 'reels.category.title',
        bodyKey: 'reels.category.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 999,
      },
      {
        id: 'reels-actions',
        targetId: 'reels.actions',
        titleKey: 'reels.actions.title',
        bodyKey: 'reels.actions.body',
        clip: 'tasks_pointing',
        padding: 8,
        radius: 24,
      },
    ],
  },

  'quiz-hub': {
    steps: [
      {
        id: 'quizHub-quest',
        targetId: 'quizHub.quest',
        titleKey: 'quizHub.quest.title',
        bodyKey: 'quizHub.quest.body',
        clip: 'gita_reading',
        padding: 6,
        radius: 22,
      },
      {
        id: 'quizHub-pathways',
        targetId: 'quizHub.pathways',
        titleKey: 'quizHub.pathways.title',
        bodyKey: 'quizHub.pathways.body',
        clip: 'tasks_pointing',
        padding: 6,
        radius: 20,
      },
      {
        id: 'quizHub-treasury',
        targetId: 'quizHub.treasury',
        titleKey: 'quizHub.treasury.title',
        bodyKey: 'quizHub.treasury.body',
        clip: 'streak_celebration',
        padding: 6,
        radius: 20,
      },
    ],
  },

  'quiz-setup': {
    steps: [
      {
        id: 'quizSetup-filters',
        targetId: 'quizSetup.filters',
        titleKey: 'quizSetup.filters.title',
        bodyKey: 'quizSetup.filters.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 20,
      },
      {
        id: 'quizSetup-start',
        targetId: 'quizSetup.start',
        titleKey: 'quizSetup.start.title',
        bodyKey: 'quizSetup.start.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 24,
      },
    ],
  },

  'quiz-play': {
    steps: [
      {
        id: 'quizPlay-options',
        targetId: 'quizPlay.options',
        titleKey: 'quizPlay.options.title',
        bodyKey: 'quizPlay.options.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 20,
      },
      {
        id: 'quizPlay-reset',
        targetId: 'quizPlay.reset',
        titleKey: 'quizPlay.reset.title',
        bodyKey: 'quizPlay.reset.body',
        clip: 'tasks_pointing',
        padding: 6,
        radius: 16,
      },
    ],
  },

  'quiz-journey': {
    steps: [
      {
        id: 'quizJourney-filters',
        targetId: 'quizJourney.filters',
        titleKey: 'quizJourney.filters.title',
        bodyKey: 'quizJourney.filters.body',
        clip: 'gita_reading',
        padding: 6,
        radius: 18,
      },
    ],
  },

  'quiz-family': {
    steps: [
      {
        id: 'quizFamily-modes',
        targetId: 'quizFamily.modes',
        titleKey: 'quizFamily.modes.title',
        bodyKey: 'quizFamily.modes.body',
        clip: 'happy_standing',
        padding: 8,
        radius: 18,
      },
    ],
  },

  'quiz-saved': {
    steps: [
      {
        id: 'quizSaved-list',
        targetId: 'quizSaved.list',
        titleKey: 'quizSaved.list.title',
        bodyKey: 'quizSaved.list.body',
        clip: 'gita_reading',
        padding: 6,
        radius: 20,
      },
    ],
  },

  'quiz-history': {
    steps: [
      {
        id: 'quizHistory-filters',
        targetId: 'quizHistory.filters',
        titleKey: 'quizHistory.filters.title',
        bodyKey: 'quizHistory.filters.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 20,
      },
    ],
  },

  'quiz-settings': {
    steps: [
      {
        id: 'quizSettings-options',
        targetId: 'quizSettings.options',
        titleKey: 'quizSettings.options.title',
        bodyKey: 'quizSettings.options.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 20,
      },
    ],
  },

  'jaap-hub': {
    steps: [
      {
        id: 'jaapHub-header',
        targetId: 'jaapHub.header',
        titleKey: 'jaapHub.header.title',
        bodyKey: 'jaapHub.header.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 22,
      },
      {
        id: 'jaapHub-mantra',
        targetId: 'jaapHub.mantra',
        titleKey: 'jaapHub.mantra.title',
        bodyKey: 'jaapHub.mantra.body',
        clip: 'gita_reading',
        padding: 6,
        radius: 20,
      },
      {
        id: 'jaapHub-mala',
        targetId: 'jaapHub.mala',
        titleKey: 'jaapHub.mala.title',
        bodyKey: 'jaapHub.mala.body',
        clip: 'tasks_pointing',
        padding: 6,
        radius: 24,
      },
      {
        id: 'jaapHub-sound',
        targetId: 'jaapHub.sound',
        titleKey: 'jaap.sound.title',
        bodyKey: 'jaap.sound.body',
        padding: 6,
        radius: 24,
      },
      {
        id: 'jaapHub-daily',
        targetId: 'jaapHub.daily',
        titleKey: 'jaapHub.daily.title',
        bodyKey: 'jaapHub.daily.body',
        clip: 'streak_celebration',
        padding: 6,
        radius: 22,
      },
    ],
  },

  'jaap-practice': {
    steps: [
      {
        id: 'jaapPractice-mala',
        targetId: 'jaapPractice.mala',
        titleKey: 'jaapPractice.mala.title',
        bodyKey: 'jaapPractice.mala.body',
        clip: 'breathing_loop',
        padding: 6,
        radius: 24,
      },
      {
        id: 'jaapPractice-sound',
        targetId: 'jaapPractice.sound',
        titleKey: 'jaap.sound.title',
        bodyKey: 'jaap.sound.body',
        padding: 6,
        radius: 24,
      },
    ],
  },

  'jaap-mala': {
    steps: [
      {
        id: 'jaapMala-grid',
        targetId: 'jaapMala.grid',
        titleKey: 'jaapMala.grid.title',
        bodyKey: 'jaapMala.grid.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 22,
      },
    ],
  },

  'jaap-mantras': {
    steps: [
      {
        id: 'jaapMantras-list',
        targetId: 'jaapMantras.list',
        titleKey: 'jaapMantras.list.title',
        bodyKey: 'jaapMantras.list.body',
        clip: 'gita_reading',
        padding: 6,
        radius: 22,
      },
    ],
  },

  'jaap-history': {
    steps: [
      {
        id: 'jaapHistory-calendar',
        targetId: 'jaapHistory.calendar',
        titleKey: 'jaapHistory.calendar.title',
        bodyKey: 'jaapHistory.calendar.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 22,
      },
    ],
  },

  'jaap-preferences': {
    steps: [
      {
        id: 'jaapPrefs-controls',
        targetId: 'jaapPrefs.controls',
        titleKey: 'jaapPrefs.controls.title',
        bodyKey: 'jaapPrefs.controls.body',
        clip: 'tasks_pointing',
        padding: 6,
        radius: 20,
      },
    ],
  },

  widgets: {
    steps: [
      {
        id: 'widgets-preview',
        targetId: 'widgets.preview',
        titleKey: 'widgets.preview.title',
        bodyKey: 'widgets.preview.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 20,
      },
      {
        id: 'widgets-add',
        targetId: 'widgets.add',
        titleKey: 'widgets.add.title',
        bodyKey: 'widgets.add.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 18,
      },
    ],
  },

  horoscope: {
    steps: [
      {
        id: 'horoscope-sign',
        targetId: 'horoscope.sign',
        titleKey: 'horoscope.sign.title',
        bodyKey: 'horoscope.sign.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 24,
      },
      {
        id: 'horoscope-switch',
        targetId: 'horoscope.switch',
        titleKey: 'horoscope.switch.title',
        bodyKey: 'horoscope.switch.body',
        clip: 'tasks_pointing',
        padding: 8,
        radius: 20,
      },
      {
        id: 'horoscope-period',
        targetId: 'horoscope.period',
        titleKey: 'horoscope.period.title',
        bodyKey: 'horoscope.period.body',
        clip: 'gita_reading',
        padding: 6,
        radius: 20,
      },
      {
        id: 'horoscope-reading',
        targetId: 'horoscope.reading',
        titleKey: 'horoscope.reading.title',
        bodyKey: 'horoscope.reading.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 22,
      },
    ],
  },

  settings: {
    steps: [
      {
        id: 'settings-language',
        targetId: 'settings.language',
        titleKey: 'settings.language.title',
        bodyKey: 'settings.language.body',
        clip: 'teaching_guidance',
        padding: 6,
        radius: 18,
      },
      {
        id: 'settings-horoscope',
        targetId: 'settings.horoscope',
        titleKey: 'settings.horoscope.title',
        bodyKey: 'settings.horoscope.body',
        clip: 'happy_standing',
        padding: 6,
        radius: 18,
      },
      {
        id: 'settings-notifications',
        targetId: 'settings.notifications',
        titleKey: 'settings.notifications.title',
        bodyKey: 'settings.notifications.body',
        clip: 'tasks_pointing',
        padding: 6,
        radius: 18,
      },
    ],
  },
};
