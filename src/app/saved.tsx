import { track } from '@/analytics/events';
import { useLanguage } from '@/i18n/provider';
import { useFocusEffect } from 'expo-router';
import { Alert, AppState, FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Bookmark, BookmarkMinus, Lightbulb, Pause, Play } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header, Screen, TextR, useDockHeight } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useContent } from '@/state/content-store';
import { StorageRecoveryNotice } from '@/components/storage-recovery-notice';
import { createSavedReplay } from '@/services/saved-replay';
import { useGitaProgress } from '@/state/gita-store';
import { prepareSavedReplay, removeSavedTeaching } from '@/services/content-cache';

export default function SavedTeachings() {
  const { t: translate, text: translateText } = useLanguage();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const insets = useSafeAreaInsets();
  const dockHeight = useDockHeight();
  const bottomClearance = Math.max(dockHeight + insets.bottom + 24, 130);

  const { snapshot } = useContent(), progress = useGitaProgress();
  const { bookmarks, toggleBookmark } = progress;
  const saved = useMemo(() => snapshot.saved.filter(v => bookmarks.has(v.id)), [snapshot.saved, bookmarks]);
  const player = useAudioPlayer(null);
  const playback = useAudioPlayerStatus(player);
  const [completionMs, setCompletionMs] = useState(0);
  useEffect(() => { if (completionMs && playback.playing && playback.currentTime * 1000 >= completionMs) { try { player.pause(); } catch {} } }, [completionMs, playback.currentTime, playback.playing, player]);
  const focused = useRef(false), alive = useRef(true);
  const [busy, setBusy] = useState(false);
  const copy = useRef({ translate, translateText });
  useEffect(() => { copy.current = { translate, translateText }; }, [translate, translateText]);
  const controller = useRef<ReturnType<typeof createSavedReplay<Awaited<ReturnType<typeof prepareSavedReplay>>>> | null>(null);
  useEffect(() => {
    alive.current = true;
    const instance = createSavedReplay({
      prepare: prepareSavedReplay,
      eligible: () => alive.current && focused.current && AppState.currentState === 'active',
      play: ready => { setCompletionMs(ready.practice.narration!.completionMs); player.replace(ready.practice.narration!.audioSource); player.play(); },
      pause: () => { try { player.pause(); } catch {} },
      busy: value => { if (alive.current) setBusy(value); },
      error: error => Alert.alert(copy.current.translate('Replay unavailable'), copy.current.translateText(String(error))),
    });
    controller.current = instance;
    const listener = AppState.addEventListener('change', state => { if (state !== 'active') instance.invalidate(); });
    return () => { alive.current = false; listener.remove(); instance.dispose(); controller.current = null; };
  }, [player]);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; controller.current?.invalidate(); };
  }, []));

  return (
    <Screen scroll={false} contentStyle={isCompact ? s.screenContentCompact : undefined}>
      <FlatList
        data={saved}
        keyExtractor={item => item.id}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={5}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[s.listContent, { paddingBottom: bottomClearance }]}
        ListHeaderComponent={
          <View style={s.listHeader}>
            <Header
              title={translate('Saved teachings')}
              back
              responsive
              showActions={false}
            />
            <StorageRecoveryNotice store={progress} />
            {!saved.length ? (
              <View style={[s.emptyCard, isCompact && s.cardCompact]}>
                <View style={s.emptyIcon}>
                  <Bookmark size={24} color={C.saffron} />
                </View>
                <TextR style={s.emptyText}>
                  {translate('Bookmark a teaching to keep its text available offline.')}
                </TextR>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item: v }) => (
          <View key={v.id} style={[s.card, isCompact && s.cardCompact]}>
            <View style={s.refPill}>
              <Bookmark size={12} color={C.saffron} style={s.noShrink} />
              <TextR style={s.refText}>
                {v.referenceLabel ?? translate('chapterVerse', { chapter: v.chapter, verse: v.verse })}
              </TextR>
            </View>

            <TextR serif style={[s.sanskrit, isCompact && s.sanskritCompact]}>
              {v.sanskrit}
            </TextR>
            {v.transliteration ? (
              <TextR serif style={s.transliteration}>
                {v.transliteration}
              </TextR>
            ) : null}

            <View style={s.divider} />

            <TextR style={s.meaning}>{v.meaning}</TextR>

            {v.takeaway ? (
              <View style={s.takeawayBox}>
                <View style={s.takeawayHeader}>
                  <Lightbulb size={13} color={C.saffron} style={s.noShrink} />
                  <TextR style={s.takeawayText}>{v.takeaway}</TextR>
                </View>
              </View>
            ) : null}

            {v.context ? <TextR style={s.contextText}>{v.context}</TextR> : null}

            {v.words.length > 0 ? (
              <View style={s.wordsWrap}>
                {v.words.map((w, i) => (
                  <View key={i} style={s.wordChip}>
                    <TextR style={s.wordText}>
                      {w.sanskrit} — {w.meaning}
                    </TextR>
                  </View>
                ))}
              </View>
            ) : null}

            <TextR style={s.hintText}>
              {translate('Expired recordings download again when you choose replay.')}
            </TextR>

            <View style={s.actionsRow}>
              <Pressable
                accessibilityRole="button"
                disabled={busy || !progress.ready}
                onPress={() => {
                  void controller.current?.replay(v.id).then(played => {
                    if (played) track('saved_content_replayed', { content_id: v.id });
                  });
                }}
                style={({ pressed }) => [
                  s.primaryBtn,
                  (busy || !progress.ready) && s.disabledBtn,
                  pressed && s.pressed,
                ]}
              >
                <Play size={15} color={C.white} style={s.noShrink} />
                <TextR style={s.primaryBtnText}>
                  {busy ? translate('Preparing recording…') : translate('Replay recording')}
                </TextR>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => controller.current?.invalidate()}
                style={({ pressed }) => [s.secondaryBtn, pressed && s.pressed]}
              >
                <Pause size={15} color={C.ink} style={s.noShrink} />
                <TextR style={s.secondaryBtnText}>{translate('Pause')}</TextR>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={!progress.ready}
              onPress={() => {
                controller.current?.invalidate();
                toggleBookmark(v.id);
                void removeSavedTeaching(v.id)
                  .then(() => track('content_saved', { content_type: 'gita', content_id: v.id, saved: false }))
                  .catch(error => Alert.alert(translate('Could not remove saved text'), translateText(String(error))));
              }}
              style={({ pressed }) => [
                s.removeBtn,
                !progress.ready && s.disabledBtn,
                pressed && s.pressed,
              ]}
            >
              <BookmarkMinus size={15} color="#A23020" style={s.noShrink} />
              <TextR style={s.removeBtnText}>{translate('Remove bookmark')}</TextR>
            </Pressable>
          </View>
        )}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  screenContentCompact: {
    paddingHorizontal: 14,
  },
  listContent: {
    flexGrow: 1,
    gap: 14,
  },
  listHeader: {
    marginBottom: 4,
  },
  noShrink: {
    flexShrink: 0,
  },
  emptyCard: {
    backgroundColor: 'rgba(255, 252, 248, 0.96)',
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderBottomWidth: 2.5,
    borderBottomColor: 'rgba(216, 144, 64, 0.25)',
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFF0E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 22,
    color: C.muted,
    textAlign: 'center',
  },
  card: {
    backgroundColor: 'rgba(255, 252, 248, 0.98)',
    borderRadius: 22,
    padding: 18,
    gap: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(216, 144, 64, 0.3)',
    borderBottomWidth: 2.5,
    shadowColor: '#8C4010',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardCompact: {
    padding: 15,
    borderRadius: 18,
  },
  refPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 6,
    backgroundColor: '#FFF0E0',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(229, 107, 39, 0.2)',
  },
  refText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
    color: '#9A3C08',
    flexShrink: 1,
  },
  sanskrit: {
    fontSize: 20,
    lineHeight: 31,
    fontWeight: '700',
    color: '#2E180D',
    marginTop: 4,
  },
  sanskritCompact: {
    fontSize: 18,
    lineHeight: 28,
  },
  transliteration: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#5C4335',
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(180, 130, 90, 0.16)',
    marginVertical: 2,
  },
  meaning: {
    fontSize: 15,
    lineHeight: 23,
    color: C.ink,
    fontWeight: '500',
  },
  takeawayBox: {
    backgroundColor: '#FFF4E6',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(229, 107, 39, 0.18)',
  },
  takeawayHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  takeawayText: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    lineHeight: 21,
    fontWeight: '700',
    color: '#431407',
  },
  contextText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: C.muted,
  },
  wordsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  wordChip: {
    maxWidth: '100%',
    backgroundColor: '#FFF7EE',
    borderWidth: 1,
    borderColor: 'rgba(216, 144, 64, 0.22)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  wordText: {
    fontSize: 12.5,
    lineHeight: 19,
    color: '#5C3826',
    fontWeight: '600',
    flexShrink: 1,
  },
  hintText: {
    fontSize: 12,
    lineHeight: 18,
    color: C.muted,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    flexGrow: 1,
    flexBasis: 160,
    minHeight: 46,
    borderRadius: 23,
    backgroundColor: C.saffron,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderBottomWidth: 2.5,
    borderBottomColor: '#A8470C',
  },
  primaryBtnText: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '800',
    color: C.white,
    textAlign: 'center',
    flexShrink: 1,
  },
  secondaryBtn: {
    flexGrow: 1,
    flexBasis: 100,
    minHeight: 46,
    borderRadius: 23,
    backgroundColor: '#FFF0E0',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: 'rgba(229, 107, 39, 0.22)',
  },
  secondaryBtnText: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
    color: C.ink,
    textAlign: 'center',
    flexShrink: 1,
  },
  removeBtn: {
    minHeight: 46,
    width: '100%',
    borderRadius: 23,
    backgroundColor: '#FDF0EE',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: 'rgba(162, 48, 32, 0.2)',
  },
  removeBtnText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '700',
    color: '#A23020',
    textAlign: 'center',
    flexShrink: 1,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
});
