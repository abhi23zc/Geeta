// Native credentials are supplied by the operator, never synthesized in source control.
const fs = require('node:fs');
const path = require('node:path');

module.exports = ({ config }) => {
  const googleServicesFile = process.env.GEETA_GOOGLE_SERVICES_FILE || config.android?.googleServicesFile;
  const googleServices = googleServicesFile && fs.existsSync(path.resolve(__dirname, googleServicesFile))
    ? JSON.parse(fs.readFileSync(path.resolve(__dirname, googleServicesFile), 'utf8'))
    : undefined;
  const firebaseClient = googleServices?.client?.find(client =>
    client.client_info?.android_client_info?.package_name === config.android?.package);
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
    firebaseClient?.oauth_client?.find(client => client.client_type === 3)?.client_id;

  return {
    ...config,
    plugins: [...(config.plugins ?? []), './plugins/with-revenuecat', '@react-native-google-signin/google-signin', ['react-native-share', { ios: [], android: [], enableBase64ShareAndroid: false }]],
    android: { ...config.android, googleServicesFile },
    extra: {
      ...config.extra,
      progressGoogleWebClientId: webClientId,
      progressFirebase: {
        apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || firebaseClient?.api_key?.[0]?.current_key,
        projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || googleServices?.project_info?.project_id,
        appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || firebaseClient?.client_info?.mobilesdk_app_id,
      },
      posthog: {
        projectToken: process.env.EXPO_PUBLIC_POSTHOG_PROJECT_TOKEN,
        host: process.env.EXPO_PUBLIC_POSTHOG_HOST,
      },
    },
  };
};
