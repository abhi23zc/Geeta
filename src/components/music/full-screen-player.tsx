import { useMotionEnvironment } from '@/hooks/use-motion-environment';
import { Image } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BookOpen,
  ChevronDown,
  Clock,
  Download,
  Gauge,
  Heart,
  ListMusic,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Flame,
  Check,
  Music,
  X,
} from 'lucide-react-native';
import { useMusicPlayer } from '@/state/music-player-store';
import { useLanguage } from '@/i18n/provider';
import { TextR, DawnMeshBackdrop } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { SmoothSegmentedTabs } from './smooth-segmented-tabs';
import { MusicArtwork } from './music-artwork';
import { formatUserFriendlyPlayerError } from './music-player-error';
import { downloadTrack } from '@/services/music-downloads';
import { useMusicDownloads } from '@/services/use-music-downloads';
import type { SleepTimerOption } from '@/types/music';
import {
  ScreenTourOverlay,
  TourHelpButton,
  TourScrollProvider,
  TourTarget,
  useScrollViewTourBridge,
  useScreenTour,
} from '@/features/screen-tour';

const time = (ms: number) =>
  `${Math.floor(Math.max(0, ms) / 60000)}:${String(
    Math.floor(Math.max(0, ms) / 1000) % 60,
  ).padStart(2, '0')}`;

type PlayerTab = 'art' | 'lyrics' | 'queue';

export function FullScreenPlayer() {
  const p = useMusicPlayer();
  const [tab, setTab] = useState<PlayerTab>('art');
  const trackKey = p.currentTrack ? `${p.currentTrack.id}-${p.currentTrack.revision}` : '';
  const [previousTrack, setPreviousTrack] = useState(trackKey);
  if (previousTrack !== trackKey) {
    setPreviousTrack(trackKey);
    if (tab === 'lyrics' && !p.currentTrack?.lyrics?.length) setTab('art');
  }
  return p.isFullPlayerVisible && p.currentTrack ? (
    <PlayerBody tab={tab === 'lyrics' && !p.currentTrack.lyrics?.length ? 'art' : tab} setTab={setTab} />
  ) : null;
}

