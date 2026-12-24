import { AppUpdateGate } from '@/features/app-updates/gate';
import { cleanupReelShares } from '@/features/reels/sharing';
import { JaapProvider } from '@/features/jaap/provider';
import { HoroscopeProvider } from '@/features/horoscope/provider';
import { PracticeWidgetSnapshots } from '@/features/home-widgets/snapshots';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DockLayoutProvider, TabBar } from '@/components/ritual-ui';
import {
  configureAlarmNotifications,
  getRewardOccurrence,
  reconcileAlarm,
} from '@/services/alarm';
import { RitualProvider } from '@/state/ritual-store';
import { GitaProvider } from '@/state/gita-store';
import { TasksProvider } from '@/state/tasks-store';
import { ContentProvider } from '@/state/content-store';
import { NotificationProvider } from '@/state/notification-provider';
import { AlarmNavigationGuard } from '@/navigation/alarm-navigation-guard';
import { useAlarmPresentation } from '@/navigation/alarm-presentation';
import { LanguageProvider } from '@/i18n/provider';
import { QuizProvider } from '@/features/quiz/provider';
import { ProgressProvider } from '@/features/progress/provider';
import { TreeSessionProvider } from '@/features/progress/tree/session';
import { GrowthCelebrationHost } from '@/features/progress/tree/celebration';
import { OnboardingProvider, useOnboarding } from '@/features/onboarding/provider';
import { OnboardingGate } from '@/features/onboarding/gate';
import { needsIntroduction } from '@/features/onboarding/model';
import { AnimatedSplashScreen } from '@/components/animated-splash';
import { SubscriptionProvider } from '@/features/subscriptions/provider';
import { MusicPlayerProvider } from '@/state/music-player-store';
import { MiniPlayer } from '@/components/music/mini-player';
import { FullScreenPlayer } from '@/components/music/full-screen-player';
import { VideoOnboardingModal, VideoOnboardingProvider, useVideoOnboarding } from '@/features/video-onboarding';
import { useStoreReviewCoordinator } from '@/features/reviews/coordinator';
import { analyticsScreen } from '@/analytics/screens';
import { track, trackScreen } from '@/analytics/events';
import { PostHogAppProvider } from '@/config/posthog';

const alarmScreenLayout: NonNullable<React.ComponentProps<typeof Stack>['screenLayout']> =
  ({ children }) => <AlarmNavigationGuard><OnboardingGate>{children}</OnboardingGate></AlarmNavigationGuard>;

const TAB_ROUTES = new Set(['/', '/index', '/library', '/reels', '/quiz', '/quiz/index', '/jaap', '/jaap/index']);

function AppChrome() {
  const presentation = useAlarmPresentation();
  const { record } = useOnboarding();
  const pathname = usePathname();
  const normalizedPath = pathname ? (pathname.startsWith('/') ? pathname : `/${pathname}`) : '/';
  const isExcluded =
    normalizedPath.startsWith('/jaap/practice') ||
    normalizedPath.startsWith('/alarm') ||
    normalizedPath === '/breathe' ||
    normalizedPath === '/one-minute-pause' ||
    normalizedPath === '/gita' ||
    normalizedPath === '/daily-shloka' ||
    normalizedPath === '/horoscope' ||
    normalizedPath === '/downloads' ||
    normalizedPath === '/saved' ||
    normalizedPath === '/settings';
  const introduction = !record || needsIntroduction(record);
  const { activeVideo } = useVideoOnboarding();
  useStoreReviewCoordinator(normalizedPath, !introduction, !!activeVideo);
  const showTabs = !introduction && !presentation.active && !isExcluded && TAB_ROUTES.has(normalizedPath);

  const lastScreen = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!record) return;
    const screen = analyticsScreen(normalizedPath, __DEV__);
    if (!screen) { lastScreen.current = undefined; return; }
    if (introduction && !['onboarding', 'alarm_setup', 'alarm_help', 'language'].includes(screen) && !presentation.active) return;
    if (lastScreen.current === normalizedPath) return;
    lastScreen.current = normalizedPath;
    trackScreen(screen);
    if (screen === 'alarm_wake') track('alarm_wake_shown', { test_alarm: getRewardOccurrence()?.test ?? false });
  }, [introduction, normalizedPath, presentation.active, record]);

  useEffect(() => {
    const refresh = () => configureAlarmNotifications().then(reconcileAlarm).catch(() => undefined);
    refresh();
    void cleanupReelShares().catch(() => undefined);
    const subscription = AppState.addEventListener("change", state => { if (state === "active") refresh(); });
    return () => subscription.remove();
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" hidden={pathname === '/alarm/wake'} />
      <Stack screenLayout={alarmScreenLayout} screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="gita" />
        <Stack.Screen name="daily-shloka" />
        <Stack.Screen name="horoscope" />
        <Stack.Screen name="widgets" />
        <Stack.Screen name="breathe" />
        <Stack.Screen name="one-minute-pause" />
        <Stack.Screen name="jaap" />
        <Stack.Screen name="today" />
        <Stack.Screen name="library" />
        <Stack.Screen name="reels" />
        <Stack.Screen name="playlist/[id]" />
        <Stack.Screen name="quiz" />
        <Stack.Screen name="language" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="progress" />
        <Stack.Screen name="pro" />
        <Stack.Screen name="alarm/list" options={{ presentation: 'card' }} />
        <Stack.Screen name="alarm/setup" options={{ presentation: 'card' }} />
        <Stack.Screen name="alarm/help" />
        <Stack.Screen name="alarm/wake" options={{ presentation: 'fullScreenModal' }} />
      </Stack>
      {!introduction && !presentation.active && !isExcluded && <><MiniPlayer /><FullScreenPlayer /></>}
      {showTabs && <TabBar />}
      {!introduction && <GrowthCelebrationHost />}
      <VideoOnboardingModal />
      <AnimatedSplashScreen />
      <AppUpdateGate />
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PostHogAppProvider>
        <OnboardingProvider><LanguageProvider><VideoOnboardingProvider>
          <ProgressProvider><QuizProvider><TreeSessionProvider>
            <DockLayoutProvider>
              <RitualProvider>
                <TasksProvider>
                  <GitaProvider>
                    <ContentProvider><JaapProvider><HoroscopeProvider><NotificationProvider><MusicPlayerProvider>
                      <PracticeWidgetSnapshots />
                      {__DEV__ ? <SubscriptionProvider><AppChrome /></SubscriptionProvider> : <AppChrome />}
                    </MusicPlayerProvider></NotificationProvider></HoroscopeProvider></JaapProvider></ContentProvider>
                  </GitaProvider>
                </TasksProvider>
              </RitualProvider>
            </DockLayoutProvider>
          </TreeSessionProvider></QuizProvider></ProgressProvider>
        </VideoOnboardingProvider></LanguageProvider></OnboardingProvider>
      </PostHogAppProvider>
    </GestureHandlerRootView>
  );
}
