export const VIDEO_ONBOARDING_KEY = 'geeta:video-onboarding-v1';

export const VIDEO_ONBOARDING_IDS = ['home', 'quiz', 'jaap'] as const;

export type VideoOnboardingId = (typeof VIDEO_ONBOARDING_IDS)[number];

export const VIDEO_ONBOARDING_VERSIONS: Record<VideoOnboardingId, number> = {
  home: 1,
  quiz: 1,
  jaap: 1,
};

export type VideoOnboardingRecord = {
  version: 1;
  seen: Partial<Record<VideoOnboardingId, number>>;
};

type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<unknown>;
};

export function emptyVideoOnboardingRecord(): VideoOnboardingRecord {
  return { version: 1, seen: {} };
}

export function isVideoOnboardingId(value: string): value is VideoOnboardingId {
  return (VIDEO_ONBOARDING_IDS as readonly string[]).includes(value);
}

export function parseVideoOnboardingRecord(raw: string | null): VideoOnboardingRecord {
  if (!raw) return emptyVideoOnboardingRecord();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || typeof parsed.seen !== 'object' || parsed.seen === null) {
      return emptyVideoOnboardingRecord();
    }
    const seen: Partial<Record<VideoOnboardingId, number>> = {};
    for (const [key, val] of Object.entries(parsed.seen)) {
      if (isVideoOnboardingId(key) && typeof val === 'number' && Number.isFinite(val) && val >= 1) {
        seen[key] = Math.floor(val);
      }
    }
    return { version: 1, seen };
  } catch {
    return emptyVideoOnboardingRecord();
  }
}

export function isVideoOnboardingSeen(record: VideoOnboardingRecord | null, id: VideoOnboardingId): boolean {
  if (!record) return false;
  return (record.seen[id] ?? 0) >= VIDEO_ONBOARDING_VERSIONS[id];
}

export function markVideoOnboardingSeen(
  record: VideoOnboardingRecord,
  id: VideoOnboardingId,
): VideoOnboardingRecord {
  return {
    version: 1,
    seen: {
      ...record.seen,
      [id]: VIDEO_ONBOARDING_VERSIONS[id],
    },
  };
}

export async function bootstrapVideoOnboarding(storage: Storage): Promise<VideoOnboardingRecord> {
  try {
    const raw = await storage.getItem(VIDEO_ONBOARDING_KEY);
    return parseVideoOnboardingRecord(raw);
  } catch {
    return emptyVideoOnboardingRecord();
  }
}

export function createVideoOnboardingWriter(
  storage: Storage,
  initial: VideoOnboardingRecord,
  publish: (record: VideoOnboardingRecord) => void,
) {
  let current = initial;
  let tail = Promise.resolve();
  return (change: (record: VideoOnboardingRecord) => VideoOnboardingRecord) => {
    const next = tail.then(async () => {
      const updated = change(current);
      await storage.setItem(VIDEO_ONBOARDING_KEY, JSON.stringify(updated));
      current = updated;
      publish(updated);
      return updated;
    });
    tail = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };
}
