// Native credentials are supplied by the operator, never synthesized in source control.
module.exports = ({ config }) => ({
  ...config,
  plugins: [...(config.plugins ?? []), './plugins/with-revenuecat', ['react-native-share', { ios: [], android: [], enableBase64ShareAndroid: false }]],
  android: { ...config.android, ...(process.env.GEETA_GOOGLE_SERVICES_FILE ? { googleServicesFile: process.env.GEETA_GOOGLE_SERVICES_FILE } : {}) },
  extra: {
    ...config.extra,
    posthog: {
      projectToken: process.env.EXPO_PUBLIC_POSTHOG_PROJECT_TOKEN,
      host: process.env.EXPO_PUBLIC_POSTHOG_HOST,
    },
  },
});
