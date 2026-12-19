import { Alert, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LogOut, RefreshCw, ShieldCheck } from 'lucide-react-native';
import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';
import { useProgress } from './provider';

const statusLabels = {
  syncing: 'Syncing progress…',
  synced: 'Progress synced',
  offline: 'Waiting for internet',
  error: 'Could not sync progress. Tap to retry.',
} as const;

export function GoogleGIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </Svg>
  );
}

export function ProgressAccountControls({ onboarding = false, disabled = false }: { onboarding?: boolean; disabled?: boolean }) {
  const { t, text } = useLanguage();
  const { account, signIn, signOut, retrySync } = useProgress();
  if (Platform.OS !== 'android' || (onboarding && account.user)) return null;

  if (onboarding) {
    return (
      <View style={styles.container}>
        <Pressable
          accessibilityRole="button"
          disabled={disabled || account.busy}
          onPress={() => { void signIn(); }}
          style={({ pressed }) => [
            styles.googleOnboardingBtn,
            (disabled || account.busy) && { opacity: 0.6 },
            pressed && styles.actionBtnPressed,
          ]}
        >
          <GoogleGIcon size={20} />
          <TextR style={styles.googleOnboardingBtnText}>
            {t(account.busy ? 'Signing in…' : 'Continue with Google')}
          </TextR>
        </Pressable>
        {account.error && <TextR accessibilityRole="alert" style={styles.errorText}>{text(account.error)}</TextR>}
      </View>
    );
  }

  const isError = account.status === 'error';
  const initial = (account.user?.displayName || account.user?.email || 'A').trim().charAt(0).toUpperCase();

  return (
    <View style={styles.container}>
      {account.user ? (
        <View style={styles.accountBody}>
          <View style={styles.accountRow}>
            <View style={styles.avatarWrap}>
              {account.user.photoURL ? (
                <Image source={{ uri: account.user.photoURL }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarFallback}>
                  <TextR style={styles.avatarInitial}>{initial}</TextR>
                </View>
              )}
              <View style={styles.googleBadge}>
                <GoogleGIcon size={11} />
              </View>
            </View>

            <View style={styles.accountInfo}>
              {account.user.displayName ? (
                <TextR numberOfLines={1} style={styles.displayName}>{account.user.displayName}</TextR>
              ) : null}
              {account.user.email ? (
                <TextR numberOfLines={1} style={account.user.displayName ? styles.emailSub : styles.displayName}>
                  {account.user.email}
                </TextR>
              ) : null}
              {account.status && (
                <TextR
                  accessibilityLiveRegion="polite"
                  style={[styles.statusText, isError && styles.statusTextError]}
                >
                  {t(statusLabels[account.status])}
                </TextR>
              )}
            </View>
          </View>

          <View style={styles.actionsRow}>
            {isError && (
              <Pressable
                accessibilityRole="button"
                disabled={account.busy}
                onPress={retrySync}
                style={({ pressed }) => [styles.actionBtn, styles.retryBtn, pressed && styles.actionBtnPressed]}
              >
                <RefreshCw size={15} color="#FFFFFF" strokeWidth={2.3} />
                <TextR style={styles.retryBtnText}>{t('Retry sync')}</TextR>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={account.busy}
              onPress={() => Alert.alert(
                t('Sign out'), t('Your progress will remain visible on this phone.'),
                [{ text: t('Cancel'), style: 'cancel' }, { text: t('Sign out'), onPress: signOut }],
              )}
              style={({ pressed }) => [styles.actionBtn, styles.signOutBtn, pressed && styles.actionBtnPressed]}
            >
              <LogOut size={15} color={C.primary} strokeWidth={2.2} />
              <TextR style={styles.signOutBtnText}>{t('Sign out')}</TextR>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.accountBody}>
          <View style={styles.accountRow}>
            <View style={styles.signedOutMedallion}>
              <ShieldCheck size={22} color={C.primary} strokeWidth={2.1} />
            </View>
            <View style={styles.accountInfo}>
              <TextR style={styles.displayName}>{t('Google backup')}</TextR>
              <TextR style={styles.emailSub}>{t('Save your progress across devices.')}</TextR>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={account.busy}
            onPress={() => { void signIn(); }}
            style={({ pressed }) => [styles.googleBtn, pressed && styles.actionBtnPressed]}
          >
            <GoogleGIcon size={18} />
            <TextR style={styles.googleBtnText}>{t('Continue with Google')}</TextR>
          </Pressable>
        </View>
      )}
      {account.error && <TextR accessibilityRole="alert" style={styles.errorText}>{text(account.error)}</TextR>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  accountBody: { gap: 14 },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatarWrap: {
    width: 48,
    height: 48,
    position: 'relative',
    flexShrink: 0,
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.primary,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  googleBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F3DFCF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signedOutMedallion: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FEE6D2',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  accountInfo: { flex: 1, minWidth: 0, gap: 4 },
  displayName: { fontSize: 15.5, lineHeight: 21, fontWeight: '700', color: C.ink },
  emailSub: { fontSize: 13, lineHeight: 18, color: C.muted },
  statusText: { fontSize: 13, lineHeight: 18, fontWeight: '500', color: C.muted },
  statusTextError: { color: C.primary },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionBtn: {
    flexGrow: 1,
    flexBasis: 120,
    minHeight: 42,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  signOutBtn: {
    backgroundColor: '#FFF3E8',
    borderWidth: 1.5,
    borderColor: '#F0D5BE',
    borderBottomWidth: 3,
    borderBottomColor: '#DFBFA8',
  },
  retryBtn: {
    backgroundColor: C.primary,
    borderBottomWidth: 3,
    borderBottomColor: '#B54B14',
  },
  googleBtn: {
    minHeight: 46,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E8D5C5',
    borderBottomWidth: 3,
    borderBottomColor: '#D8BFA9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  googleBtnText: {
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '700',
    color: C.ink,
    flexShrink: 1,
    textAlign: 'center',
  },
  googleOnboardingBtn: {
    minHeight: 54,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E8D5C5',
    borderBottomWidth: 3.5,
    borderBottomColor: '#D8BFA9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
    shadowColor: '#5C2B0B',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  googleOnboardingBtnText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    color: C.ink,
    flexShrink: 1,
    textAlign: 'center',
  },
  actionBtnPressed: {
    transform: [{ translateY: 1 }, { scale: 0.985 }],
    borderBottomWidth: 1.5,
  },
  signOutBtnText: { fontSize: 14, fontWeight: '700', color: C.primary },
  retryBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  errorText: { color: '#B93829', fontSize: 13, fontWeight: '600' },
});
