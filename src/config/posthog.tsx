import Constants from 'expo-constants';
import { type PropsWithChildren } from 'react';
import PostHog, { PostHogProvider } from 'posthog-react-native';

type PostHogExtra = {
  host?: string;
  projectToken?: string;
};

const posthogConfig = (Constants.expoConfig?.extra?.posthog ?? {}) as PostHogExtra;
const projectToken = posthogConfig.projectToken;
const host = posthogConfig.host;
const missingVariable = !projectToken
  ? 'EXPO_PUBLIC_POSTHOG_PROJECT_TOKEN'
  : !host
    ? 'EXPO_PUBLIC_POSTHOG_HOST'
    : null;

if (missingVariable && __DEV__) {
  throw new Error(
    `${missingVariable} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missingVariable} is configured`,
  );
}

export const posthog = projectToken && host
  ? new PostHog(projectToken, {
      host,
      captureAppLifecycleEvents: true,
      errorTracking: {
        autocapture: {
          uncaughtExceptions: true,
          unhandledRejections: true,
          console: [],
        },
      },
      debug: __DEV__,
      preloadFeatureFlags: true,
      logs: {
        serviceName: 'geeta-mobile',
        environment: __DEV__ ? 'development' : 'production',
        serviceVersion: Constants.expoConfig?.version,
      },
    })
  : null;

export function PostHogAppProvider({ children }: PropsWithChildren) {
  if (!posthog) {
    return children;
  }

  return (
    <PostHogProvider
      client={posthog}
      autocapture={{
        captureScreens: true,
        captureTouches: true,
      }}
    >
      {children}
    </PostHogProvider>
  );
}
