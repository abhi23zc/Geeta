import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  emptyReels,
  parsePublicReels,
  type PublicReelsCatalog,
} from "../../../shared/reels";

import { parseReelsCheckpoint, type ReelsCheckpoint } from "./checkpoint";

const CHECKPOINT = "@aarambh_reels_checkpoint_v1";
const PERSISTENCE_ERROR = "Could not remember your place in Reels on this device.";
const KEY = "@aarambh_reels_v1",
  SAVED = "@aarambh_reels_saved_v1";
const endpoint = process.env.EXPO_PUBLIC_REELS_API_URL ?? "";
export type ReelsSnapshot = {
  checkpoint: ReelsCheckpoint | null;
  checkpointError: string | null;
  catalog: PublicReelsCatalog;
  saved: string[];
  ready: boolean;
  loading: boolean;
  error: string | null;
};
let state: ReelsSnapshot = {
  checkpoint: null,
  checkpointError: null,
  catalog: { ...emptyReels(), reels: [] },
  saved: [],
  ready: false,
  loading: false,
  error: null,
};
const listeners = new Set<() => void>();
export const subscribeReels = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const reelsSnapshot = () => state;
function emit(patch: Partial<ReelsSnapshot>) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}
let hydration: Promise<void> | undefined,
  refresh: Promise<void> | undefined,
  writer = Promise.resolve();
let checkpointWriter = Promise.resolve();
export function saveReelsCheckpoint(checkpoint: ReelsCheckpoint) {
  // Publish synchronously for screen re-entry while the serialized disk write is pending.
  const value = { ...checkpoint };
  emit({ checkpoint: value });
  checkpointWriter = checkpointWriter.catch(() => undefined).then(async () => {
    try {
      await AsyncStorage.setItem(CHECKPOINT, JSON.stringify(value));
      emit({ checkpointError: null });
    } catch {
      emit({ checkpointError: PERSISTENCE_ERROR });
    }
  });
  return checkpointWriter;
}
export function hydrateReels() {
  return (hydration ??= (async () => {
    const checkpointRead = (async () => {
      try {
        emit({ checkpoint: parseReelsCheckpoint(await AsyncStorage.getItem(CHECKPOINT)) });
      } catch {
        emit({ checkpointError: PERSISTENCE_ERROR });
      }
    })();
    try {
      const [raw, saved] = await Promise.all([
        AsyncStorage.getItem(KEY),
        AsyncStorage.getItem(SAVED),
      ]);
      let ids: string[] = [];
      if (saved) {
        const v: unknown = JSON.parse(saved);
        if (Array.isArray(v))
          ids = v
            .filter(
              (id): id is string =>
                typeof id === "string" && /^[\w-]{1,100}$/.test(id),
            )
            .slice(0, 1000);
      }
      emit({ saved: ids });
      if (raw) {
        const catalog = parsePublicReels(JSON.parse(raw));
        emit({ catalog });
        await AsyncStorage.setItem(KEY, JSON.stringify(catalog));
      }
    } catch {
      emit({ error: "Could not restore Reels. Refresh to try again." });
    } finally {
      await checkpointRead;
      emit({ ready: true });
    }
  })());
}
export function refreshReels() {
  return (refresh ??= (async () => {
    await hydrateReels();
    emit({ loading: true, error: null });
    try {
      if (!endpoint) throw Error("Reels is not configured yet.");
      const response = await fetch(`${endpoint.replace(/\/$/, "")}/catalog`, {
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok)
        throw Error("Could not load Reels. Check your connection and retry.");
      const raw = await response.text();
      if (raw.length > 2000000) throw Error("Reels catalog is too large.");
      const catalog = parsePublicReels(JSON.parse(raw));
      emit({ catalog });
      await AsyncStorage.setItem(KEY, JSON.stringify(catalog));
    } catch (e) {
      emit({
        catalog: parsePublicReels(state.catalog),
        error: e instanceof Error ? e.message : "Could not load Reels.",
      });
    } finally {
      emit({ loading: false });
      refresh = undefined;
    }
  })());
}
export async function toggleSavedReel(id: string) {
  if (!state.ready) return;
  const saved = state.saved.includes(id)
    ? state.saved.filter((v) => v !== id)
    : [...state.saved, id];
  emit({ saved });
  writer = writer
    .catch(() => undefined)
    .then(() => AsyncStorage.setItem(SAVED, JSON.stringify(saved)));
  try {
    await writer;
    return { saved: saved.includes(id) };
  } catch {
    emit({ error: "Could not save bookmarks on this device." });
  }
}
