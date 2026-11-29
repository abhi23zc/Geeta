import test from "node:test";
import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { emptyReels, REELS_METADATA_TTL } from "../lib/shared/reels.js";
import { reelsHandler } from "../lib/firebase/functions/reels.js";

test("Reels API authorization, metadata-only publication, conflict protection and public filtering", async (t) => {
  assert.match(
    process.env.FIRESTORE_EMULATOR_HOST ?? "",
    /^(127\.0\.0\.1|localhost):/,
    "Local Firestore emulator required; production access forbidden",
  );
  const app = initializeApp({ projectId: "demo-geeta" }),
    db = getFirestore(app),
    auth = getAuth(app),
    originalVerify = auth.verifyIdToken,
    originalFetch = global.fetch;
  process.env.YOUTUBE_DATA_API_KEY = "reels-test-only";
  // Exercise the real HTTP handler and Firestore transactions; identity verification and Google are deterministic fixtures.
  auth.verifyIdToken = async (token) => {
    if (token === "admin") return { uid: "reels-test", admin: true };
    if (token === "regular") return { uid: "regular" };
    throw Error("Bad token");
  };
  global.fetch = async (url) => {
    assert.equal(new URL(url).hostname, "www.googleapis.com");
    return new Response(
      JSON.stringify({
        items: [
          {
            id: "M7lc1UVf-VE",
            snippet: {
              title: "Wisdom",
              channelTitle: "Teacher",
              thumbnails: {
                high: {
                  url: "https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg",
                },
              },
            },
            status: { embeddable: true, privacyStatus: "public" },
            contentDetails: { duration: "PT1M2S" },
          },
        ],
      }),
      { status: 200 },
    );
  };
  async function call(
    path,
    body = {},
    token = "admin",
    method = "POST",
    headers = {},
  ) {
    const result = { status: 200, headers: {}, body: null },
      res = {
        status(code) {
          result.status = code;
          return this;
        },
        set(key, value) {
          result.headers[key] = value;
          return this;
        },
        json(value) {
          result.body = value;
          return this;
        },
        end() {
          return this;
        },
      };
    await reelsHandler(
      {
        method,
        path: `/api/reels/${path}`,
        body,
        headers: { authorization: `Bearer ${token}`, ...headers },
      },
      res,
    );
    return result;
  }
  try {
    await t.test(
      "every admin endpoint rejects unauthenticated and non-admin users",
      async () => {
        for (const operation of ["lookup", "load", "draft", "publish"])
          for (const token of ["invalid", "regular"])
            assert.equal(
              (await call(`admin/${operation}`, {}, token)).status,
              403,
            );
      },
    );
    await t.test(
      "lookup handles malformed links and missing videos without storing video files",
      async () => {
        const result = await call("admin/lookup", {
          links: [
            "bad",
            "https://youtu.be/M7lc1UVf-VE",
            "https://youtu.be/abcdefghijk",
          ],
        });
        assert.equal(result.status, 200);
        assert.equal(result.body.invalid.length, 1);
        assert.equal(result.body.errors.length, 1);
        assert.equal(result.body.metadata[0].durationSeconds, 62);
        assert.equal(
          (await call("admin/lookup", { links: Array(101).fill("bad") }))
            .status,
          400,
        );
      },
    );
    const catalog = {
      ...emptyReels(),
      reels: [
        {
          id: "reel-one",
          videoId: "M7lc1UVf-VE",
          categoryId: "gita",
          visible: true,
          summary: "A moment of wisdom",
        },
      ],
    };
    let releaseId;
    await t.test(
      "saving drafts is isolated and publish strips spoofed metadata",
      async () => {
        const current = (await call("admin/load")).body.releaseId;
        assert.equal((await call("admin/draft", { catalog })).status, 200);
        assert.equal(
          (await call("catalog", {}, "", "GET")).body.reels.length,
          0,
        );
        const published = await call("admin/publish", {
          catalog: {
            ...catalog,
            reels: [{ ...catalog.reels[0], youtube: { title: "Spoofed" } }],
          },
          expectedReleaseId: current,
        });
        assert.equal(published.status, 200);
        releaseId = published.body.releaseId;
        const stored = (
          await db.doc(`reelsReleases/${releaseId}`).get()
        ).data();
        assert.equal(stored.reels[0].youtube, undefined);
        assert.equal(
          (await call("admin/publish", { catalog, expectedReleaseId: current }))
            .status,
          409,
        );
      },
    );
    await t.test(
      "public delivery supplies ETags, current metadata and no admin information",
      async () => {
        const result = await call("catalog", {}, "", "GET");
        assert.equal(result.body.reels[0].youtube.title, "Wisdom");
        assert.equal(result.body.actor, undefined);
        assert.equal(
          (
            await call("catalog", {}, "", "GET", {
              "if-none-match": result.headers.ETag,
            })
          ).status,
          304,
        );
        assert.equal(result.headers["Cache-Control"], "public,max-age=60");
      },
    );
    await t.test(
      "expired metadata is removed from public delivery and cannot be republished",
      async () => {
        await db
          .doc("reelsYouTube/M7lc1UVf-VE")
          .update({
            fetchedAt: new Date(
              Date.now() - REELS_METADATA_TTL - 1,
            ).toISOString(),
          });
        assert.equal(
          (await call("catalog", {}, "", "GET")).body.reels.length,
          0,
        );
        assert.equal(
          (
            await call("admin/publish", {
              catalog,
              expectedReleaseId: releaseId,
            })
          ).status,
          400,
        );
        assert.equal(
          (await db.doc("reelsDelivery/current").get()).data().releaseId,
          releaseId,
        );
      },
    );
    await t.test(
      "global disable and hidden entries can publish without valid metadata",
      async () => {
        const disabled = await call("admin/publish", {
          catalog: { ...catalog, enabled: false },
          expectedReleaseId: releaseId,
        });
        assert.equal(disabled.status, 200);
        const result = await call("catalog", {}, "", "GET");
        assert.equal(result.body.enabled, false);
        assert.deepEqual(result.body.reels, []);
      },
    );
  } finally {
    auth.verifyIdToken = originalVerify;
    global.fetch = originalFetch;
    for (const name of [
      "reelsDelivery",
      "reelsDrafts",
      "reelsReleases",
      "reelsYouTube",
    ])
      await db.recursiveDelete(db.collection(name));
    await deleteApp(app);
  }
});
