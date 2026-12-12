import type { PublicReel, PublicReelsCatalog } from "../../../shared/reels";

export type ReelsCheckpoint = {
  version: 1;
  reelId: string;
  videoId: string;
  index: number;
  feed: string;
  completed: boolean;
};

export function parseReelsCheckpoint(raw: string | null): ReelsCheckpoint | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (
      !v || v.version !== 1 ||
      typeof v.reelId !== "string" || !/^[\w-]{1,100}$/.test(v.reelId) ||
      typeof v.videoId !== "string" || !/^[\w-]{11}$/.test(v.videoId) ||
      !Number.isInteger(v.index) || v.index < 0 || v.index >= 1000 ||
      typeof v.feed !== "string" || !/^[\w-]{1,100}$/.test(v.feed) ||
      typeof v.completed !== "boolean"
    ) return null;
    return {
      version: 1,
      reelId: v.reelId,
      videoId: v.videoId,
      index: v.index,
      feed: v.feed,
      completed: v.completed,
    };
  } catch {
    return null;
  }
}

export function checkpointFor(
  reel: PublicReel,
  index: number,
  feed: string,
  completed = false,
): ReelsCheckpoint {
  return { version: 1, reelId: reel.id, videoId: reel.videoId, index, feed, completed };
}

export function reelsForFeed(
  catalog: PublicReelsCatalog,
  saved: string[],
  requestedFeed: string,
) {
  if (requestedFeed === "all" ||
    (requestedFeed !== "saved" && !catalog.categories.some(category => category.id === requestedFeed))) {
    return { feed: "all", reels: catalog.reels };
  }
  const savedIds = requestedFeed === "saved" ? new Set(saved) : null;
  const reels = savedIds
    ? catalog.reels.filter(reel => savedIds.has(reel.id))
    : catalog.reels.filter(reel => reel.categoryId === requestedFeed);
  return reels.length ? { feed: requestedFeed, reels } : { feed: "all", reels: catalog.reels };
}

/** Null keeps an empty catalog from consuming or replacing the remembered visit. */
export function resolveReelsCheckpoint(
  catalog: PublicReelsCatalog,
  saved: string[],
  checkpoint: ReelsCheckpoint | null,
) {
  if (!catalog.reels.length) return null;
  const { feed, reels } = reelsForFeed(catalog, saved, checkpoint?.feed ?? "all");
  const found = reels.findIndex(r => r.id === checkpoint?.reelId);
  const index = found >= 0
    ? found
    : checkpoint && checkpoint.index < reels.length ? checkpoint.index : 0;
  const reel = reels[index];
  const completed = !!checkpoint?.completed &&
    checkpoint.reelId === reel.id && checkpoint.videoId === reel.videoId &&
    index === reels.length - 1;
  return { reels, checkpoint: checkpointFor(reel, index, feed, completed) };
}
