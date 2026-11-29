import { MUSIC_MAX_BYTES, type MusicAsset } from "../../shared/music";
import {
  parseMusicReleaseV2,
  type MusicReleaseV2,
  type MusicTheme,
} from "../../shared/music-presentation";
import { newSection, removeCatalogItem } from "./music-editor-model";

const collections = [
  ["Gentle_Wake_Morning_Calm", "Gentle Wake / Morning Calm", "flute"],
  ["Jap_Mantras", "Jap Mantras", "mantra"],
  ["Daily_Bhakti", "Daily Bhakti", "gita"],
] as const satisfies ReadonlyArray<readonly [string, string, MusicTheme]>;
const deityNames: Record<string, string> = {
  Shri_Ram: "Shri Ram",
  Radha_Rani: "Radha Rani",
  Mata_Rani: "Mata Rani",
  Other_Gods: "Other Deities",
};
type Track = MusicReleaseV2["tracks"][number];

export type FolderRecording = {
  file: File;
  title: string;
  artist: string;
  tags: string[];
  group: (typeof collections)[number][0];
  subgroup: string;
  sha: string;
};

function requiredText(value: unknown, limit: number) {
  if (typeof value !== "string" || !value.trim() || value.length > limit)
    throw Error("The manifest contains missing or invalid recording metadata.");
  return value.trim();
}

export async function readMusicFolder(files: File[]) {
  const manifests = files.filter(
    (file) => file.name === "aarambh_rm_app_manifest.json",
  );
  if (manifests.length !== 1)
    throw Error(
      "Choose the folder that contains aarambh_rm_app_manifest.json.",
    );
  const manifest = manifests[0];
  const root = manifest.webkitRelativePath.slice(0, -manifest.name.length);
  const byPath = new Map(files.map((file) => [file.webkitRelativePath, file]));
  const data = JSON.parse(await manifest.text());
  if (
    !Array.isArray(data.tracks) ||
    data.tracks.length === 0 ||
    data.tracks.length > 500 ||
    data.tracks.length !== data.total_tracks
  )
    throw Error("The manifest must list all recordings in the folder.");
  const seenPaths = new Set<string>();
  const seenHashes = new Set<string>();
  const recordings: FolderRecording[] = [];
  for (const row of data.tracks) {
    const path = requiredText(row.relative_path, 1000);
    const collection = collections.find(
      ([group]) => group === row.main_category,
    );
    const file = byPath.get(root + path);
    if (
      !collection ||
      !file ||
      path.split("/")[0] !== collection[0] ||
      !/\.mp3$/i.test(file.name) ||
      !file.size ||
      file.size > MUSIC_MAX_BYTES ||
      seenPaths.has(path)
    )
      throw Error("Missing, duplicated or unsupported recording: " + path);
    seenPaths.add(path);
    const title = requiredText(row.title, 500);
    const artist = requiredText(row.artist, 500);
    const subgroup = requiredText(row.sub_category, 100);
    if (!Array.isArray(row.mood_tags) || row.mood_tags.length > 30)
      throw Error("Invalid tags for " + title);
    const tags = row.mood_tags.map((tag: unknown) => requiredText(tag, 80));
    const digest = await crypto.subtle.digest(
      "SHA-256",
      await file.arrayBuffer(),
    );
    const sha = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    if (seenHashes.has(sha))
      throw Error("Duplicate audio in the manifest: " + title);
    seenHashes.add(sha);
    recordings.push({
      file,
      title,
      artist,
      tags,
      group: collection[0],
      subgroup,
      sha,
    });
  }
  const groupOrder = collections.map(([group]) => group);
  return recordings.sort(
    (a, b) => groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group),
  );
}

