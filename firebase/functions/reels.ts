import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { createHash, randomUUID } from "node:crypto";
import {
  emptyReels,
  metadataFresh,
  parseReelsCatalog,
  parseYouTubeMetadata,
  publicReels,
  youtubeVideoId,
  type YouTubeMetadata,
} from "../../shared/reels";

const youtubeKey = defineSecret("YOUTUBE_DATA_API_KEY");
const db = () => getFirestore();
class PublicationConflict extends Error {}

/** Only IDs reach the fixed Google endpoint; arbitrary URLs are never fetched. */
async function lookup(
  ids: string[],
): Promise<{
  metadata: YouTubeMetadata[];
  errors: { videoId: string; error: string }[];
}> {
  const metadata: YouTubeMetadata[] = [],
    errors: { videoId: string; error: string }[] = [];
  for (let start = 0; start < ids.length; start += 50) {
    const batch = ids.slice(start, start + 50);
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,contentDetails,status");
    url.searchParams.set("id", batch.join(","));
    url.searchParams.set("key", youtubeKey.value());
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok)
      throw Error(
        `YouTube metadata lookup unavailable (${response.status}). Check API configuration or quota.`,
      );
    const body = (await response.json()) as {
      items?: {
        id: string;
        snippet: {
          title: string;
          channelTitle: string;
          thumbnails: Record<string, { url: string }>;
        };
        status: { embeddable?: boolean; privacyStatus?: string };
        contentDetails: { duration: string };
      }[];
    };
    for (const videoId of batch) {
      const item = body.items?.find((i) => i.id === videoId);
      if (
        !item ||
        !item.status.embeddable ||
        item.status.privacyStatus === "private"
      ) {
        await db().doc(`reelsYouTube/${videoId}`).delete();
        errors.push({
          videoId,
          error: "Video is unavailable or embedding is disabled",
        });
        continue;
      }
      const d =
        /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(
          item.contentDetails.duration,
        );
      const m = parseYouTubeMetadata({
        videoId,
        title: item.snippet.title,
        channel: item.snippet.channelTitle,
        thumbnail: (
          item.snippet.thumbnails.high ?? item.snippet.thumbnails.default
        ).url,
        durationSeconds: d
          ? Number(d[1] ?? 0) * 86400 +
            Number(d[2] ?? 0) * 3600 +
            Number(d[3] ?? 0) * 60 +
            Number(d[4] ?? 0)
          : 0,
        embeddable: true,
        fetchedAt: new Date().toISOString(),
      });
      await db().doc(`reelsYouTube/${videoId}`).set(m);
      metadata.push(m);
    }
  }
  return { metadata, errors };
}
async function metadataFor(ids: string[]) {
  const result: Record<string, YouTubeMetadata> = {};
  for (let start = 0; start < ids.length; start += 100) {
    const docs = await db().getAll(
      ...ids
        .slice(start, start + 100)
        .map((id) => db().doc(`reelsYouTube/${id}`)),
    );
    for (const doc of docs)
      if (doc.exists) {
        try {
          const m = parseYouTubeMetadata(doc.data());
          if (metadataFresh(m)) result[m.videoId] = m;
        } catch {
          /* Ignore invalid cached metadata. */
        }
      }
  }
  return result;
}
async function currentCatalog() {
  const current = (await db().doc("reelsDelivery/current").get()).data();
  return current?.releaseId
    ? parseReelsCatalog(
        (await db().doc(`reelsReleases/${current.releaseId}`).get()).data(),
      )
    : emptyReels();
}
export const reelsHandler = async (
  req: import("firebase-functions/v2/https").Request,
  res: import("express").Response,
) => {
  try {
    const path = req.path;
    if (req.method === "GET" && path.endsWith("/catalog")) {
      const c = await currentCatalog(),
        result = publicReels(
          c,
          await metadataFor(c.reels.map((r) => r.videoId)),
        );
      const etag = `"${createHash("sha256").update(JSON.stringify(result)).digest("hex")}"`;
      res.set("ETag", etag).set("Cache-Control", "public,max-age=60");
      if (req.headers["if-none-match"] === etag) {
        res.status(304).end();
        return;
      }
      res.json(result);
      return;
    }
    let actor: string;
    try {
      const token = await getAuth().verifyIdToken(
        (req.headers.authorization ?? "").replace(/^Bearer /, ""),
        true,
      );
      if (token.admin !== true) throw Error();
      actor = token.uid;
    } catch {
      res.status(403).json({ error: "Verified admin access required" });
      return;
    }
    if (req.method !== "POST") {
      res.set("Allow", "POST").status(405).end();
      return;
    }
    if (Buffer.byteLength(JSON.stringify(req.body ?? {})) > 800000) {
      res.status(413).json({ error: "Reels request too large" });
      return;
    }
    const input = req.body ?? {};
    if (path.endsWith("/admin/load")) {
      const release = await currentCatalog(),
        draft = (await db().doc(`reelsDrafts/${actor}`).get()).data()?.catalog;
      const catalog = draft ? parseReelsCatalog(draft) : release;
      res
        .set("Cache-Control", "no-store")
        .json({
          catalog,
          releaseId: release.releaseId,
          metadata: await metadataFor(catalog.reels.map((r) => r.videoId)),
        });
      return;
    }
    if (path.endsWith("/admin/lookup")) {
      if (
        !Array.isArray(input.links) ||
        input.links.length < 1 ||
        input.links.length > 100 ||
        input.links.some(
          (s: unknown) => typeof s !== "string" || s.length > 2000,
        )
      )
        throw Error("Enter 1–100 YouTube links");
      const ids: string[] = [],
        invalid: { link: string; error: string }[] = [];
      for (const link of input.links as string[]) {
        try {
          const id = youtubeVideoId(link);
          if (!ids.includes(id)) ids.push(id);
        } catch {
          invalid.push({ link, error: "Invalid YouTube video link" });
        }
      }
      res.json({ ...(await lookup(ids)), invalid });
      return;
    }
    if (path.endsWith("/admin/draft")) {
      const catalog = parseReelsCatalog(input.catalog);
      await db()
        .doc(`reelsDrafts/${actor}`)
        .set({ catalog, updatedAt: new Date().toISOString() });
      res.json({ saved: true });
      return;
    }
    if (path.endsWith("/admin/publish")) {
      const c = parseReelsCatalog(input.catalog),
        metadata = await metadataFor(
          c.reels.filter((r) => r.visible).map((r) => r.videoId),
        );
      if (c.enabled && c.reels.some((r) => r.visible && !metadata[r.videoId]))
        throw Error(
          "Refresh video details and resolve unavailable videos before publishing",
        );
      const releaseId = randomUUID(),
        publishedAt = new Date().toISOString(),
        catalog = { ...c, releaseId, publishedAt };
      await db().runTransaction(async (tx) => {
        const pointer = db().doc("reelsDelivery/current"),
          current = await tx.get(pointer);
        if (
          (current.data()?.releaseId ?? null) !==
          (input.expectedReleaseId ?? null)
        )
          throw new PublicationConflict(
            "Another admin published first. Reload and review your changes.",
          );
        tx.create(db().doc(`reelsReleases/${releaseId}`), {
          ...catalog,
          actor,
        });
        tx.set(pointer, { releaseId, publishedAt, actor });
        tx.set(db().doc(`reelsDrafts/${actor}`), {
          catalog,
          updatedAt: publishedAt,
        });
      });
      res.json({ catalog, releaseId });
      return;
    }
    res.status(404).json({ error: "Unknown Reels operation" });
  } catch (error) {
    res
      .status(error instanceof PublicationConflict ? 409 : 400)
      .json({
        error:
          error instanceof Error ? error.message : "Reels operation failed",
      });
  }
};
export const reelsApi = onRequest(
  {
    region: "asia-south1",
    cors: true,
    maxInstances: 3,
    timeoutSeconds: 120,
    secrets: [youtubeKey],
  },
  reelsHandler,
);

export const reelsMetadataRefresh = onSchedule(
  {
    region: "asia-south1",
    schedule: "every 24 hours",
    secrets: [youtubeKey],
    timeoutSeconds: 540,
    maxInstances: 1,
  },
  async () => {
    // Metadata is deliberately separate from immutable curation releases and drafts.
    const docs = await db().collection("reelsYouTube").get();
    for (const doc of docs.docs) {
      try {
        if (!metadataFresh(parseYouTubeMetadata(doc.data())))
          await doc.ref.delete();
      } catch {
        await doc.ref.delete();
      }
    }
    const c = await currentCatalog(),
      ids = [...new Set(c.reels.map((r) => r.videoId))];
    for (let start = 0; start < ids.length; start += 50) {
      try {
        await lookup(ids.slice(start, start + 50));
      } catch {
        console.error("reels_metadata_refresh_failed", { batch: start / 50 });
      }
    }
  },
);
