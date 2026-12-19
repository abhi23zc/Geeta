export const SCREEN_TOUR_KEY = 'geeta:screen-tours-v1';

export const SCREEN_TOUR_IDS = [
  'home',
  'progress',
  'today',
  'alarm-setup',
  'breathe',
  'gita',
  'library',
  'playlist',
  'player',
  'reels',
  'quiz-hub',
  'quiz-setup',
  'quiz-play',
  'quiz-journey',
  'quiz-family',
  'quiz-saved',
  'quiz-history',
  'quiz-settings',
  'jaap-hub',
  'jaap-practice',
  'jaap-mala',
  'jaap-mantras',
  'jaap-history',
  'jaap-preferences',
  'widgets',
  'horoscope',
  'settings',
] as const;

export type ScreenTourId = (typeof SCREEN_TOUR_IDS)[number];

export const SCREEN_TOUR_VERSIONS: Record<ScreenTourId, number> = {
  home: 2,
  progress: 1,
  today: 1,
  'alarm-setup': 1,
  breathe: 1,
  gita: 1,
  library: 1,
  playlist: 1,
  player: 1,
  reels: 1,
  'quiz-hub': 1,
  'quiz-setup': 1,
  'quiz-play': 1,
  'quiz-journey': 1,
  'quiz-family': 1,
  'quiz-saved': 1,
  'quiz-history': 1,
  'quiz-settings': 1,
  'jaap-hub': 2,
  'jaap-practice': 2,
  'jaap-mala': 1,
  'jaap-mantras': 1,
  'jaap-history': 1,
  'jaap-preferences': 1,
  widgets: 1,
  horoscope: 1,
  settings: 1,
};

export type ScreenTourRecord = {
  version: 1;
  completed: Partial<Record<ScreenTourId, number>>;
};

export type TourRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<unknown>;
};

export function emptyScreenTourRecord(): ScreenTourRecord {
  return { version: 1, completed: {} };
}

export function isScreenTourId(value: string): value is ScreenTourId {
  return (SCREEN_TOUR_IDS as readonly string[]).includes(value);
}

export function parseScreenTourRecord(raw: string | null): ScreenTourRecord {
  if (!raw) return emptyScreenTourRecord();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || typeof parsed.completed !== 'object' || parsed.completed === null) {
      return emptyScreenTourRecord();
    }
    const completed: Partial<Record<ScreenTourId, number>> = {};
    for (const [key, val] of Object.entries(parsed.completed)) {
      if (isScreenTourId(key) && typeof val === 'number' && Number.isFinite(val) && val >= 1) {
        completed[key] = Math.floor(val);
      }
    }
    return { version: 1, completed };
  } catch {
    return emptyScreenTourRecord();
  }
}

export function isScreenTourCompleted(record: ScreenTourRecord | null, screenId: ScreenTourId): boolean {
  if (!record) return false;
  return (record.completed[screenId] ?? 0) >= SCREEN_TOUR_VERSIONS[screenId];
}

export function markScreenTourCompleted(record: ScreenTourRecord, screenId: ScreenTourId): ScreenTourRecord {
  return {
    version: 1,
    completed: {
      ...record.completed,
      [screenId]: SCREEN_TOUR_VERSIONS[screenId],
    },
  };
}

export async function bootstrapScreenTours(storage: Storage): Promise<ScreenTourRecord> {
  try {
    const raw = await storage.getItem(SCREEN_TOUR_KEY);
    return parseScreenTourRecord(raw);
  } catch {
    return emptyScreenTourRecord();
  }
}

/** Serializes writes so concurrent screen transitions cannot overwrite each other. */
export function createScreenTourWriter(
  storage: Storage,
  initial: ScreenTourRecord,
  publish: (record: ScreenTourRecord) => void,
) {
  let current = initial;
  let tail = Promise.resolve();
  return (change: (current: ScreenTourRecord) => ScreenTourRecord) => {
    const next = tail.then(async () => {
      const record = change(current);
      await storage.setItem(SCREEN_TOUR_KEY, JSON.stringify(record));
      current = record;
      publish(record);
      return record;
    });
    tail = next.then(() => undefined, () => undefined);
    return next;
  };
}
