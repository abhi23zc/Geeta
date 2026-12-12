import type { PublicReel } from "../../../shared/reels";
import { checkpointFor, type ReelsCheckpoint } from "./checkpoint.ts";

type ReelList = readonly PublicReel[];
type Random = () => number;

export type ShuffledFeed = {
  entry: number;
  feed: string;
  cycle: number;
  previous: ReelList;
  round: ReelList;
  upcoming: ReelList;
  index: number;
  completed: boolean;
};

function shuffle(reels: ReelList, random: Random) {
  const result = [...reels];
  for (let i = result.length - 1; i > 0; i--) {
    const swap = Math.floor(random() * (i + 1));
    [result[i], result[swap]] = [result[swap], result[i]];
  }
  return result;
}

function avoidFirst(reels: PublicReel[], last: PublicReel | undefined, random: Random) {
  if (reels.length > 1 && reels[0].id === last?.id) {
    const swap = 1 + Math.floor(random() * (reels.length - 1));
    [reels[0], reels[swap]] = [reels[swap], reels[0]];
  }
  return reels;
}

function nextRound(round: ReelList, random: Random) {
  return round.length > 1 ? avoidFirst(shuffle(round, random), round.at(-1), random) : [];
}

export function startShuffledFeed(
  entry: number,
  feed: string,
  reels: ReelList,
  checkpoint: ReelsCheckpoint | null = null,
  random: Random = Math.random,
): ShuffledFeed {
  const remembered = checkpoint && reels.find(reel => reel.id === checkpoint.reelId);
  // Resume the remembered reel and shuffle everything after it.
  const round = remembered
    ? [remembered, ...shuffle(reels.filter(reel => reel.id !== remembered.id), random)]
    : shuffle(reels, random);
  return {
    entry, feed, round, cycle: 0, previous: [], upcoming: nextRound(round, random), index: 0,
    completed: round.length === 1 && !!checkpoint?.completed &&
      checkpoint.reelId === round[0].id && checkpoint.videoId === round[0].videoId,
  };
}

export function reelAt(order: ShuffledFeed, index: number) {
  if (index < 0) return undefined;
  if (index < order.previous.length) return order.previous[index];
  const roundIndex = index - order.previous.length;
  // Expose one page of the upcoming round so a swipe can cross the boundary.
  return roundIndex === order.round.length ? order.upcoming[0] : order.round[roundIndex];
}

export function feedCheckpoint(order: ShuffledFeed, index = order.index) {
  const reel = reelAt(order, index);
  if (!reel) return null;
  const roundIndex = index < order.previous.length ? index : index - order.previous.length;
  return checkpointFor(reel, roundIndex === order.round.length ? 0 : roundIndex, order.feed,
    index === order.index && order.completed);
}

export function moveShuffledFeed(order: ShuffledFeed, index: number, random: Random = Math.random) {
  if (index === order.index || !reelAt(order, index)) return order;
  if (index < order.previous.length + order.round.length) {
    return { ...order, index, completed: false };
  }
  return {
    ...order,
    cycle: order.cycle + 1,
    previous: order.round,
    round: order.upcoming,
    upcoming: nextRound(order.upcoming, random),
    index: order.round.length,
    completed: false,
  };
}

export function refreshShuffledFeed(order: ShuffledFeed, reels: ReelList, random: Random = Math.random) {
  const byId = new Map(reels.map(reel => [reel.id, reel]));
  if (reels.length === order.round.length && order.round.every(reel => byId.get(reel.id) === reel)) {
    return order;
  }
  const retain = (list: ReelList) => list.flatMap(reel => {
    const updated = byId.get(reel.id);
    return updated ? [updated] : [];
  });
  const known = new Set(order.round.map(reel => reel.id));
  const added = shuffle(reels.filter(reel => !known.has(reel.id)), random);
  const round = [...retain(order.round), ...added];
  const previous = round.length > 1 ? retain(order.previous) : [];
  const upcoming = round.length > 1
    ? order.upcoming.length
      ? avoidFirst([...retain(order.upcoming), ...added], round.at(-1), random)
      : nextRound(round, random)
    : [];
  const inPrevious = order.index < order.previous.length;
  const oldRound = inPrevious ? order.previous : order.round;
  const oldIndex = inPrevious ? order.index : order.index - order.previous.length;
  const current = oldRound[oldIndex];
  const updatedRound = inPrevious && previous.length ? previous : round;
  const index = updatedRound.findIndex(reel => reel.id === current?.id);
  // If the current reel was removed, its successor closes the gap in the order.
  const retainedBefore = oldRound.slice(0, oldIndex).filter(reel => byId.has(reel.id)).length;
  const nextIndex = index >= 0 ? index : Math.max(0, Math.min(retainedBefore, updatedRound.length - 1));
  return {
    ...order, previous, round, upcoming,
    index: nextIndex + (updatedRound === round ? previous.length : 0),
    completed: order.completed && round.length === 1 && current?.videoId === round[0].videoId,
  };
}

export function reelPagerWindow(order: ShuffledFeed) {
  // Keep native views bounded while retaining a full round of backward history.
  const batch = Math.floor(order.index / 12) * 12;
  const start = Math.max(0, batch - 2);
  const end = Math.min(order.previous.length + order.round.length + Number(order.upcoming.length > 0), batch + 14);
  const reels = Array.from({ length: end - start }, (_, i) => reelAt(order, start + i)!);
  const key = `${order.entry}:${order.cycle}:${start}:${reels.map(reel => reel.id).join("|")}`;
  return { start, reels, key };
}
