import { MALA_SIZE } from './model.ts';

type Player = {
  playing: boolean;
  currentTime: number;
  duration: number;
  currentStatus: { isLoaded: boolean; didJustFinish?: boolean };
  play(): void;
  pause(): void;
  seekTo(seconds: number, toleranceMillisBefore?: number, toleranceMillisAfter?: number): Promise<void>;
  addListener(
    event: 'playbackStatusUpdate',
    listener: (status: { didJustFinish: boolean; error?: string | null }) => void,
  ): { remove(): void };
};

function pausePlayer(player: Player | null) {
  try {
    player?.pause();
  } catch {
    // A screen can lose focus during teardown after Expo releases the player.
  }
}

function oneShot(player: Player) {
  let active: { cleanup: () => void; started: boolean } | undefined;
  const clear = () => {
    active?.cleanup();
    active = undefined;
  };
  const stop = () => {
    clear();
    pausePlayer(player);
  };
  const busy = () => {
    // Expo Web may leave the ended state available only through currentStatus.
    if (active?.started && player.currentStatus.didJustFinish) stop();
    return !!active || player.playing;
  };

  return {
    stop,
    play(allowed: () => boolean) {
      if (!allowed() || busy() || !player.currentStatus.isLoaded) return false;

      let timeout: ReturnType<typeof setTimeout> | undefined;
      const playback = {
        started: false,
        cleanup() {
          if (timeout !== undefined) clearTimeout(timeout);
          subscription.remove();
        },
      };
      const done = () => {
        if (active !== playback) return;
        clear();
      };
      const subscription = player.addListener('playbackStatusUpdate', status => {
        if (status.error || (playback.started && status.didJustFinish)) done();
      });
      active = playback;
      // A broken source may never emit a completion event.
      timeout = setTimeout(() => {
        if (active === playback) stop();
      }, Math.max(1500, player.duration * 1000 + 1000));
      const start = () => {
        if (active !== playback || !allowed()) {
          done();
          return;
        }
        player.play();
        playback.started = true;
      };

      try {
        if (player.currentTime > 0.01) {
          void player.seekTo(0).then(start).catch(done);
        } else {
          start();
        }
      } catch {
        done();
        return false;
      }
      return true;
    },
  };
}

type Configuration<Source> = {
  sessionId: string | null;
  enabled: boolean;
  voiceSource: Source | null;
  bellEnabled: boolean;
};

export function createJaapAudio<Source>(
  music: Player | null,
  voicePlayer: Player & { replace(source: Source): void },
  bellPlayer: Player,
  canPlay: () => boolean,
) {
  const bell = oneShot(bellPlayer);
  let config: Configuration<Source> = {
    sessionId: null, enabled: false, voiceSource: null, bellEnabled: false,
  };
  let generation = 0;
  let voiceRequest = 0;
  let musicStarted = false;
  let rewind: Promise<void> | undefined;

  const allowed = () => config.enabled && !!config.sessionId && canPlay();
  const startMusic = () => {
    if (!music || rewind || musicStarted || !allowed()) return;
    try {
      music.play();
      musicStarted = true;
    } catch {
      // A failed music track must never interrupt practice.
    }
  };
  const suspend = () => {
    config = { ...config, enabled: false };
    generation += 1;
    pausePlayer(music);
    musicStarted = false;
    voiceRequest += 1;
    pausePlayer(voicePlayer);
    bell.stop();
  };

  return {
    suspend,
    update(next: Configuration<Source>) {
      const sessionChanged = config.sessionId !== next.sessionId;
      const shouldRewind = !!config.sessionId && sessionChanged;
      const voiceChanged = config.voiceSource !== next.voiceSource;
      if (sessionChanged || voiceChanged || (config.enabled && !next.enabled)) suspend();
      if (voiceChanged && next.voiceSource !== null) voicePlayer.replace(next.voiceSource);
      config = next;
      if (shouldRewind && music && !rewind) {
        rewind = music.seekTo(0).catch(() => undefined).then(() => {
          rewind = undefined;
          startMusic();
        });
      }
      startMusic();
    },
    captureCount() {
      const captured = generation;
      return (total: number) => {
        const eligible = () => captured === generation && allowed();
        if (!eligible()) return;
        if (config.voiceSource !== null && voicePlayer.currentStatus.isLoaded) {
          const request = ++voiceRequest;
          bell.stop();
          pausePlayer(voicePlayer);
          // Rapid counts can finish rewinding out of order. Only the latest one can play.
          void voicePlayer.seekTo(0, 0, 0).then(() => {
            if (request === voiceRequest && eligible()) voicePlayer.play();
          }).catch(() => { /* Audio feedback must never interrupt practice. */ });
          return;
        }
        if (config.bellEnabled && total > 0 && total % MALA_SIZE === 0) bell.play(eligible);
      };
    },
  };
}