export function musicFolderDraft(
  current: MusicReleaseV2,
  published: MusicReleaseV2 | null,
  recordings: FolderRecording[],
  assets: ReadonlyMap<string, MusicAsset>,
  excludePlaceholder: boolean,
) {
  let page = structuredClone(current);
  if (excludePlaceholder) {
    const publishedIds = new Set(published?.tracks.map((track) => track.id));
    const placeholders = page.tracks.filter(
      (track) =>
        !publishedIds.has(track.id) &&
        track.availability === "comingSoon" &&
        track.metadata.en.title === "New recording" &&
        !track.metadata.en.subtitle &&
        !track.credits &&
        !track.imageId &&
        !track.metadata.hi &&
        !track.tags.length,
    );
    for (const track of placeholders)
      page = removeCatalogItem(page, "track", track.id);
  }
  const categoryIds = new Map<string, string>();
  for (const [group, name, theme] of collections) {
    if (!recordings.some((recording) => recording.group === group)) continue;
    const existing = page.categories.find(
      (category) => category.name.en === name && !category.archived,
    );
    const id = existing?.id ?? "aarambh-category-" + group.toLowerCase();
    if (existing) existing.visible = true;
    else
      page.categories.push({
        id,
        name: { en: name },
        description: { en: "" },
        theme,
        icon: theme,
        visible: true,
        archived: false,
      });
    categoryIds.set(group, id);
  }
  const navigation = page.presentation.sections.find(
    (section) => section.type === "categories" && section.visible,
  );
  if (navigation?.type === "categories" && navigation.ids.length)
    navigation.ids = [...new Set([...navigation.ids, ...categoryIds.values()])];

  const imported: { recording: FolderRecording; track: Track }[] = [];
  const tracksByHash = new Map(
    page.tracks.flatMap((track) =>
      track.asset ? [[track.asset.sha256, track] as const] : [],
    ),
  );
  for (const recording of recordings) {
    const existing = tracksByHash.get(recording.sha);
    const asset = existing?.asset ?? assets.get(recording.sha);
    if (!asset) continue;
    if (asset.sha256 !== recording.sha)
      throw Error("The verified audio does not match " + recording.title);
    const track: Track = {
      ...existing,
      id: existing?.id ?? "aarambh-" + recording.sha,
      revision: existing?.revision ?? asset.id,
      category: categoryIds.get(recording.group)!,
      availability: "available",
      asset,
      metadata: {
        ...existing?.metadata,
        en: {
          ...existing?.metadata.en,
          title: recording.title,
          artist: recording.artist,
        },
      },
      tags: recording.tags,
      credits: recording.artist,
      rightsConfirmed: true,
      unavailableTranslations: existing?.metadata.hi ? [] : ["hi"],
    };
    imported.push({ recording, track });
  }
  const importedIds = new Set(imported.map(({ track }) => track.id));
  page.tracks = [
    ...page.tracks.filter((track) => !importedIds.has(track.id)),
    ...imported.map(({ track }) => track),
  ];

  const playlists = new Map<string, string[]>();
  for (const { recording, track } of imported) {
    const title =
      recording.group === "Daily_Bhakti"
        ? (deityNames[recording.subgroup] ??
          recording.subgroup.replaceAll("_", " "))
        : collections.find(([group]) => group === recording.group)![1];
    playlists.set(title, [...(playlists.get(title) ?? []), track.id]);
  }
  const sectionId = "aarambh-import-playlists";
  const playlistIds = [...playlists].map(([title, trackIds]) => {
    const id =
      "aarambh-import-" + title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const index = page.playlists.findIndex((playlist) => playlist.id === id);
    const countSubtitle = `${trackIds.length} ${trackIds.length === 1 ? "recording" : "recordings"}`;
    const playlist = {
      ...page.playlists[index],
      id,
      metadata: {
        ...page.playlists[index]?.metadata,
        en: {
          title,
          subtitle:
            page.playlists[index]?.metadata?.en?.subtitle || countSubtitle,
        },
      },
      trackIds,
    };
    if (index < 0) page.playlists.push(playlist);
    else page.playlists[index] = playlist;
    return id;
  });
  if (playlistIds.length) {
    const existing = page.presentation.sections.find(
      (section) => section.id === sectionId,
    );
    if (existing?.type === "playlists") existing.ids = playlistIds;
    else {
      const tracks = page.presentation.sections.findIndex(
        (section) => section.type === "tracks",
      );
      page.presentation.sections.splice(
        tracks < 0 ? page.presentation.sections.length : tracks,
        0,
        {
          ...newSection("playlists", sectionId),
          type: "playlists",
          layout: "cards",
          ids: playlistIds,
          title: { en: "Aarambh Playlists" },
        },
      );
    }
  }
  return parseMusicReleaseV2(page);
}
