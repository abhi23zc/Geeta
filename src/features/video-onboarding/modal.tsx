import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { track } from '@/analytics/events';
import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';
import { useMusicPlayer } from '@/state/music-player-store';
import { videoGuideMeta, videoGuideUiCopy } from './copy';
import type { VideoOnboardingId } from './model';
import { useVideoOnboarding } from './provider';

const VIDEO_SOURCES: Record<VideoOnboardingId, number> = {
  home: require('../../../assets/videos/onboarding-home.mp4'),
  quiz: require('../../../assets/videos/onboarding-quiz.mp4'),
  jaap: require('../../../assets/videos/onboarding-jaap.mp4'),
};

const PLAYBACK_SPEEDS = [1, 1.25, 1.5] as const;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function VideoOnboardingModal() {
  const { activeVideo, closeVideo } = useVideoOnboarding();

  if (!activeVideo) return null;

  return (
    <Modal
      visible
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      onRequestClose={() => closeVideo(activeVideo.id)}
    >
      <VideoOnboardingPlayer
        key={`${activeVideo.id}-${activeVideo.sessionKey}`}
        id={activeVideo.id}
        onClose={() => closeVideo(activeVideo.id)}
      />
    </Modal>
  );
}

function VideoOnboardingPlayer({
  id,
  onClose,
}: {
  id: VideoOnboardingId;
  onClose: () => void;
}) {
  const { language } = useLanguage();
  const musicPlayer = useMusicPlayer(false);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const meta = videoGuideMeta[id];

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [status, setStatus] = useState<'idle' | 'loading' | 'readyToPlay' | 'error'>('loading');
  const [ended, setEnded] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [scrubWidth, setScrubWidth] = useState(0);
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);
  const scrubRef = useRef<View | null>(null);
  const scrubX = useRef(0);
  const endedRef = useRef(false);
  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);
  const pausedMusicRef = useRef(false);
  const musicPlayerRef = useRef(musicPlayer);
  const playbackRate = PLAYBACK_SPEEDS[speedIndex];

  useEffect(() => {
    musicPlayerRef.current = musicPlayer;
  }, [musicPlayer]);

  // Pause background Sacred Library music while the guide video plays
  useEffect(() => {
    const mp = musicPlayerRef.current;
    if (mp.isPlaying || mp.isLoading) {
      pausedMusicRef.current = true;
      mp.pause();
    }
    return () => {
      if (pausedMusicRef.current) {
        pausedMusicRef.current = false;
        musicPlayerRef.current.resume();
      }
    };
  }, []);

  const handleDismiss = useCallback(() => {
    if (!endedRef.current) {
      const watchSeconds = Math.max(0, Math.round(currentTimeRef.current));
      const dur = durationRef.current;
      const percent = dur > 0 ? Math.min(100, Math.round((currentTimeRef.current / dur) * 100)) : 0;
      track('video_guide_skipped', { guide_id: id, watch_seconds: watchSeconds, percent });
    }
    onClose();
  }, [id, onClose]);

  const player = useVideoPlayer(VIDEO_SOURCES[id], (instance) => {
    instance.loop = false;
    instance.muted = false;
    instance.timeUpdateEventInterval = 0.2;
    instance.play();
  });

  useEventListener(player, 'playingChange', ({ isPlaying: next }) => {
    setIsPlaying(next);
    if (next) setEnded(false);
  });

  useEventListener(player, 'statusChange', ({ status: next }) => {
    setStatus(next);
    if (next === 'readyToPlay' && player.duration > 0) {
      durationRef.current = player.duration;
      setDuration(player.duration);
    }
  });

  useEventListener(player, 'timeUpdate', ({ currentTime: time }) => {
    currentTimeRef.current = time;
    setCurrentTime(time);
    if (player.duration > 0 && duration !== player.duration) {
      durationRef.current = player.duration;
      setDuration(player.duration);
    }
  });

  useEventListener(player, 'playToEnd', () => {
    if (!endedRef.current) {
      endedRef.current = true;
      track('video_guide_completed', {
        guide_id: id,
        duration_seconds: Math.max(0, Math.round(player.duration || durationRef.current)),
      });
    }
    setEnded(true);
    setIsPlaying(false);
    if (player.duration > 0) {
      currentTimeRef.current = player.duration;
      setCurrentTime(player.duration);
    }
  });

  // Pause automatically if app goes to background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        try {
          player.pause();
        } catch {
          // Ignore disposed player
        }
      }
    });
    return () => sub.remove();
  }, [player]);

  // Handle Android hardware back button cleanly
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleDismiss();
      return true;
    });
    return () => sub.remove();
  }, [handleDismiss]);

  const togglePlay = useCallback(() => {
    if (status === 'error') return;
    if (ended) {
      endedRef.current = false;
      currentTimeRef.current = 0;
      setEnded(false);
      setCurrentTime(0);
      player.replay();
      return;
    }
    if (isPlaying) {
      player.pause();
    } else {
      player.play();
    }
  }, [ended, isPlaying, player, status]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      const mutablePlayer = player as { muted: boolean };
      mutablePlayer.muted = next;
      return next;
    });
  }, [player]);

  const cycleSpeed = useCallback(() => {
    setSpeedIndex((prev) => {
      const nextIndex = (prev + 1) % PLAYBACK_SPEEDS.length;
      const mutablePlayer = player as { playbackRate: number };
      mutablePlayer.playbackRate = PLAYBACK_SPEEDS[nextIndex];
      return nextIndex;
    });
  }, [player]);

  const handleReplay = useCallback(() => {
    endedRef.current = false;
    currentTimeRef.current = 0;
    setEnded(false);
    setCurrentTime(0);
    player.replay();
  }, [player]);

  const handleRetry = useCallback(() => {
    setStatus('loading');
    setEnded(false);
    try {
      player.replace(VIDEO_SOURCES[id]);
      player.play();
    } catch {
      setStatus('error');
    }
  }, [id, player]);

  const ratioFromPageX = useCallback(
    (pageX: number) => {
      if (scrubWidth <= 0) return 0;
      return Math.max(0, Math.min(1, (pageX - scrubX.current) / scrubWidth));
    },
    [scrubWidth],
  );

  const commitSeek = useCallback(
    (ratio: number) => {
      if (duration <= 0) return;
      const target = ratio * duration;
      player.seekBy(target - player.currentTime);
      setCurrentTime(target);
      if (ended && ratio < 0.99) {
        setEnded(false);
      }
    },
    [duration, ended, player],
  );

  const displayRatio =
    scrubRatio !== null
      ? scrubRatio
      : duration > 0
        ? Math.max(0, Math.min(1, currentTime / duration))
        : 0;
  const displayTime = scrubRatio !== null && duration > 0 ? scrubRatio * duration : currentTime;

  // Responsive 9:16 portrait stage bounded cleanly inside safe areas
  const topPad = Math.max(insets.top + 8, 16);
  const bottomPad = Math.max(insets.bottom + 12, 18);
  const headerReserve = 64;
  const controlsReserve = 96;
  const maxStageWidth = Math.min(width - 24, 460);
  const maxStageHeight = Math.max(220, height - topPad - bottomPad - headerReserve - controlsReserve);

  const stageSize = useMemo(() => {
    const aspect = 9 / 16;
    let w = maxStageWidth;
    let h = w / aspect;
    if (h > maxStageHeight) {
      h = maxStageHeight;
      w = h * aspect;
    }
    return { width: Math.round(w), height: Math.round(h) };
  }, [maxStageHeight, maxStageWidth]);

  return (
    <View style={[s.root, { paddingTop: topPad, paddingBottom: bottomPad }]}>
      <StatusBar barStyle="light-content" backgroundColor="#120B07" />

      {/* Top Header Bar */}
      <View style={s.topBar}>
        <View style={s.topMeta}>
          <View style={s.badgePill}>
            <TextR style={s.badgeText}>{meta.badge[language]}</TextR>
          </View>
          <TextR numberOfLines={1} style={s.headerTitle}>
            {meta.title[language]}
          </TextR>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={videoGuideUiCopy.close[language]}
          hitSlop={10}
          onPress={handleDismiss}
          style={({ pressed }) => [s.skipPill, pressed && s.pressed]}
        >
          <TextR style={s.skipPillText}>{videoGuideUiCopy.skip[language]}</TextR>
          <X size={16} color="#FFF5EB" strokeWidth={2.5} />
        </Pressable>
      </View>

      {/* Center Responsive Video Stage */}
      <View style={s.stageArea}>
        <View style={[s.videoFrame, { width: stageSize.width, height: stageSize.height }]}>
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            nativeControls={false}
            allowsPictureInPicture={false}
          />

          {/* Tap anywhere on video to play/pause */}
          {status !== 'error' && !ended && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isPlaying
                  ? videoGuideUiCopy.pause[language]
                  : videoGuideUiCopy.play[language]
              }
              onPress={togglePlay}
              style={StyleSheet.absoluteFill}
            >
              {!isPlaying && status === 'readyToPlay' && (
                <View style={s.centerOverlay}>
                  <View style={s.centerPlayCircle}>
                    <Play size={30} color="#FFFFFF" fill="#FFFFFF" style={{ marginLeft: 3 }} />
                  </View>
                </View>
              )}
            </Pressable>
          )}

          {/* Loading State */}
          {status === 'loading' && (
            <View pointerEvents="none" style={s.centerOverlay}>
              <ActivityIndicator size="large" color={C.saffron} />
              <TextR style={s.statusText}>{videoGuideUiCopy.loading[language]}</TextR>
            </View>
          )}

          {/* Error Fallback */}
          {status === 'error' && (
            <View style={[s.centerOverlay, s.overlaySolid]}>
              <TextR style={s.errorTitle}>{videoGuideUiCopy.errorTitle[language]}</TextR>
              <TextR style={s.errorBody}>{videoGuideUiCopy.errorBody[language]}</TextR>
              <View style={s.overlayActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleRetry}
                  style={({ pressed }) => [s.primaryBtn, pressed && s.pressed]}
                >
                  <RotateCcw size={16} color="#FFFFFF" strokeWidth={2.4} />
                  <TextR style={s.primaryBtnText}>{videoGuideUiCopy.retry[language]}</TextR>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleDismiss}
                  style={({ pressed }) => [s.secondaryBtn, pressed && s.pressed]}
                >
                  <TextR style={s.secondaryBtnText}>{videoGuideUiCopy.skip[language]}</TextR>
                </Pressable>
              </View>
            </View>
          )}

          {/* Completed Overlay */}
          {ended && status !== 'error' && (
            <View style={[s.centerOverlay, s.overlayDim]}>
              <CheckCircle2 size={46} color="#F4B942" strokeWidth={2} />
              <TextR style={s.completedTitle}>{videoGuideUiCopy.completedBadge[language]}</TextR>
              <View style={s.overlayActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={onClose}
                  style={({ pressed }) => [s.primaryBtn, pressed && s.pressed]}
                >
                  <TextR style={s.primaryBtnText}>{videoGuideUiCopy.gotIt[language]}</TextR>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleReplay}
                  style={({ pressed }) => [s.secondaryBtn, pressed && s.pressed]}
                >
                  <RotateCcw size={15} color="#FFF5EB" strokeWidth={2.3} />
                  <TextR style={s.secondaryBtnText}>{videoGuideUiCopy.replay[language]}</TextR>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Bottom Controls Bar */}
      <View style={s.controlsArea}>
        {/* Interactive Scrubber */}
        <View
          ref={scrubRef}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={videoGuideUiCopy.seekLabel[language]}
          accessibilityValue={{
            min: 0,
            max: Math.max(1, Math.round(duration)),
            now: Math.round(displayTime),
            text: `${formatTime(displayTime)} / ${formatTime(duration)}`,
          }}
          onLayout={(e) => {
            setScrubWidth(e.nativeEvent.layout.width);
            scrubRef.current?.measureInWindow((x) => {
              scrubX.current = x;
            });
          }}
          onStartShouldSetResponder={() => duration > 0}
          onMoveShouldSetResponder={() => duration > 0}
          onResponderGrant={(e) => {
            scrubRef.current?.measureInWindow((x) => {
              scrubX.current = x;
            });
            setScrubRatio(ratioFromPageX(e.nativeEvent.pageX));
          }}
          onResponderMove={(e) => {
            setScrubRatio(ratioFromPageX(e.nativeEvent.pageX));
          }}
          onResponderRelease={(e) => {
            const next = ratioFromPageX(e.nativeEvent.pageX);
            commitSeek(next);
            setScrubRatio(null);
          }}
          onResponderTerminate={() => setScrubRatio(null)}
          style={s.scrubTouch}
        >
          <View style={s.scrubTrack}>
            <View style={[s.scrubFill, { width: `${displayRatio * 100}%` }]} />
          </View>
          <View
            style={[
              s.scrubThumb,
              {
                left: `${displayRatio * 100}%`,
                transform: [{ translateX: -7 }, { scale: scrubRatio !== null ? 1.2 : 1 }],
              },
            ]}
          />
        </View>

        <View style={s.controlsRow}>
          <View style={s.controlsLeft}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isPlaying
                  ? videoGuideUiCopy.pause[language]
                  : videoGuideUiCopy.play[language]
              }
              onPress={togglePlay}
              style={({ pressed }) => [s.iconBtn, pressed && s.pressed]}
            >
              {isPlaying && !ended ? (
                <Pause size={18} color="#FFF5EB" fill="#FFF5EB" />
              ) : (
                <Play size={18} color="#FFF5EB" fill="#FFF5EB" style={{ marginLeft: 2 }} />
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isMuted
                  ? videoGuideUiCopy.unmute[language]
                  : videoGuideUiCopy.mute[language]
              }
              onPress={toggleMute}
              style={({ pressed }) => [s.iconBtn, pressed && s.pressed]}
            >
              {isMuted ? (
                <VolumeX size={18} color="#F4B942" strokeWidth={2.2} />
              ) : (
                <Volume2 size={18} color="#FFF5EB" strokeWidth={2.2} />
              )}
            </Pressable>

            <TextR style={s.timeText}>
              {formatTime(displayTime)} / {formatTime(duration)}
            </TextR>
          </View>

          {ended ? (
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [s.doneBtn, pressed && s.pressed]}
            >
              <TextR style={s.doneBtnText}>{videoGuideUiCopy.gotIt[language]}</TextR>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${videoGuideUiCopy.speedLabel[language]}: ${playbackRate}x`}
              onPress={cycleSpeed}
              style={({ pressed }) => [s.speedBtn, pressed && s.pressed]}
            >
              <TextR style={s.speedBtnText}>{playbackRate}×</TextR>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#120B07',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    minHeight: 48,
  },
  topMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  badgePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(229, 107, 39, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(244, 185, 66, 0.35)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    color: '#F4B942',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  headerTitle: {
    color: '#FFF5EB',
    fontSize: 16,
    fontWeight: '700',
  },
  skipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexShrink: 0,
  },
  skipPillText: {
    color: '#FFF5EB',
    fontSize: 13,
    fontWeight: '700',
  },
  stageArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  videoFrame: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#0A0604',
    borderWidth: 1.5,
    borderColor: 'rgba(244, 185, 66, 0.26)',
    shadowColor: '#E56B27',
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  centerOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 20,
  },
  overlayDim: {
    backgroundColor: 'rgba(14, 9, 6, 0.78)',
  },
  overlaySolid: {
    backgroundColor: 'rgba(18, 11, 7, 0.94)',
  },
  centerPlayCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(229, 107, 39, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 245, 235, 0.65)',
  },
  statusText: {
    color: '#EBD9C8',
    fontSize: 13,
    fontWeight: '600',
  },
  completedTitle: {
    color: '#FFF5EB',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorTitle: {
    color: '#FFF5EB',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorBody: {
    color: '#D8C5B4',
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  overlayActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.saffron,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
  },
  secondaryBtnText: {
    color: '#FFF5EB',
    fontSize: 14,
    fontWeight: '700',
  },
  controlsArea: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    gap: 6,
    paddingTop: 4,
  },
  subtitleText: {
    color: '#C9B5A4',
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  scrubTouch: {
    height: 30,
    justifyContent: 'center',
    position: 'relative',
  },
  scrubTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
  },
  scrubFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: C.saffron,
  },
  scrubThumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#F4B942',
    borderWidth: 2,
    borderColor: '#FFF5EB',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  controlsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  timeText: {
    color: '#EBD9C8',
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginLeft: 2,
  },
  doneBtn: {
    backgroundColor: C.saffron,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    flexShrink: 0,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  speedBtn: {
    minWidth: 54,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    flexShrink: 0,
  },
  speedBtnText: {
    color: '#FFF5EB',
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
