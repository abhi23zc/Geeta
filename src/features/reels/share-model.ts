export const AARAMBH_PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.zrf.aarambh';
export const REEL_SHARE_MESSAGE = `Discover spiritual wisdom on Aarambh. Download the app: ${AARAMBH_PLAY_STORE_URL}`;
export const SHARE_CACHE_MAX_AGE = 24 * 60 * 60 * 1000;
export type ShareCardRequest = Readonly<{
  token: number;
  thumbnail: string;
  tagline: string;
  unavailable: string;
}>;
export function expiredShareFile(name: string, now: number): boolean {
  const match = /^aarambh-(\d+)-[\w-]+\.png$/.exec(name);
  return !!match && now - Number(match[1]) >= SHARE_CACHE_MAX_AGE;
}
export function shareCancelled(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';
}
