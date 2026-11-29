/** Android releases are identified by Play versionCode, never versionName. */
export const PLAY_PACKAGE = 'com.zrf.aarambh';
export const PLAY_URL = `https://play.google.com/store/apps/details?id=${PLAY_PACKAGE}`;
export const PLAY_NATIVE_URL = `market://details?id=${PLAY_PACKAGE}`;
export type AppUpdate = { schemaVersion: 1; revision: number; enabled: boolean; targetBuild: number; displayVersion: string; title: string; message: string };
export const emptyAppUpdate = (): AppUpdate => ({ schemaVersion: 1, revision: 0, enabled: false, targetBuild: 1, displayVersion: '', title: '', message: '' });
export function androidBuild(value: unknown): number | null {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= 2100000000 ? value : null;
}
export function parseAppUpdate(input: unknown): AppUpdate {
  if (!input || typeof input !== 'object') throw Error('Invalid update settings');
  const v = input as Record<string, unknown>;
  if (v.schemaVersion !== 1 || !Number.isSafeInteger(v.revision) || (v.revision as number) < 0 || typeof v.enabled !== 'boolean' || typeof v.targetBuild !== 'number' || androidBuild(v.targetBuild) === null) throw Error('Invalid update version or build number');
  for (const [key, limit] of [['displayVersion', 60], ['title', 160], ['message', 4000]] as const) {
    if (typeof v[key] !== 'string' || v[key].length > limit || (v.enabled && !v[key].trim())) throw Error(`Invalid ${key} (maximum ${limit} characters; required when enabled)`);
  }
  return { schemaVersion: 1, revision: v.revision as number, enabled: v.enabled, targetBuild: v.targetBuild as number, displayVersion: v.displayVersion as string, title: v.title as string, message: v.message as string };
}
export function updateRequired(settings: AppUpdate | null, installed: number | null) {
  return !!settings?.enabled && installed !== null && installed < settings.targetBuild;
}
