import test from 'node:test';
import assert from 'node:assert/strict';
import { checkpointFor } from '../src/features/reels/checkpoint.ts';
import {
  feedCheckpoint, moveShuffledFeed, reelAt, reelPagerWindow, refreshShuffledFeed, startShuffledFeed,
} from '../src/features/reels/shuffled-feed.ts';

const catalog = Array.from({ length: 1_000 }, (_, i) => ({ id: `reel-${i}`, videoId: String(i).padStart(11, '0') }));
const ids = reels => reels.map(reel => reel.id);
const low = () => 0;
const high = () => 0.99;

test('a fresh feed shuffles a copy, and re-entry separately shuffles after the remembered reel', () => {
  const reels = catalog.slice(0, 6);
  const first = startShuffledFeed(1, 'stories', reels, null, low);
  assert.notDeepEqual(first.round, reels);
  assert.deepEqual(ids(first.round).sort(), ids(reels));
  const remembered = checkpointFor(reels[2], 3, 'stories', true);
  const restored = startShuffledFeed(2, 'stories', reels, remembered, high);
  assert.equal(reelAt(restored, 0), reels[2]);
  assert.equal(restored.completed, false);
  assert.equal(restored.round.length, new Set(ids(restored.round)).size);
  assert.equal(restored.feed, 'stories');
});

test('round boundaries avoid an immediate repeat and retain the previous round for backtracking', () => {
  const reels = catalog.slice(0, 2);
  let order = startShuffledFeed(1, 'saved', reels, null, low);
  for (let cycle = 0; cycle < 8; cycle++) {
    const boundary = order.previous.length + order.round.length;
    const last = reelAt(order, boundary - 1);
    const preview = reelAt(order, boundary);
    assert.notEqual(preview.id, last.id);
    assert.deepEqual(feedCheckpoint(order, boundary), checkpointFor(preview, 0, 'saved'));
    const next = moveShuffledFeed(order, boundary, low);
    assert.equal(reelAt(next, next.index), preview);
    const back = moveShuffledFeed(next, next.index - 1, low);
    assert.equal(reelAt(back, back.index), last);
    assert.equal(moveShuffledFeed(back, back.index + 1, low).round, next.round);
    assert.deepEqual(ids(next.round).sort(), ids(reels));
    order = next;
  }
});

test('catalog refresh preserves order, replaces metadata and removes unavailable reels from both rounds', () => {
  const reels = catalog.slice(0, 5);
  const order = moveShuffledFeed(startShuffledFeed(1, 'all', reels, null, high), 2);
  assert.equal(refreshShuffledFeed(order, [...reels].reverse()), order);
  const updatedCurrent = { ...reels[2], videoId: 'abcdefghijk' };
  const updated = refreshShuffledFeed(order, [catalog[5], reels[4], updatedCurrent, reels[3], reels[0]], low);
  assert.equal(reelAt(updated, updated.index), updatedCurrent);
  assert.deepEqual(ids(updated.round), ids([reels[0], updatedCurrent, reels[3], reels[4], catalog[5]]));
  assert.deepEqual(ids(updated.upcoming).sort(), ids(updated.round).sort());
  assert.notEqual(updated.upcoming[0].id, updated.round.at(-1).id);
  const removed = refreshShuffledFeed(updated, updated.round.filter(reel => reel !== updatedCurrent), low);
  assert.equal(reelAt(removed, removed.index), reels[3]);
});

test('a single reel has no next page and adding a second reel restores full rounds', () => {
  const [first, second] = catalog;
  const checkpoint = checkpointFor(first, 0, 'saved', true);
  const single = startShuffledFeed(1, 'saved', [first], checkpoint);
  assert.equal(single.completed, true);
  assert.equal(reelAt(single, 1), undefined);
  assert.equal(moveShuffledFeed(single, 1), single);
  const updated = refreshShuffledFeed(single, [first, second], low);
  assert.equal(updated.completed, false);
  assert.deepEqual(ids(updated.upcoming).sort(), ids([first, second]));
  assert.equal(reelAt(updated, 2), first);
});

test('a 1000-reel feed keeps at most sixteen pager views and includes adjacent reels', () => {
  let order = startShuffledFeed(1, 'all', catalog, null, high);
  for (let step = 0; step < 2_001; step++) {
    const window = reelPagerWindow(order);
    assert.ok(window.reels.length <= 16);
    assert.equal(window.reels[order.index - window.start], reelAt(order, order.index));
    if (order.index > 0) assert.equal(window.reels[order.index - window.start - 1], reelAt(order, order.index - 1));
    assert.equal(window.reels[order.index - window.start + 1], reelAt(order, order.index + 1));
    assert.ok(feedCheckpoint(order).index < 1_000);
    order = moveShuffledFeed(order, order.index + 1, high);
  }
  assert.equal(order.cycle, 2);
});
