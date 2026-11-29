import { parseAppUpdate, updateRequired, type AppUpdate } from '../../../shared/app-updates.ts';
export const UPDATE_CACHE_KEY = 'aarambh:app-update:v1';
const skipKey = (build: number) => `aarambh:app-update:skipped:${build}`;
type Storage = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<unknown> };
export type UpdateState = { settings: AppUpdate | null; ready: boolean; required: boolean; canSkip: boolean; error: 'connection' | 'storage' | null; busy: boolean };
/** Create once per process: session skips survive root remounts, never process restarts. */
export function createUpdateController(storage: Storage, installed: number | null, fetchSettings: () => Promise<unknown>) {
  let state: UpdateState = { settings: null, ready: false, required: false, canSkip: false, error: null, busy: false };
  const sessionSkips = new Set<number>(), listeners = new Set<() => void>();
  let flight: Promise<void> | null = null, hydration: Promise<void> | null = null;
  const publish = (patch: Partial<UpdateState>) => { state = { ...state, ...patch }; listeners.forEach(fn => fn()); };
  async function apply(settings: AppUpdate | null) {
    const required = updateRequired(settings, installed) && !sessionSkips.has(settings!.targetBuild);
    let canSkip = false, error: UpdateState['error'] = null;
    if (required) {
      try { canSkip = (await storage.getItem(skipKey(settings!.targetBuild))) === null; }
      catch { error = 'storage'; }
    }
    publish({ settings, required, canSkip, ready: true, error });
  }
  const hydrate = () => hydration ??= (async () => {
    try {
      const raw = await storage.getItem(UPDATE_CACHE_KEY);
      await apply(raw ? parseAppUpdate(JSON.parse(raw)) : null);
    } catch { publish({ ready: true, error: 'storage' }); }
  })();
  return {
    snapshot: () => state,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    hydrate,
    refresh() {
      if (flight) return flight;
      flight = (async () => {
        await hydrate();
        publish({ busy: true });
        try {
          const settings = parseAppUpdate(await fetchSettings());
          // Apply an authoritative disable even if this device's storage is failing.
          await apply(settings);
          try { await storage.setItem(UPDATE_CACHE_KEY, JSON.stringify(settings)); }
          catch { publish({ error: 'storage' }); }
        } catch {
          // Never erase the cached requirement on network/server/validation failure.
          if (state.settings) await apply(state.settings);
          publish({ error: state.error === 'storage' ? 'storage' : 'connection' });
        } finally { publish({ busy: false }); }
      })().finally(() => { flight = null; });
      return flight;
    },
    skip() {
      if (flight || !state.required || !state.canSkip || state.busy || !state.settings) return Promise.resolve();
      const build = state.settings.targetBuild;
      publish({ busy: true });
      flight = (async () => {
        try {
          await storage.setItem(UPDATE_CACHE_KEY, JSON.stringify(state.settings));
          await storage.setItem(skipKey(build), '1');
          sessionSkips.add(build);
          await apply(state.settings);
        } catch { publish({ error: 'storage' }); }
        finally { publish({ busy: false }); }
      })().finally(() => { flight = null; });
      return flight;
    },
  };
}
/** A native store failure falls back only to the fixed HTTPS Play listing. */
export async function openUpdateStore(open: (url: string) => Promise<unknown>, native: string, https: string) {
  try { await open(native); } catch { await open(https); }
}
