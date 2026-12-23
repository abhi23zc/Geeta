// Keep the native scene's clock and easing identical to the approved sunrise preview.
export const SUNRISE_INITIAL_PROGRESS = 0.12;
export const SUNRISE_DURATION_MS = 12_500;

export function smoothSunrise(progress: number) {
  "worklet";
  const p = Math.max(0, Math.min(1, progress));
  return p * p * (3 - 2 * p);
}

export function sunriseDuringHold(origin: number, charge: number) {
  "worklet";
  return origin + (1 - origin) * smoothSunrise(charge);
}

export function remainingSunriseMs(progress: number) {
  return Math.max(0, (1 - progress) * SUNRISE_DURATION_MS);
}

export function sunriseSceneFrame(progress: number) {
  "worklet";
  const p = smoothSunrise(progress);
  return {
    mix: p,
    landscapeOpacity: 0.27 + (0.9 - 0.27) * p,
    landscapeBrightness: 0.45 + (0.94 - 0.45) * p,
    sunY: 0.595 + (0.368 - 0.595) * p,
    sunGlow: 0.2 + (0.94 - 0.2) * p,
  };
}
