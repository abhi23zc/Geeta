export const REELS_METADATA_TTL = 30 * 24 * 60 * 60 * 1000;
export const REELS_LIMIT = 1000;
export type ReelCategoryTitles = {
  en?: string;
  hi?: string;
  hinglish?: string;
};
export type ReelCategory = {
  id: string;
  title: string;
  titles?: ReelCategoryTitles;
};
export function reelCategoryTitle(
  category: Pick<ReelCategory, "title" | "titles">,
  language: "en" | "hi" | "hinglish",
): string {
  return category.titles?.[language]?.trim() || category.title;
}
export type Reel = {
  id: string;
  videoId: string;
  categoryId: string;
  visible: boolean;
  summary: string;
};
export type YouTubeMetadata = {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  durationSeconds: number;
  embeddable: boolean;
  fetchedAt: string;
};
export type ReelsCatalog = {
  schemaVersion: 1;
  enabled: boolean;
  categories: ReelCategory[];
  reels: Reel[];
  releaseId: string | null;
  publishedAt: string | null;
};
export type PublicReel = Reel & { youtube: YouTubeMetadata };
export type PublicReelsCatalog = Omit<ReelsCatalog, "reels"> & {
  reels: PublicReel[];
};
export const emptyReels = (): ReelsCatalog => ({
  schemaVersion: 1,
  enabled: true,
  releaseId: null,
  publishedAt: null,
  reels: [],
  categories: [
    {
      id: "gita",
      title: "Gita Teachings",
      titles: {
        en: "Gita Teachings",
        hi: "गीता उपदेश",
        hinglish: "Gita Updesh",
      },
    },
    {
      id: "krishna",
      title: "Krishna’s Wisdom",
      titles: {
        en: "Krishna’s Wisdom",
        hi: "कृष्ण ज्ञान",
        hinglish: "Krishna Gyaan",
      },
    },
    {
      id: "sanatan",
      title: "Sanatan Dharma",
      titles: {
        en: "Sanatan Dharma",
        hi: "सनातन धर्म",
        hinglish: "Sanatan Dharma",
      },
    },
    {
      id: "stories",
      title: "Spiritual Stories",
      titles: {
        en: "Spiritual Stories",
        hi: "आध्यात्मिक कथाएँ",
        hinglish: "Adhyatmik Kathayein",
      },
    },
    {
      id: "motivation",
      title: "Motivation",
      titles: {
        en: "Motivation",
        hi: "प्रेरणा",
        hinglish: "Prerna",
      },
    },
  ],
});
export function youtubeVideoId(input: string): string {
  const url = new URL(input.trim());
  if (url.protocol !== "https:" || url.username || url.password || url.port)
    throw Error("Use an HTTPS YouTube video link");
  const host = url.hostname.toLowerCase();
  let id: string | null = null;
  if (host === "youtu.be") id = url.pathname.slice(1);
  else if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else id = /^\/shorts\/([\w-]{11})\/?$/.exec(url.pathname)?.[1] ?? null;
  }
  if (!id || !/^[\w-]{11}$/.test(id))
    throw Error("Use a YouTube Shorts, watch, or youtu.be video link");
  return id;
}
export const reelUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid Reels document");
  return value as Record<string, unknown>;
};
function text(value: unknown, max: number, blank = false): string {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (!blank && !value.trim())
  )
    throw Error("Invalid Reels text");
  return value.trim();
}
function id(value: unknown): string {
  const s = text(value, 100);
  if (!/^[\w-]+$/.test(s)) throw Error("Invalid Reels identifier");
  return s;
}
function parseCategoryTitles(input: unknown): ReelCategoryTitles | undefined {
  if (input === undefined || input === null) return undefined;
  const t = record(input);
  const out: ReelCategoryTitles = {};
  for (const lang of ["en", "hi", "hinglish"] as const) {
    if (t[lang] !== undefined && t[lang] !== null) {
      const value = text(t[lang], 100, true);
      if (value) out[lang] = value;
    }
  }
  return Object.keys(out).length ? out : undefined;
}
export function parseReelsCatalog(input: unknown): ReelsCatalog {
  const v = record(input);
  if (
    v.schemaVersion !== 1 ||
    typeof v.enabled !== "boolean" ||
    !Array.isArray(v.categories) ||
    !Array.isArray(v.reels) ||
    v.categories.length > 50 ||
    v.reels.length > REELS_LIMIT
  )
    throw Error("Invalid Reels catalog");
  const categories = v.categories.map((item) => {
    const c = record(item);
    const titles = parseCategoryTitles(c.titles);
    return titles
      ? { id: id(c.id), title: text(c.title, 100), titles }
      : { id: id(c.id), title: text(c.title, 100) };
  });
  const keys = new Set(categories.map((c) => c.id));
  if (keys.has("all") || keys.has("saved"))
    throw Error("Reserved Reels category identifier");
  if (keys.size !== categories.length) throw Error("Duplicate category");
  const reels = v.reels.map((item) => {
    const r = record(item);
    const videoId = text(r.videoId, 11);
    if (
      !/^[\w-]{11}$/.test(videoId) ||
      typeof r.visible !== "boolean" ||
      !keys.has(String(r.categoryId))
    )
      throw Error("Invalid video or category");
    return {
      id: id(r.id),
      videoId,
      categoryId: String(r.categoryId),
      visible: r.visible,
      summary: text(r.summary, 1000, true),
    };
  });
  if (
    new Set(reels.map((r) => r.id)).size !== reels.length ||
    new Set(reels.map((r) => r.videoId)).size !== reels.length
  )
    throw Error("Duplicate reel or YouTube video");
  return {
    schemaVersion: 1,
    enabled: v.enabled,
    categories,
    reels,
    releaseId: v.releaseId == null ? null : id(v.releaseId),
    publishedAt: v.publishedAt == null ? null : text(v.publishedAt, 40),
  };
}
export function parseYouTubeMetadata(input: unknown): YouTubeMetadata {
  const m = record(input),
    videoId = text(m.videoId, 11);
  if (
    !/^[\w-]{11}$/.test(videoId) ||
    typeof m.durationSeconds !== "number" ||
    !Number.isFinite(m.durationSeconds) ||
    m.durationSeconds < 0 ||
    typeof m.embeddable !== "boolean" ||
    typeof m.fetchedAt !== "string" ||
    !Number.isFinite(Date.parse(m.fetchedAt))
  )
    throw Error("Invalid YouTube metadata");
  const thumbnail = text(m.thumbnail, 1000),
    u = new URL(thumbnail);
  if (
    u.protocol !== "https:" ||
    !["i.ytimg.com", "img.youtube.com"].includes(u.hostname)
  )
    throw Error("Invalid YouTube thumbnail");
  return {
    videoId,
    title: text(m.title, 300),
    channel: text(m.channel, 300),
    thumbnail,
    durationSeconds: m.durationSeconds,
    embeddable: m.embeddable,
    fetchedAt: m.fetchedAt,
  };
}
export function metadataFresh(m: YouTubeMetadata, now = Date.now()): boolean {
  const age = now - Date.parse(m.fetchedAt);
  return age >= -60000 && age < REELS_METADATA_TTL;
}
export function publicReels(
  catalog: ReelsCatalog,
  metadata: Record<string, YouTubeMetadata>,
  now = Date.now(),
): PublicReelsCatalog {
  const reels = catalog.enabled
    ? catalog.reels.flatMap((r) => {
        const m = metadata[r.videoId];
        return r.visible &&
          m &&
          m.videoId === r.videoId &&
          m.embeddable &&
          metadataFresh(m, now)
          ? [{ ...r, youtube: m }]
          : [];
      })
    : [];
  return { ...catalog, reels };
}
export function parsePublicReels(
  input: unknown,
  now = Date.now(),
): PublicReelsCatalog {
  const raw = record(input),
    catalog = parseReelsCatalog(input),
    metadata: Record<string, YouTubeMetadata> = {};
  for (const item of raw.reels as unknown[]) {
    const r = record(item),
      m = parseYouTubeMetadata(r.youtube);
    if (m.videoId !== r.videoId) throw Error("Mismatched YouTube metadata");
    metadata[m.videoId] = m;
  }
  return publicReels(catalog, metadata, now);
}
