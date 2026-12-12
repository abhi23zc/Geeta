import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, GoogleAuthProvider, initializeAuth, signInWithCredential, signOut, type Auth } from 'firebase/auth';
import { Platform } from 'react-native';

let auth: Auth | undefined;

const firebase = Constants.expoConfig?.extra?.progressFirebase as
  { apiKey?: string; projectId?: string; appId?: string } | undefined;
export const progressProjectId = firebase?.projectId;

/** Account authentication is separate from the installation identity used for notifications. */
export function progressAuth(): Auth {
  if (auth) return auth;
  const { apiKey, projectId, appId } = firebase ?? {};
  if (!apiKey || !projectId || !appId) throw new Error('Google sign-in is not configured.');
  const existing = getApps().find(app => app.name === 'progress-account');
  const app = existing ?? initializeApp({ apiKey, projectId, appId }, 'progress-account');
  auth = existing ? getAuth(app) : initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  return auth;
}

export async function signInProgressAccount() {
  if (Platform.OS !== 'android') throw new Error('Google sign-in is available on Android.');
  const webClientId: unknown = Constants.expoConfig?.extra?.progressGoogleWebClientId;
  if (typeof webClientId !== 'string' || !webClientId) throw new Error('Google sign-in is not configured.');
  const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const result = await GoogleSignin.signIn();
  if (result.type !== 'success') return null;
  if (!result.data.idToken) throw new Error('Google did not return an identity token.');
  return signInWithCredential(progressAuth(), GoogleAuthProvider.credential(result.data.idToken));
}

export async function signOutProgressAccount() {
  if (Platform.OS === 'android') {
    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    await GoogleSignin.signOut();
  }
  await signOut(progressAuth());
}
