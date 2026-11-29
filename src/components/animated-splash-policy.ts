export type SplashPolicyParams = {
  alarmActive: boolean;
  alarmLoading: boolean;
  startupAlarmActive: boolean;
  sessionShown: boolean;
};

// Media must wait until the startup cover has actually left the screen.
let startupOverlayVisible = true;
const overlayListeners = new Set<() => void>();
export const startupOverlaySnapshot = () => startupOverlayVisible;
export const subscribeStartupOverlay = (listener: () => void) => { overlayListeners.add(listener); return () => { overlayListeners.delete(listener); }; };
export function setStartupOverlayVisible(visible: boolean) {
  if (startupOverlayVisible === visible) return;
  startupOverlayVisible = visible;
  overlayListeners.forEach(listener => listener());
}

/**
 * Immediate yield policy: active alarms, loading alarms, or alarms triggered on startup
 * take absolute priority and must immediately bypass the splash animation.
 */
export function shouldSkipSplash(params: SplashPolicyParams): boolean {
  return (
    params.alarmActive ||
    params.alarmLoading ||
    params.startupAlarmActive ||
    params.sessionShown
  );
}
