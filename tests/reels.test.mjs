import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyReels,
  youtubeVideoId,
  parseReelsCatalog,
  parseYouTubeMetadata,
  parsePublicReels,
  publicReels,
  REELS_METADATA_TTL,
} from "../shared/reels.ts";
import {
  reelPlayerHtml,
  parseReelPlayerEvent,
} from "../src/features/reels/player-html.ts";
import { createReelSession } from "../src/features/reels/session.ts";
import {
  startupOverlaySnapshot,
  subscribeStartupOverlay,
  setStartupOverlayVisible,
} from "../src/components/animated-splash-policy.ts";
const videoId = "M7lc1UVf-VE";
const now = Date.now(),
  metadata = {
    videoId,
    title: "Wisdom",
    channel: "Teacher",
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    durationSeconds: 60,
    embeddable: true,
    fetchedAt: new Date(now).toISOString(),
  };
const catalog = {
  ...emptyReels(),
  reels: [
    { id: "reel-one", videoId, categoryId: "gita", visible: true, summary: "" },
  ],
};
test("YouTube URL normalization rejects lookalike domains, arbitrary resources, credentials and injection", () => {
  for (const link of [
    `https://youtube.com/shorts/${videoId}?si=abc`,
    `https://www.youtube.com/watch?v=${videoId}&t=10`,
    `https://youtu.be/${videoId}`,
    `https://m.youtube.com/shorts/${videoId}/`,
  ])
    assert.equal(youtubeVideoId(link), videoId);
  for (const link of [
    "https://youtube.com.evil.test/shorts/" + videoId,
    "https://evil.test/watch?v=" + videoId,
    "http://youtube.com/watch?v=" + videoId,
    "https://user:pass@youtube.com/watch?v=" + videoId,
    "https://youtu.be/" + videoId + "/extra",
    "javascript:alert(1)",
    "https://youtube.com/playlist?list=abc",
    "https://youtu.be/bad",
  ])
    assert.throws(() => youtubeVideoId(link));
});
test("curation validation strips unrelated fields and rejects duplicate videos, IDs and broken categories", () => {
  assert.deepEqual(
    parseReelsCatalog({ ...catalog, secret: "discard" }),
    catalog,
  );
  assert.throws(() =>
    parseReelsCatalog({
      ...catalog,
      reels: [...catalog.reels, { ...catalog.reels[0], id: "two" }],
    }),
  );
  assert.throws(() =>
    parseReelsCatalog({
      ...catalog,
      reels: [{ ...catalog.reels[0], categoryId: "missing" }],
    }),
  );
  assert.throws(() =>
    parseReelsCatalog({
      ...catalog,
      categories: [...catalog.categories, catalog.categories[0]],
    }),
  );
  assert.throws(() =>
    parseReelsCatalog({
      ...catalog,
      reels: [{ ...catalog.reels[0], visible: "true" }],
    }),
  );
});
test("public delivery preserves order and authoritatively filters hidden, unavailable and expired data", () => {
  assert.equal(
    publicReels(catalog, { [videoId]: metadata }, now).reels.length,
    1,
  );
  for (const m of [
    { ...metadata, embeddable: false },
    {
      ...metadata,
      fetchedAt: new Date(now - REELS_METADATA_TTL).toISOString(),
    },
  ])
    assert.equal(publicReels(catalog, { [videoId]: m }, now).reels.length, 0);
  assert.equal(
    publicReels({ ...catalog, enabled: false }, { [videoId]: metadata }, now)
      .reels.length,
    0,
  );
  assert.equal(
    publicReels(
      { ...catalog, reels: [{ ...catalog.reels[0], visible: false }] },
      { [videoId]: metadata },
      now,
    ).reels.length,
    0,
  );
  const second = { ...catalog.reels[0], id: "two", videoId: "abcdefghijk" };
  assert.deepEqual(
    publicReels(
      { ...catalog, reels: [second, catalog.reels[0]] },
      {
        [videoId]: metadata,
        abcdefghijk: { ...metadata, videoId: "abcdefghijk" },
      },
      now,
    ).reels.map((r) => r.id),
    ["two", "reel-one"],
  );
});
test("untrusted API metadata and client cache are validated and expired without retaining video bytes", () => {
  assert.throws(() =>
    parseYouTubeMetadata({ ...metadata, thumbnail: "https://evil.test/pixel" }),
  );
  assert.throws(() =>
    parseYouTubeMetadata({ ...metadata, durationSeconds: Infinity }),
  );
  const raw = publicReels(catalog, { [videoId]: metadata }, now);
  assert.equal(parsePublicReels(raw, now + REELS_METADATA_TTL).reels.length, 0);
  assert.throws(() =>
    parsePublicReels({
      ...raw,
      reels: [
        { ...raw.reels[0], youtube: { ...metadata, videoId: "abcdefghijk" } },
      ],
    }),
  );
});
test("player generation accepts only bounded, recognized messages belonging to that player", () => {
  assert.equal(
    parseReelPlayerEvent(
      JSON.stringify({ token: "new", type: "ended" }),
      "old",
    ),
    null,
  );
  assert.equal(
    parseReelPlayerEvent(
      JSON.stringify({ token: "new", type: "navigate" }),
      "new",
    ),
    null,
  );
  assert.equal(parseReelPlayerEvent("x".repeat(1001), "new"), null);
  assert.equal(parseReelPlayerEvent("{bad", "new"), null);
  assert.equal(
    parseReelPlayerEvent(
      JSON.stringify({ token: "new", type: "blocked" }),
      "new",
    ).type,
    "blocked",
  );
});
test("natural finish advances once; paused, stale and unmounted sessions cannot advance", () => {
  const s = createReelSession("one"),
    event = (type) => ({ token: "one", type });
  s.activate();
  assert.equal(s.accept(event("ended")), false);
  assert.equal(s.accept(event("playing")), true);
  assert.equal(s.accept(event("ended")), true);
  assert.equal(s.accept(event("ended")), false);
  s.activate();
  s.invalidate();
  assert.equal(s.accept(event("ended")), false);
  assert.equal(s.accept(event("playing")), false);
  s.activate();
  assert.equal(s.accept({ token: "old", type: "playing" }), false);
  assert.equal(s.accept(event("ended")), false);
  s.accept(event("playing"));
  s.accept(event("error"));
  assert.equal(s.accept(event("ended")), false);
});
test("player HTML preserves controls and uses validated IDs, identity, and autoplay fallback events", () => {
  const html = reelPlayerHtml(videoId, "session_1", "https://com.zrf.aarambh");
  assert.match(html, /controls:1/);
  assert.match(html, /onAutoplayBlocked/);
  assert.match(html, /strict-origin-when-cross-origin/);
  assert.match(html, /https:\/\/com.zrf.aarambh/);
  assert.throws(() =>
    reelPlayerHtml("<script>", "session_1", "https://com.zrf.aarambh"),
  );
  assert.throws(() =>
    reelPlayerHtml(videoId, '"bad', "https://com.zrf.aarambh"),
  );
});
test("startup cover visibility is observable and duplicate states do not restart playback", () => {
  let changes = 0;
  const unsubscribe = subscribeStartupOverlay(() => changes++);
  setStartupOverlayVisible(true);
  assert.equal(startupOverlaySnapshot(), true);
  setStartupOverlayVisible(false);
  setStartupOverlayVisible(false);
  assert.equal(changes, 1);
  assert.equal(startupOverlaySnapshot(), false);
  unsubscribe();
  setStartupOverlayVisible(true);
});

test('reel analytics accepts only known milestones from the active player', () => {
  const milestone = { token: 'player_1', type: 'milestone', percentage: 50 };
  assert.deepEqual(parseReelPlayerEvent(JSON.stringify(milestone), 'player_1'), milestone);
  assert.equal(parseReelPlayerEvent(JSON.stringify(milestone), 'player_2'), null);
  assert.equal(parseReelPlayerEvent(JSON.stringify({ ...milestone, percentage: 51 }), 'player_1'), null);
});