function PlayerBody({ tab, setTab }: { tab: PlayerTab; setTab: (tab: PlayerTab) => void }) {
  const motion = useMotionEnvironment();
  const p = useMusicPlayer();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const tr = (en: string, hi: string, hinglish: string) => ({ en, hi, hinglish })[language];

  const [sheet, setSheet] = useState<'speed' | 'timer' | null>(null);
  const [barWidth, setBarWidth] = useState(1);
  const [drag, setDrag] = useState<number | null>(null);
  const [follow, setFollow] = useState(true);
  const [message, setMessage] = useState('');
  const { views: downloadViews } = useMusicDownloads();
  const [downloadError, setDownloadError] = useState('');
  const [downloadPending, setDownloadPending] = useState(false);

  const seekBar = useRef<View>(null);
  const seekBarX = useRef(0);
  const progress = useSharedValue(0);
  const thumbStyle = useAnimatedStyle(() => ({ left: `${Math.max(0, Math.min(97, progress.value))}%` }));
  const progressStyle = useAnimatedStyle(() => ({ width: `${progress.value}%` }));
  useEffect(() => {
    const position = drag ?? p.seekTargetMs ?? p.positionMs;
    const ratio = p.durationMs > 0 ? Math.min(100, position / p.durationMs * 100) : 0;
    cancelAnimation(progress);
    progress.value = ratio;
    if (drag === null && p.isPlaying && !p.isBuffering && !p.isSeeking && !motion.reduced && p.durationMs > 0) {
      progress.value = withTiming(Math.min(100, ratio + 250 * p.playbackRate / p.durationMs * 100), { duration: 250, easing: Easing.linear });
    }
  }, [drag, p.positionMs, p.seekTargetMs, p.durationMs, p.isPlaying, p.isBuffering, p.isSeeking, p.playbackRate, motion.reduced, progress]);
  const scroll = useRef<ScrollView>(null);
  const lyricY = useRef<Record<number, number>>({});
  const recordingKey = `${p.queueEntries[p.queueIndex]?.entryId}-${p.currentTrack?.id}-${p.currentTrack?.revision}`;
  const [previousRecording, setPreviousRecording] = useState(recordingKey);
  if (previousRecording !== recordingKey) {
    setPreviousRecording(recordingKey);
    setDrag(null);
    setFollow(true);
    setMessage('');
    setDownloadError('');setDownloadPending(false);
    setSheet(null);
  }
  useEffect(() => { lyricY.current = {}; }, [recordingKey]);


  // Centered Disc Smooth Circular Rotation when Playing
  const discRotation = useSharedValue(0);

  useEffect(() => {
    if (p.isPlaying && motion.motionReady && !motion.reduced) {
      discRotation.value = withRepeat(
        withTiming(discRotation.value + 360, {
          duration: 20000,
          easing: Easing.linear,
        }),
        -1,
        false,
      );
    } else {
      cancelAnimation(discRotation);
    }
    return () => cancelAnimation(discRotation);
  }, [p.isPlaying, motion.motionReady, motion.reduced, discRotation]);

  const animatedDiscStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${discRotation.value}deg` }],
  }));

  const track = p.currentTrack;
  const activeLyric =
    track?.lyrics?.findIndex(
      (l) => p.positionMs >= l.startMs && p.positionMs < l.endMs,
    ) ?? -1;

  useEffect(() => {
    if (follow && tab === 'lyrics' && activeLyric >= 0) {
      scroll.current?.scrollTo({
        y: Math.max(0, (lyricY.current[activeLyric] ?? 0) - 50),
        animated: true,
      });
    }
  }, [activeLyric, follow, tab]);

  const recordingRef = useRef(recordingKey);
  useEffect(() => { recordingRef.current = recordingKey; return () => { recordingRef.current = ''; }; }, [recordingKey]);
  const download = downloadViews.find(v => v.hash === p.currentTrack?.asset?.sha256);
  const downloadSaved = !!p.currentTrack?.bundledId || !!download?.saved && download.status === 'ready';
  const downloadBusy = downloadPending || !!download?.saved && ['queued', 'downloading', 'verifying'].includes(download.status);
  const downloadDisabled = Platform.OS === 'web' || downloadSaved || downloadBusy || !p.currentTrack?.asset;
  const percentage = download ? Math.min(99, Math.floor(download.bytesWritten / download.totalBytes * 100)) : 0;
  const downloadLabel = p.currentTrack?.bundledId ? tr("Included with app", "ऐप में शामिल", "App ke saath milta hai") : downloadSaved ? tr("Downloaded ✓", "डाउनलोड हो गया ✓", "Download ho gaya ✓") : downloadBusy ? `${tr("Downloading…", "डाउनलोड हो रहा है…", "Download ho raha hai…")} ${percentage}%` : downloadError || download?.saved && ['failed','paused','cancelled'].includes(download.status) ? tr("Retry download", "फिर डाउनलोड करें", "Phir download karein") : tr("Download", "डाउनलोड", "Download karein");
  const { scrollRef: playerScrollRef, onScroll: onPlayerScroll, scrollBy: playerScrollBy } = useScrollViewTourBridge();
  useScreenTour('player', { enabled: p.isFullPlayerVisible && !!track && !sheet });

  if (!p.isFullPlayerVisible || !track) return null;

  const seek = (x: number) =>
    Math.round(Math.min(1, Math.max(0, (x - seekBarX.current) / Math.max(1, barWidth))) * p.durationMs);

  const run = (fn: () => Promise<unknown>) => {
    void fn().catch((e) => setMessage(String(e)));
  };

  const isFav = p.isFavorite(track.id);
  const artSize = Math.min(width - 64, 280);
  const currentPos = drag ?? p.seekTargetMs ?? p.positionMs;

  return (
    <Modal
      visible
      animationType={
        motion.reduced || !motion.motionReady ? 'none' : 'slide'
      }
      onRequestClose={() => (sheet ? setSheet(null) : p.closeFullPlayer())}
    >
      <View
        style={[
          styles.root,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        {/* Background Dawn Mesh Gradient + Dynamic Blurred Artwork Atmosphere */}
        <DawnMeshBackdrop />
        {!!(track.artworkUrl ?? track.artworkThumbnail) && (
          <>
            <Image
              source={{ uri: (track.artworkUrl ?? track.artworkThumbnail)! }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              blurRadius={60}
              cachePolicy="memory-disk"
            />
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: 'rgba(255, 248, 240, 0.78)' },
              ]}
            />
          </>
        )}

        <TourScrollProvider scrollBy={playerScrollBy}>
          <ScrollView
            ref={playerScrollRef}
            onScroll={(e) => onPlayerScroll(e.nativeEvent.contentOffset.y)}
            scrollEventThrottle={16}
            contentContainerStyle={[
              styles.scrollContent,
              { maxWidth: Math.min(width, 540) },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {/* Top Navigation Bar */}
            <View style={styles.topBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr("Close player", "प्लेयर बंद करें", "Player band karein")}
                onPress={p.closeFullPlayer}
                hitSlop={12}
                style={({ pressed }) => [
                  styles.circleIconBtn,
                  pressed && { opacity: 0.75, transform: [{ scale: 0.95 }] },
                ]}
              >
                <ChevronDown size={22} color={C.ink} strokeWidth={2.4} />
              </Pressable>

              <View style={styles.topHeaderPill}>
                <Flame size={12} color={C.saffron} fill={C.saffron} />
                <TextR style={styles.topHeaderPillText}>
                  {tr("SACRED AUDIO", "पवित्र संगीत", "Bhakti music")}
                </TextR>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TourHelpButton screenId="player" size={38} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    isFav
                      ? tr("Remove favorite", "पसंदीदा हटाएँ", "Pasand se hatayein")
                      : tr("Add favorite", "पसंदीदा बनाएँ", "Pasand mein rakhein")
                  }
                  onPress={() => p.toggleFavorite(track.id)}
                  hitSlop={12}
                  style={({ pressed }) => [
                    styles.circleIconBtn,
                    isFav && styles.circleIconBtnActive,
                    pressed && { opacity: 0.75, transform: [{ scale: 0.95 }] },
                  ]}
                >
                  <Heart
                    size={20}
                    color={isFav ? C.saffron : C.ink}
                    fill={isFav ? C.saffron : 'transparent'}
                    strokeWidth={2.2}
                  />
                </Pressable>
              </View>
            </View>

            {/* Segmented Mode Tab Bar (Art / Lyrics / Queue) */}
            <TourTarget id="player.tabs">
              <SmoothSegmentedTabs
                tabs={[
                  { id: 'art' as const, label: tr("Sacred Art", "चित्र", "Bhakti ki tasveer"), icon: Music },
                  ...(track.lyrics?.length
                    ? [{ id: 'lyrics' as const, label: tr("Shlokas & Meaning", "श्लोक व अर्थ", "Shlok aur matlab"), icon: BookOpen }]
                    : []),
                  { id: 'queue' as const, label: `${tr("Playing next", "इसके बाद क्या बजेगा", "Aage kya bajega")} (${p.queue.length})`, icon: ListMusic },
                ]}
                activeTab={tab}
                onSelectTab={setTab}
              />
            </TourTarget>

          {/* Tab 1: Sacred Medallion Art */}
          {tab === 'art' && (
            <View style={styles.medallionSection}>
              {/* Outer Golden Aura Glow */}
              <View
                style={[
                  styles.medallionHalo,
                  { width: artSize + 24, height: artSize + 24, borderRadius: (artSize + 24) / 2 },
                  p.isPlaying && styles.medallionHaloPlaying,
                ]}
                pointerEvents="none"
              />
              <Animated.View
                style={[
                  styles.medallionOuter,
                  { width: artSize, height: artSize, borderRadius: artSize / 2 },
                  p.isPlaying && styles.medallionOuterPlaying,
                  animatedDiscStyle,
                ]}
              >
                <MusicArtwork
                  uri={track.artworkUrl}
                  category={track.categoryTheme ?? track.category}
                  style={styles.medallionArtwork}
                  iconSize={64}
                />
              </Animated.View>
            </View>
          )}

          {/* Tab 2: Synchronized Shlokas & Meaning */}
          {tab === 'lyrics' && (
            <View style={styles.lyricsCardWrap}>
              <ScrollView
                ref={scroll}
                style={styles.lyricsScroll}
                onScrollBeginDrag={() => setFollow(false)}
                showsVerticalScrollIndicator={false}
              >
                {track.lyrics?.map((l, i) => {
                  const isActive = i === activeLyric;
                  return (
                    <Pressable
                      key={`${l.startMs}-${i}`}
                      onLayout={(e) => {
                        lyricY.current[i] = e.nativeEvent.layout.y;
                      }}
                      onPress={() => run(() => p.seekTo(l.startMs))}
                      accessibilityRole="button"
                      accessibilityLabel={`${tr("Go to", "यहाँ जाएँ", "Yahan jaayein")} ${time(
                        l.startMs,
                      )}`}
                      style={[
                        styles.lyricVerseBox,
                        isActive && styles.lyricVerseBoxActive,
                      ]}
                    >
                      <TextR style={[styles.sanskritText, isActive && styles.sanskritTextActive]}>
                        {l.sanskrit}
                      </TextR>
                      {!!l.transliteration && (
                        <TextR style={styles.translitText}>
                          {l.transliteration}
                        </TextR>
                      )}
                      <TextR style={[styles.translationText, isActive && styles.translationTextActive]}>
                        {l.translation}
                      </TextR>
                    </Pressable>
                  );
                })}
              </ScrollView>
              {!follow && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setFollow(true)}
                  style={styles.followPill}
                >
                  <BookOpen size={12} color="#FFFFFF" />
                  <TextR style={styles.followPillText}>
                    {tr("Follow shlokas", "बोल के साथ चलें", "Saath mein shlok padhein")}
                  </TextR>
                </Pressable>
              )}
            </View>
          )}

          {/* Tab 3: Playlist Queue */}
          {tab === 'queue' && (
            <ScrollView
              style={styles.queueContainer}
              nestedScrollEnabled
              showsVerticalScrollIndicator
            >
              {p.queue.map((t, i) => {
                const isCurrentInQueue = i === p.queueIndex;
                const isAvail = t.availability === 'available';
                return (
                  <Pressable
                    key={p.queueEntries[i].entryId}
                    onPress={() => run(() => p.selectEntry(p.queueEntries[i].entryId))}
                    disabled={!isAvail}
                    accessibilityRole="button"
                    style={[
                      styles.queueRow,
                      isCurrentInQueue && styles.queueRowActive,
                      !isAvail && { opacity: 0.5 },
                    ]}
                  >
                    <View style={styles.queueIndexCircle}>
                      {isCurrentInQueue && p.isPlaying ? (
                        <Play size={11} color={C.primary} fill={C.primary} />
                      ) : (
                        <TextR style={styles.queueIndexText}>{i + 1}</TextR>
                      )}
                    </View>

                    <View style={styles.queueInfoCol}>
                      <TextR
                        style={[
                          styles.queueTrackTitle,
                          isCurrentInQueue && { color: C.primary, fontWeight: '800' },
                        ]}
                        numberOfLines={1}
                      >
                        {t.title}
                      </TextR>
                      <TextR style={styles.queueTrackArtist} numberOfLines={1}>
                        {t.subtitle || t.artist || (isAvail ? tr("Available", "उपलब्ध", "Mil sakta hai") : tr("Coming soon", "शीघ्र आ रहा है", "Jald aayega"))}
                      </TextR>
                    </View>

                    <TextR style={styles.queueTrackDuration}>
                      {isAvail ? time(t.durationMs) : tr("Preview", "पूर्वावलोकन", "Thoda sunein")}
                    </TextR>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* Track Titles & Metadata */}
          <View style={styles.trackDetailsCol}>
            <TextR serif style={styles.trackTitle}>
              {track.title}
            </TextR>
            <TextR style={styles.trackArtist}>
              {track.subtitle || track.artist || (track.raga ? `${track.raga} · ` : '') + tr("Daily Meditation", "दैनिक ध्यान", "Roz ka dhyan")}
            </TextR>
          </View>

          {/* Playback loading is shown only inside the main transport button. */}
          {p.error && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <TextR style={styles.errorText}>
                {formatUserFriendlyPlayerError(p.error, language)}
              </TextR>
              <Pressable
                onPress={() => run(p.retry)}
                style={styles.retryBtn}
                accessibilityRole="button"
              >
                <TextR style={styles.retryBtnText}>{tr("Retry", "फिर प्रयास करें", "Phir koshish karein")}</TextR>
              </Pressable>
            </View>
          )}

          {/* Interactive Scrub Bar */}
          <TourTarget id="player.scrubber">
            <View style={styles.scrubberSection}>
            <View
              ref={seekBar}
              onLayout={(e) => { setBarWidth(e.nativeEvent.layout.width); seekBar.current?.measureInWindow((x) => { seekBarX.current = x; }); }}
              style={styles.scrubTrack}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={tr("Position in the recording", "रिकॉर्डिंग में अभी कहाँ हैं", "Recording mein abhi kahan hain")}
              accessibilityValue={{
                min: 0,
                max: Math.round(p.durationMs / 1000),
                now: Math.round(p.positionMs / 1000),
                text: `${time(p.positionMs)} / ${time(p.durationMs)}`,
              }}
              accessibilityState={{ disabled: !p.seekable }}
              accessibilityActions={[
                { name: 'increment', label: tr("Forward 15 seconds", "15 सेकंड आगे", "15 second aage") },
                { name: 'decrement', label: tr("Back 15 seconds", "15 सेकंड पीछे", "15 second peeche") },
              ]}
              onAccessibilityAction={(e) =>
                run(() =>
                  p.seekTo(
                    p.positionMs +
                      (e.nativeEvent.actionName === 'increment' ? 15000 : -15000),
                  ),
                )
              }
              onStartShouldSetResponder={() => p.seekable && p.durationMs > 0}
              onMoveShouldSetResponder={() => p.seekable && p.durationMs > 0}
              onResponderGrant={(e) => { seekBar.current?.measureInWindow((x) => { seekBarX.current = x; }); setDrag(seek(e.nativeEvent.pageX)); }}
              onResponderMove={(e) => setDrag(seek(e.nativeEvent.pageX))}
              onResponderRelease={(e) => {
                run(() => p.seekTo(seek(e.nativeEvent.pageX)));
                setDrag(null);
              }}
              onResponderTerminate={() => setDrag(null)}
            >
              {/* Scrub Track Rail */}
              <View pointerEvents="none" style={styles.scrubRail}>
                <View style={[StyleSheet.absoluteFill, { backgroundColor: '#EDCDB9', width: `${p.durationMs > 0 ? Math.min(100, p.bufferedPositionMs / p.durationMs * 100) : 0}%` }]} />
                <Animated.View style={[styles.scrubFill, progressStyle]} />
              </View>

              {/* Illuminated Thumb */}
              <Animated.View pointerEvents="none" style={[styles.scrubThumb, thumbStyle]} />
            </View>

            <View style={styles.timeRow}>
              <TextR style={styles.timeText}>{time(currentPos)}</TextR>
              <TextR style={styles.timeText}>{time(p.durationMs)}</TextR>
            </View>
          </View>

          {/* Main Devotional Transport Controls */}
          <View style={styles.transportRow}>
            {/* Shuffle */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr("Mix up the order", "आगे-पीछे के क्रम में चलाएँ", "Mile-jule kram mein bajayein")}
              accessibilityState={{ selected: p.shuffle }}
              onPress={p.toggleShuffle}
              style={({ pressed }) => [
                styles.transportAuxBtn,
                p.shuffle && styles.transportAuxBtnActive,
                pressed && { opacity: 0.7 },
              ]}
            >
              <Shuffle
                size={20}
                color={p.shuffle ? C.primary : C.muted}
                strokeWidth={2.2}
              />
            </Pressable>

            {/* Previous */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr("Previous", "पिछला", "Pichhla")}
              disabled={!p.canPrevious}
              accessibilityState={{ disabled: !p.canPrevious }}
              onPress={() => run(p.prevTrack)}
              style={({ pressed }) => [
                styles.transportSkipBtn,
                !p.canPrevious && { opacity: 0.35 },
                pressed && { opacity: 0.8, transform: [{ scale: 0.94 }] },
              ]}
            >
              <SkipBack size={24} color={C.ink} strokeWidth={2.4} />
            </Pressable>

            {/* Grand Circular 3D Saffron Play/Pause Button */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                p.isLoading ? tr("Cancel loading", "लोड करना रद्द करें", "Load karna rokein") : p.isPlaying ? tr("Pause", "रोकें", "Rokein") : tr("Play", "चलाएँ", "Chalayein")
              }
              accessibilityState={{ busy: p.isLoading || p.isBuffering || p.isSeeking }}
              onPress={p.togglePlayPause}
              style={({ pressed }) => [
                styles.mainPlayBtn,
                pressed && { transform: [{ scale: 0.94 }], opacity: 0.92 },
              ]}
            >
              {p.isLoading || p.isBuffering || p.isSeeking ? <ActivityIndicator color="#FFFFFF" /> : p.isPlaying ? (
                <Pause size={30} color="#FFFFFF" fill="#FFFFFF" />
              ) : (
                <Play
                  size={30}
                  color="#FFFFFF"
                  fill="#FFFFFF"
                  style={{ marginLeft: 3 }}
                />
              )}
            </Pressable>

            {/* Next */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr("Next", "अगला", "Agla")}
              disabled={!p.canNext}
              accessibilityState={{ disabled: !p.canNext }}
              onPress={() => run(p.nextTrack)}
              style={({ pressed }) => [
                styles.transportSkipBtn,
                !p.canNext && { opacity: 0.35 },
                pressed && { opacity: 0.8, transform: [{ scale: 0.94 }] },
              ]}
            >
              <SkipForward size={24} color={C.ink} strokeWidth={2.4} />
            </Pressable>

            {/* Repeat */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${tr("Repeat", "दोहराएँ", "Dobara bajayein")}: ${tr(
                { off: 'Off', all: 'All recordings', one: 'This recording' }[p.repeatMode],
                { off: 'बंद', all: 'सभी रिकॉर्डिंग', one: 'यह रिकॉर्डिंग' }[p.repeatMode],
                { off: 'Band', all: 'Saari recordings', one: 'Yeh recording' }[p.repeatMode],
              )}`}
              onPress={p.cycleRepeatMode}
              style={({ pressed }) => [
                styles.transportAuxBtn,
                p.repeatMode !== 'off' && styles.transportAuxBtnActive,
                pressed && { opacity: 0.7 },
              ]}
            >
              {p.repeatMode === 'one' ? (
                <Repeat1 size={20} color={C.primary} strokeWidth={2.2} />
              ) : (
                <Repeat
                  size={20}
                  color={p.repeatMode !== 'off' ? C.primary : C.muted}
                  strokeWidth={2.2}
                />
              )}
            </Pressable>
            </View>
          </TourTarget>

          {!!p.persistenceError && <View style={styles.alertNotice} accessibilityRole="alert"><TextR style={styles.alertNoticeText}>{tr("Listening progress or favorites could not be saved.", "सुनने की प्रगति या पसंद सहेजी नहीं जा सकी।", "Sune hue hisse ya pasand ki list save nahi hui.")}</TextR></View>}
          {/* Secondary Utilities Bar (Speed / Timer / Downloads) */}
          <TourTarget id="player.utilities" style={styles.utilitiesRow}>
            {/* Speed Pill */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr("Listening speed", "सुनने की रफ़्तार", "Sunne ki raftaar")}
              onPress={() => setSheet('speed')}
              style={({ pressed }) => [
                styles.utilityPill,
                pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] },
              ]}
            >
              <Gauge size={14} color={C.primary} strokeWidth={2.2} />
              <TextR style={styles.utilityPillText}>
                {p.playbackRate}×
              </TextR>
            </Pressable>

            {/* Sleep Timer Pill */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr("Stop music after a set time", "तय समय बाद संगीत बंद करें", "Music band hone ka samay")}
              onPress={() => setSheet('timer')}
              style={({ pressed }) => [
                styles.utilityPill,
                !!p.sleepTimer && styles.utilityPillActive,
                pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] },
              ]}
            >
              <Moon
                size={14}
                color={p.sleepTimer ? C.primary : C.primary}
                strokeWidth={2.2}
              />
              <TextR
                style={[
                  styles.utilityPillText,
                  !!p.sleepTimer && { color: C.primary, fontWeight: '800' },
                ]}
              >
                {p.sleepTimer === 'end-of-track'
                  ? tr("End of track", "ट्रैक अंत", "Recording ka ant")
                  : p.sleepRemainingMs !== null
                  ? time(p.sleepRemainingMs)
                  : tr("Stop music after a set time", "तय समय बाद संगीत बंद करें", "Music band hone ka samay")}
              </TextR>
            </Pressable>

            {/* One tap saves this recording for offline playback. */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={downloadLabel}
              accessibilityState={{ disabled: downloadDisabled, busy: downloadBusy }}
              disabled={downloadDisabled}
              onPress={() => {
                setDownloadError('');setDownloadPending(true);
                const selected = recordingKey;
                void downloadTrack(track).catch(() => { if (recordingRef.current === selected) setDownloadError(tr("Could not download. Tap Retry.", "डाउनलोड नहीं हुआ। फिर प्रयास करें।", "Download nahi hua. Phir koshish karein.")); }).finally(() => { if (recordingRef.current === selected) setDownloadPending(false); });
              }}
              style={({ pressed }) => [styles.utilityPill, pressed && { opacity: 0.8 }]}
            >
              {downloadSaved ? <Check size={14} color={C.primary} /> : <Download size={14} color={C.primary} />}
              <TextR style={styles.utilityPillText}>{downloadLabel}</TextR>
            </Pressable>
          </TourTarget>

          {!!downloadError && !downloadSaved && !downloadBusy && <TextR accessibilityRole="alert" style={styles.alertNoticeText}>{downloadError}</TextR>}
          {!!message && (
            <View style={styles.alertNotice} accessibilityRole="alert">
              <TextR style={styles.alertNoticeText}>{message}</TextR>
            </View>
          )}
          </ScrollView>
        </TourScrollProvider>

        {/* Modal Sheet for Speed / Sleep Timer / Downloads */}
        <Modal
          visible={sheet !== null}
          transparent
          animationType={motion.reduced || !motion.motionReady ? 'none' : 'fade'}
          onRequestClose={() => setSheet(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              {/* Sheet Drag Handle */}
              <View style={styles.sheetHandle} />

              <View style={styles.sheetHeaderRow}>
                <TextR serif style={styles.sheetTitle}>
                  {sheet === 'speed'
                    ? tr("Listening speed", "सुनने की रफ़्तार", "Sunne ki raftaar")
                    : tr("Stop music after a set time", "तय समय बाद संगीत बंद करें", "Music band hone ka samay")}
                </TextR>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr("Close options", "विकल्प बंद करें", "Options band karein")}
                  onPress={() => setSheet(null)}
                  hitSlop={10}
                  style={styles.sheetCloseBtn}
                >
                  <X size={18} color={C.ink} strokeWidth={2.4} />
                </Pressable>
              </View>

              {/* Speed Options */}
              {sheet === 'speed' && (
                <View style={styles.optionsList}>
                  {[0.75, 1, 1.25, 1.5, 2].map((rate) => {
                    const isSelected = p.playbackRate === rate;
                    return (
                      <Pressable
                        key={rate}
                        onPress={() => {
                          p.setPlaybackRate(rate);
                          setSheet(null);
                        }}
                        style={[
                          styles.optionItem,
                          isSelected && styles.optionItemActive,
                        ]}
                      >
                        <TextR
                          style={[
                            styles.optionItemText,
                            isSelected && styles.optionItemTextActive,
                          ]}
                        >
                          {rate}×
                        </TextR>
                        {isSelected && (
                          <Check size={16} color={C.saffron} strokeWidth={2.4} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {/* Sleep Timer Options */}
              {sheet === 'timer' && (
                <View style={styles.optionsList}>
                  {(
                    [
                      null,
                      5,
                      10,
                      15,
                      30,
                      45,
                      60,
                      'end-of-track',
                    ] as SleepTimerOption[]
                  ).map((opt) => {
                    const isSelected = p.sleepTimer === opt;
                    const label =
                      opt === null
                        ? tr("Off", "बंद", "Band")
                        : opt === 'end-of-track'
                        ? tr("End of track", "ट्रैक के अंत में", "Recording ka ant")
                        : `${opt} ${tr("minutes", "मिनट", "minute")}`;

                    return (
                      <Pressable
                        key={String(opt)}
                        onPress={() => {
                          p.setSleepTimer(opt);
                          setSheet(null);
                        }}
                        style={[
                          styles.optionItem,
                          isSelected && styles.optionItemActive,
                        ]}
                      >
                        <TextR
                          style={[
                            styles.optionItemText,
                            isSelected && styles.optionItemTextActive,
                          ]}
                        >
                          {label}
                        </TextR>
                        {isSelected && (
                          <Clock size={16} color={C.saffron} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}

            </View>
          </View>
        </Modal>
        <ScreenTourOverlay scope="player" />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  ambientAuraTop: {
    position: 'absolute',
    top: -60,
    alignSelf: 'center',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(244, 185, 66, 0.18)',
  },
  ambientAuraBottom: {
    position: 'absolute',
    bottom: -60,
    alignSelf: 'center',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(229, 107, 39, 0.14)',
  },
  scrollContent: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    marginBottom: 8,
  },
  circleIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(215, 150, 100, 0.25)',
    borderBottomWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8C4010',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  circleIconBtnActive: {
    backgroundColor: '#FFF4EB',
    borderColor: 'rgba(229, 107, 39, 0.4)',
    borderBottomColor: C.saffron,
  },
  topHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(254, 236, 220, 0.85)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: 'rgba(244, 185, 66, 0.4)',
    shadowColor: '#8C4010',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  topHeaderPillText: {
    fontSize: 11,
    color: C.primary,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  segmentedWrap: {
    flexDirection: 'row',
    backgroundColor: 'rgba(254, 236, 220, 0.75)',
    borderRadius: 16,
    padding: 4,
    marginBottom: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  segmentedItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8.5,
    borderRadius: 12,
  },
  segmentedItemActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    shadowColor: '#8C4010',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentedText: {
    fontSize: 12.5,
    color: C.muted,
    fontWeight: '600',
  },
  segmentedTextActive: {
    color: C.primary,
    fontWeight: '800',
  },
  medallionSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 14,
    position: 'relative',
  },
  medallionHalo: {
    position: 'absolute',
    backgroundColor: 'rgba(244, 185, 66, 0.22)',
    shadowColor: C.gold,
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 4,
  },
  medallionHaloPlaying: {
    backgroundColor: 'rgba(229, 107, 39, 0.25)',
    shadowColor: C.saffron,
    shadowOpacity: 0.6,
  },
  medallionOuter: {
    overflow: 'hidden',
    borderWidth: 3.5,
    borderColor: 'rgba(244, 185, 66, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8C4010',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
    backgroundColor: '#FFF2E0',
  },
  medallionOuterPlaying: {
    borderColor: C.gold,
    shadowColor: C.saffron,
    shadowOpacity: 0.35,
  },
  medallionArtwork: {
    width: '100%',
    height: '100%',
  },
  lyricsCardWrap: {
    height: 290,
    backgroundColor: 'rgba(255, 248, 242, 0.92)',
    borderRadius: 22,
    padding: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(215, 150, 100, 0.25)',
    borderBottomWidth: 2,
    shadowColor: '#8C4010',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    marginBottom: 12,
    position: 'relative',
  },
  lyricsScroll: {
    flex: 1,
  },
  lyricVerseBox: {
    padding: 12,
    borderRadius: 14,
    marginBottom: 8,
    gap: 4,
  },
  lyricVerseBoxActive: {
    backgroundColor: 'rgba(244, 185, 66, 0.16)',
    borderWidth: 1.2,
    borderColor: 'rgba(244, 185, 66, 0.45)',
  },
  sanskritText: {
    fontSize: 16.5,
    color: C.ink,
    fontWeight: '700',
    lineHeight: 24,
  },
  sanskritTextActive: {
    color: C.primary,
  },
  translitText: {
    fontSize: 12.5,
    color: C.muted,
    fontStyle: 'italic',
  },
  translationText: {
    fontSize: 13,
    color: C.inkSoft,
    lineHeight: 18.5,
  },
  translationTextActive: {
    color: C.ink,
    fontWeight: '700',
  },
  followPill: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.saffron,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    shadowColor: C.saffron,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.4)',
  },
  followPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  queueContainer: {
    height: 290,
    flexGrow: 0,
    marginBottom: 12,
  },
  queueRow: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginBottom: 8,
    backgroundColor: '#FFFCF8',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(215, 150, 100, 0.22)',
    borderBottomWidth: 2,
    shadowColor: '#8C4010',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    gap: 12,
  },
  queueRowActive: {
    backgroundColor: '#FFF9F2',
    borderColor: 'rgba(229, 107, 39, 0.45)',
    borderBottomColor: C.saffron,
  },
  queueIndexCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(229, 107, 39, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueIndexText: {
    fontSize: 11.5,
    color: C.primary,
    fontWeight: '800',
  },
  queueInfoCol: {
    flex: 1,
  },
  queueTrackTitle: {
    fontSize: 14,
    color: C.ink,
    fontWeight: '600',
  },
  queueTrackArtist: {
    fontSize: 11.5,
    color: C.muted,
    marginTop: 2,
  },
  queueTrackDuration: {
    fontSize: 11.5,
    color: C.mutedSoft,
    fontWeight: '600',
  },
  trackDetailsCol: {
    alignItems: 'center',
    marginVertical: 10,
    paddingHorizontal: 12,
  },
  trackTitle: {
    fontSize: 23,
    color: C.ink,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  trackArtist: {
    fontSize: 13.5,
    color: C.muted,
    marginTop: 4,
    textAlign: 'center',
    fontWeight: '500',
  },
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 6,
  },
  loadingBannerText: {
    color: C.primary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(211, 47, 47, 0.1)',
    borderRadius: 12,
    padding: 10,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(211, 47, 47, 0.25)',
  },
  errorText: {
    color: '#C62828',
    fontSize: 12,
    flex: 1,
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: C.primary,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  scrubberSection: {
    marginTop: 8,
    marginBottom: 4,
  },
  scrubTrack: {
    height: 32,
    justifyContent: 'center',
    position: 'relative',
  },
  scrubRail: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(140, 64, 16, 0.12)',
    overflow: 'hidden',
  },
  scrubFill: {
    height: '100%',
    backgroundColor: C.saffron,
    borderRadius: 3,
  },
  scrubThumb: {
    position: 'absolute',
    top: 8,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 2.5,
    borderColor: C.saffron,
    shadowColor: C.saffron,
    shadowOpacity: 0.5,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
    marginLeft: -8,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -2,
  },
  timeText: {
    fontSize: 12,
    color: C.mutedSoft,
    fontWeight: '600',
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    marginVertical: 12,
  },
  transportAuxBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transportAuxBtnActive: {
    backgroundColor: 'rgba(229, 107, 39, 0.12)',
  },
  transportSkipBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFCF8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(215, 150, 100, 0.25)',
    borderBottomWidth: 2,
    shadowColor: '#8C4010',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  mainPlayBtn: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: C.saffron,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 2,
    borderTopColor: 'rgba(255, 255, 255, 0.45)',
    shadowColor: C.saffron,
    shadowOpacity: 0.38,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  utilitiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 6,
  },
  utilityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFCF8',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderTopColor: '#FFFFFF',
    borderBottomColor: 'rgba(215, 150, 100, 0.22)',
    borderBottomWidth: 2,
    shadowColor: '#8C4010',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  utilityPillActive: {
    backgroundColor: '#FFF7EF',
    borderColor: 'rgba(229, 107, 39, 0.45)',
    borderBottomColor: C.saffron,
  },
  utilityPillText: {
    fontSize: 12,
    color: C.inkSoft,
    fontWeight: '700',
  },
  alertNotice: {
    marginTop: 12,
    backgroundColor: 'rgba(254, 236, 220, 0.85)',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(244, 185, 66, 0.4)',
  },
  alertNoticeText: {
    color: C.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(44, 34, 26, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFDFB',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 38,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    shadowColor: '#8C4010',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10,
  },
  sheetHandle: {
    width: 42,
    height: 4.5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(140, 64, 16, 0.2)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  sheetTitle: {
    fontSize: 19,
    color: C.ink,
    fontWeight: '700',
  },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(140, 64, 16, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsList: {
    gap: 8,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: '#FBF5EE',
    borderWidth: 1,
    borderColor: 'rgba(222, 192, 180, 0.45)',
  },
  optionItemActive: {
    backgroundColor: '#FFF3E8',
    borderColor: C.saffron,
  },
  optionItemText: {
    fontSize: 14.5,
    color: C.ink,
    fontWeight: '600',
  },
  optionItemTextActive: {
    color: C.primary,
    fontWeight: '800',
  },
});
