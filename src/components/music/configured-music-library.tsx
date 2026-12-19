import { track, trackControl } from '@/analytics/events';
import { AudioSpectrumVisualizer } from "@/components/audio-spectrum-visualizer";
import {
  DawnMeshBackdrop,
  Header,
  Screen,
  TextR,
  useDockHeight,
} from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import { useLanguage } from "@/i18n/provider";
import { refreshMusicCatalog } from "@/services/music/catalog";
import { useMusicCatalog, useMusicPlayer } from "@/state/music-player-store";
import { downloadTrack, removeDownloadedTrack } from "@/services/music-downloads";
import { useMusicDownloads } from "@/services/use-music-downloads";
import type { MusicTrack } from "@/types/music";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Activity,
  BookOpen,
  Check,
  Clock,
  Compass,
  Download,
  Flame,
  Heart,
  MoreVertical,
  Music,
  Pause,
  Play,
  Search,
  Sun,
  Trash2,
  Wind,
  X,
} from "lucide-react-native";
import { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  localized,
  sectionItems,
  type MusicDestination,
  type MusicSection,
  type MusicTheme,
} from "../../../shared/music-presentation";
import { libraryStyles as S } from "./library-styles";
import { CategoryGrid, type CategoryGridItem } from "./category-grid";
import { MusicArtwork } from "./music-artwork";
import { formatUserFriendlyCatalogError } from "./music-player-error";
import { TactilePressable } from "./tactile-pressable";
import {
  ShowMoreTracks,
  TRACK_PAGE_SIZE,
  useTrackListPagination,
} from "./track-list-pagination";
import { useMusicDestination } from "./use-music-destination";
import {
  TourHelpButton,
  TourScrollProvider,
  TourTarget,
  useListTourBridge,
  useScreenTour,
} from "@/features/screen-tour";
const icons = {
  gita: BookOpen,
  mantra: Flame,
  raga: Music,
  flute: Wind,
  pranayama: Activity,
  soundscape: Sun,
};
const colors: Record<MusicTheme, string> = {
  gita: "#FFF6EC",
  mantra: "#FFF0E5",
  raga: "#FBEFF5",
  flute: "#EAF7EE",
  pranayama: "#EBF7FA",
  soundscape: "#FCF3DF",
};
const time = (ms: number) =>
  `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
type Row =
  | { key: string; type: "section"; section: MusicSection }
  | { key: string; type: "heading"; title: string; subtitle?: string }
  | { key: string; type: "showMore"; listId: string }
  | {
      key: string;
      type: "track";
      track: MusicTrack;
      queue: MusicTrack[];
      theme?: MusicTheme;
    };
export function ConfiguredMusicLibrary() {
  const catalog = useMusicCatalog(),
    { page, tracks, playlists } = catalog,
    config = page.presentation;
  const { language, text: t } = useLanguage();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const { views: downloadViews } = useMusicDownloads();
  const downloadedIds = useMemo(
    () =>
      new Set(
        downloadViews
          .filter((v) => v.saved || v.status === "ready")
          .map((v) => v.track.id),
      ),
    [downloadViews],
  );
  const playlistCardWidth = Math.min(156, Math.max(138, Math.round(width * 0.39)));
  const player = useMusicPlayer(false),
    go = useMusicDestination(),
    dock = useDockHeight();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ category?: string }>();
  const [category, setCategory] = useState<string | null>(null),
    [query, setQuery] = useState(""),
    [tab, setTab] = useState<"explore" | "favorites" | "recent">("explore"),
    [refreshing, setRefreshing] = useState(false),
    [menuTrack, setMenuTrack] = useState<MusicTrack | null>(null);
  const { listRef, onScroll, scrollBy } = useListTourBridge();
  const selectCategory = (catId: string) => {
    trackControl("music_library", "select_category");
    setCategory(catId);
    if (catId !== "all") {
      requestAnimationFrame(() => {
        (listRef.current as any)?.scrollToOffset?.({ offset: 0, animated: true });
      });
    }
  };
  const quickPicks = useMemo(() => {
    const seen = new Set<string>();
    const picks: MusicTrack[] = [];
    const add = (track: MusicTrack) => {
      if (picks.length >= 6 || seen.has(track.id) || track.availability !== "available") return;
      seen.add(track.id);
      picks.push(track);
    };
    player.recentlyPlayed.forEach(add);
    tracks.filter((tr) => player.favorites.has(tr.id)).forEach(add);
    tracks.forEach(add);
    return picks;
  }, [player.recentlyPlayed, player.favorites, tracks]);
  useScreenTour("library", {
    enabled: !player.isFullPlayerVisible && tracks.length > 0,
  });
  const categories = useMemo(
    () => page.categories.filter((c) => c.visible && !c.archived),
    [page.categories],
  );
  const selectedId = category ?? params.category ?? "all",
    selected = categories.some((c) => c.id === selectedId) ? selectedId : "all";
  const activeTab =
    (tab === "favorites" && !config.tabs.showFavorites) ||
    (tab === "recent" && !config.tabs.showRecent)
      ? "explore"
      : tab;
  const { limits, showMore } = useTrackListPagination(
    JSON.stringify([activeTab, selected, query.trim().toLocaleLowerCase()]),
  );
  const trackMap = useMemo(
    () => new Map(tracks.map((track) => [track.id, track])),
    [tracks],
  );
  const playlistMap = useMemo(
    () => new Map(playlists.map((p) => [p.id, p])),
    [playlists],
  );
  const categoryMap = useMemo(
    () => new Map(page.categories.map((c) => [c.id, c])),
    [page.categories],
  );
  const images = useMemo(
    () => new Map(page.media.map((m) => [m.id, m])),
    [page.media],
  );
  const categoryTrackCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const track of tracks) {
      counts.set(track.category, (counts.get(track.category) ?? 0) + 1);
    }
    return counts;
  }, [tracks]);
  const filtered = useMemo(() => {
    const source =
      activeTab === "favorites"
        ? tracks.filter((track) => player.favorites.has(track.id))
        : activeTab === "recent"
          ? player.recentlyPlayed
          : selected === "all"
            ? tracks
            : tracks.filter((track) => track.category === selected);
    const needle = query.trim().toLocaleLowerCase();
    return source.filter(
      (track) =>
        !needle ||
        [
          track.title,
          track.subtitle,
          track.artist,
          track.raga,
          track.deity,
          ...track.tags,
        ].some((text) => text?.toLocaleLowerCase().includes(needle)),
    );
  }, [
    activeTab,
    selected,
    tracks,
    player.favorites,
    player.recentlyPlayed,
    query,
  ]);
  const editorial =
    activeTab === "explore" && !query.trim() && selected === "all";
  const rows = useMemo((): Row[] => {
    const copy = (value: Parameters<typeof localized>[0]) =>
      localized(value, language);
    const trackRows = (
      listId: string,
      queue: MusicTrack[],
      theme?: MusicTheme,
    ): Row[] => {
      const limit = limits.get(listId) ?? TRACK_PAGE_SIZE;
      const visible: Row[] = queue.slice(0, limit).map((track) => ({
        key: `${listId}-track-${track.id}`,
        type: "track",
        track,
        queue,
        theme,
      }));
      if (queue.length > limit) {
        visible.push({ key: `${listId}-showMore`, type: "showMore", listId });
      }
      return visible;
    };
    if (!editorial) {
      const title =
        activeTab === "favorites"
          ? copy(config.results.favorites)
          : activeTab === "recent"
            ? copy(config.results.recent)
            : selected === "all"
              ? copy(config.results.all)
              : copy(categoryMap.get(selected)!.name);
      return [
        { key: "results", type: "heading", title },
        ...trackRows("results", filtered),
      ];
    }
    return config.sections
      .filter((s) => s.visible)
      .flatMap((section): Row[] => {
        if (section.type === "featured" || section.type === "banner")
          return [{ key: section.id, type: "section", section }];
        const ids = sectionItems(page, section);
        if (!ids.length) return [];
        if (section.type === "tracks" && section.layout === "list") {
          const queue = ids.flatMap((id) =>
            trackMap.get(id) ? [trackMap.get(id)!] : [],
          );
          return [
            {
              key: `${section.id}-heading`,
              type: "heading",
              title: copy(section.title),
              subtitle: copy(section.subtitle),
            },
            ...trackRows(`section-${section.id}`, queue, section.theme),
          ];
        }
        return [{ key: section.id, type: "section", section }];
      });
  }, [
    editorial,
    activeTab,
    filtered,
    selected,
    config,
    page,
    trackMap,
    categoryMap,
    language,
    limits,
  ]);
  const copy = (value: Parameters<typeof localized>[0]) =>
    localized(value, language);
  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshMusicCatalog(true);
    } finally {
      setRefreshing(false);
    }
  };
  const navigate = (destination: MusicDestination) => {
    if (destination.type === "category") {
      setCategory(destination.id);
      setTab("explore");
      setQuery("");
    } else void go(destination).catch(() => undefined);
  };
  // Keep the established Sacred Library design; configuration supplies content and order.
  const tint = (theme: MusicTheme) =>
    theme === "gita" ? undefined : { backgroundColor: colors[theme] };
  const heading = (title?: string, subtitle?: string) => {
    const cleanTitle = title?.trim();
    const cleanSubtitle = subtitle?.trim();
    if (!cleanTitle && !cleanSubtitle) return null;
    return (
      <View style={S.tracksHeaderRow}>
        <View style={{ flex: 1 }}>
          {!!cleanTitle && (
            <TextR serif style={S.sectionHeading}>
              {cleanTitle}
            </TextR>
          )}
          {!!cleanSubtitle && (
            <TextR style={S.playlistSubtitle}>{cleanSubtitle}</TextR>
          )}
        </View>
      </View>
    );
  };
  const trackCard = (
    track: MusicTrack,
    queue: MusicTrack[],
    compact = false,
    theme?: MusicTheme,
  ) => {
    const current = player.currentTrack?.id === track.id,
      favorite = player.favorites.has(track.id),
      playable = track.availability === "available";
    const cat = categoryMap.get(track.category);
    const subtitleParts = [
      track.subtitle || track.artist || (cat ? copy(cat.name) : undefined),
      playable ? time(track.durationMs) : t("Coming soon"),
    ].filter(Boolean);
    const isDownloaded = downloadedIds.has(track.id);
    return (
      <View style={S.trackCardWrap}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${track.title}, ${playable ? t("Play") : t("Coming soon")}`}
          accessibilityState={{ disabled: !playable }}
          disabled={!playable}
          onPress={() => {
            void player
              .activateTrack(track, queue)
              .then(player.openFullPlayer)
              .catch(() => undefined);
          }}
          style={({ pressed }) => [
            S.trackCard,
            compact && styles.collection,
            theme && compact && tint(theme),
            current && S.trackCardActive,
            pressed && playable && { opacity: 0.72 },
            !playable && { opacity: 0.6 },
          ]}
        >
          <View style={compact ? styles.compactImage : S.trackThumbWrap}>
            <MusicArtwork
              uri={track.artworkThumbnail ?? track.artworkUrl}
              alt={track.artworkAlt}
              category={track.categoryTheme ?? track.category}
              style={S.trackThumb}
            />
            {current && (
              <View style={S.activeThumbOverlay}>
                {player.isPlaying ? (
                  <AudioSpectrumVisualizer isPlaying barCount={3} height={12} />
                ) : (
                  <Pause size={14} color="white" />
                )}
              </View>
            )}
          </View>
          <View style={S.trackInfoCol}>
            <TextR
              style={[
                S.trackItemTitle,
                current && { color: C.saffron, fontWeight: "700" },
              ]}
              numberOfLines={1}
            >
              {track.title}
            </TextR>
            <View style={S.trackMetaRow}>
              {isDownloaded && (
                <Check size={11} color={C.saffron} strokeWidth={3} />
              )}
              <TextR style={S.trackItemArtist} numberOfLines={1}>
                {subtitleParts.join(" · ")}
              </TextR>
            </View>
          </View>
          <View style={S.trackActionCol}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(
                favorite ? "Remove from favorites" : "Add to favorites",
              )}
              onPress={(e) => {
                e.stopPropagation();
                player.toggleFavorite(track.id);
              }}
              hitSlop={8}
              style={S.trackFavBtn}
            >
              <Heart
                size={18}
                color={favorite ? C.saffron : "#B8A495"}
                fill={favorite ? C.saffron : "transparent"}
              />
            </Pressable>
            {playable && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={track.title}
                onPress={(e) => {
                  e.stopPropagation();
                  setMenuTrack(track);
                }}
                hitSlop={8}
                style={{ padding: 5 }}
              >
                <MoreVertical size={17} color="#9C8474" />
              </Pressable>
            )}
          </View>
        </Pressable>
      </View>
    );
  };
  const renderSection = (section: MusicSection) => {
    if (section.type === "featured" || section.type === "banner") {
      const target = section.target,
        track = target.type === "track" ? trackMap.get(target.id) : undefined,
        playlist =
          target.type === "playlist" ? playlistMap.get(target.id) : undefined;
      const cat = track ? categoryMap.get(track.category) : undefined,
        image = images.get(section.imageId ?? "");
      const heroArtUri =
        image?.square ??
        track?.artworkUrl ??
        track?.artworkThumbnail ??
        (playlist?.coverImage ? String(playlist.coverImage) : undefined);
      const disabled =
        target.type === "track"
          ? !track || track.availability !== "available"
          : target.type === "playlist" && target.play
            ? !playlist ||
              !playlist.trackIds.some(
                (id) => trackMap.get(id)?.availability === "available",
              )
            : false;
      const favorite = !!track && player.favorites.has(track.id),
        current =
          !!track && player.currentTrack?.id === track.id && player.isPlaying;
      return (
        <View style={S.heroCard}>
          {!!heroArtUri && (
            <Image
              source={{ uri: heroArtUri }}
              style={S.heroBgImage}
              contentFit="cover"
              blurRadius={45}
              cachePolicy="memory-disk"
            />
          )}
          <View style={S.heroBgScrim} pointerEvents="none" />
          <View style={S.heroTopRow}>
            <View style={S.heroBadgeGroup}>
              <View style={S.heroIconCircle}>
                <Flame size={13} color="#FFD28A" fill="#FFD28A" />
              </View>
              <TextR style={S.heroBadgeText} numberOfLines={1}>
                {copy(section.title)}
              </TextR>
            </View>
            {track && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(
                  favorite ? "Remove from favorites" : "Add to favorites",
                )}
                onPress={() => player.toggleFavorite(track.id)}
                hitSlop={10}
                style={[S.heroFavBtn, favorite && S.heroFavBtnActive]}
              >
                <Heart
                  size={16}
                  color={favorite ? "#FFB878" : "#FFFFFF"}
                  fill={favorite ? C.saffron : "transparent"}
                />
              </Pressable>
            )}
          </View>
          {section.type === "banner" && image && (
            <MusicArtwork
              uri={image.banner}
              alt={copy(image.alt)}
              category={section.theme}
              style={styles.bannerArt}
            />
          )}
          <View style={S.heroMainRow}>
            <View style={S.heroTrackMetaCol}>
              {section.type === "featured" && (
                <TextR serif style={S.heroTitle} numberOfLines={2}>
                  {track?.title ?? playlist?.title}
                </TextR>
              )}
              {!!(
                copy(section.subtitle) ||
                track?.subtitle ||
                playlist?.subtitle
              ) && (
                <TextR style={S.heroSubtitle} numberOfLines={1}>
                  {copy(section.subtitle) ||
                    track?.subtitle ||
                    playlist?.subtitle}
                </TextR>
              )}
              {cat && (
                <View style={S.heroTagsRow}>
                  <View style={S.heroTagPill}>
                    <BookOpen size={10} color="#FFE8CA" />
                    <TextR style={S.heroTagText} numberOfLines={1}>
                      {copy(cat.name)}
                    </TextR>
                  </View>
                </View>
              )}
              <View style={S.heroFooter}>
                <TactilePressable
                  accessibilityRole="button"
                  disabled={!!disabled}
                  accessibilityState={{ disabled: !!disabled }}
                  style={[S.heroPlayBtn, disabled && { opacity: 0.5 }]}
                  onPress={() => navigate(section.target)}
                >
                  {current ? (
                    <AudioSpectrumVisualizer isPlaying barCount={3} height={12} />
                  ) : (
                    <Play
                      size={14}
                      color="white"
                      fill="white"
                      style={{ marginLeft: 1 }}
                    />
                  )}
                  <TextR style={S.heroPlayText}>
                    {disabled
                      ? t("Coming soon")
                      : current
                        ? t("Now Playing")
                        : copy(section.button)}
                  </TextR>
                </TactilePressable>
                {!!track?.durationMs && (
                  <View style={S.heroDurationPill}>
                    <Clock size={11} color="#FFE8CA" />
                    <TextR style={S.heroDuration}>{time(track.durationMs)}</TextR>
                  </View>
                )}
              </View>
            </View>
            {section.type === "featured" && (
              <View style={S.heroMedallionWrap}>
                <View style={S.heroMedallionBorder}>
                  <MusicArtwork
                    uri={heroArtUri}
                    alt={image ? copy(image.alt) : track?.artworkAlt}
                    category={section.theme}
                    style={S.heroMedallionArt}
                    iconSize={28}
                  />
                </View>
              </View>
            )}
          </View>
        </View>
      );
    }
    const ids = sectionItems(page, section),
      queue = ids.flatMap((id) =>
        trackMap.get(id) ? [trackMap.get(id)!] : [],
      );
    const items = ids.map((id) => {
      if (section.type === "tracks") {
        const track = trackMap.get(id);
        return track ? (
          <View key={id}>{trackCard(track, queue, true, section.theme)}</View>
        ) : null;
      }
      if (section.type === "categories") {
        const cat = categoryMap.get(id);
        if (!cat) return null;
        const image = images.get(cat.imageId ?? "");
        return (
          <TactilePressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: selected === id }}
            style={[
              section.layout === "chips" ? S.categoryPill : S.playlistCard,
              tint(section.theme),
              selected === id && S.categoryPillActive,
            ]}
            onPress={() => { trackControl('music_library', 'select_category'); setCategory(id); }}
          >
            {section.layout === "cards" && (
              <View style={S.playlistImageWrap}>
                <MusicArtwork
                  uri={image?.thumbnail}
                  alt={image ? copy(image.alt) : undefined}
                  category={cat.theme}
                  style={S.playlistImg}
                />
              </View>
            )}
            <View
              style={
                section.layout === "cards"
                  ? [S.playlistTextCol, styles.line]
                  : styles.line
              }
            >
              {selected === id && <View style={styles.activeDot} />}
              <TextR
                style={[
                  S.categoryPillText,
                  selected === id && S.categoryPillTextActive,
                ]}
                numberOfLines={1}
              >
                {copy(cat.name)}
              </TextR>
            </View>
          </TactilePressable>
        );
      }
      const playlist = playlistMap.get(id);
      if (!playlist) return null;
      const availableCount = playlist.trackIds.filter(
        (trackId) => trackMap.get(trackId)?.availability === "available",
      ).length;
      const comingSoonCount = playlist.trackIds.length - availableCount;
      const availabilityLabel =
        comingSoonCount > 0
          ? `${availableCount} ${t("available")} · ${comingSoonCount} ${t("soon")}`
          : `${availableCount} ${availableCount === 1 ? t("track") : t("tracks")}`;
      const lowerId = playlist.id.toLowerCase();
      const lowerTitle = playlist.title.toLowerCase();
      const artworkTheme =
        playlist.trackIds
          .map((key) => {
            const trk = trackMap.get(key);
            return (
              trk?.categoryTheme ??
              (trk ? categoryMap.get(trk.category)?.theme : undefined)
            );
          })
          .find(Boolean) ??
        (lowerId.includes("flute") ||
        lowerTitle.includes("flute") ||
        lowerTitle.includes("wake")
          ? "flute"
          : lowerId.includes("mantra") ||
              lowerTitle.includes("mantra") ||
              lowerTitle.includes("jap")
            ? "mantra"
            : lowerId.includes("pranayama") || lowerTitle.includes("breath")
              ? "pranayama"
              : lowerId.includes("soundscape") || lowerTitle.includes("bells")
                ? "soundscape"
                : section.theme);
      const resolvedSubtitle =
        playlist.subtitle &&
        !playlist.subtitle.includes("tracks") &&
        !playlist.subtitle.includes("recordings")
          ? playlist.subtitle
          : playlist.description &&
              !playlist.description.includes("tracks") &&
              !playlist.description.includes("recordings")
            ? playlist.description
            : availabilityLabel;
      return (
        <TactilePressable
          key={id}
          accessibilityRole="button"
          style={
            section.layout === "list"
              ? S.trackCard
              : [
                  S.playlistCard,
                  section.type === "playlists"
                    ? styles.playlistGridCard
                    : { width: playlistCardWidth },
                ]
          }
          onPress={() => { track('feature_opened', { feature: 'playlist_detail', entry_point: 'manual' }); navigate({ type: "playlist", id }); }}
        >
          <View
            style={
              section.layout === "list" ? S.trackThumbWrap : S.playlistImageWrap
            }
          >
            <MusicArtwork
              uri={
                playlist.coverThumbnail ??
                (playlist.coverImage ? String(playlist.coverImage) : undefined)
              }
              category={artworkTheme}
              style={S.playlistImg}
              iconSize={32}
            />
            {section.layout === "cards" && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t("Play")} ${playlist.title}`}
                accessibilityState={{ disabled: !availableCount }}
                disabled={!availableCount}
                onPress={(event) => {
                  event.stopPropagation();
                  navigate({ type: "playlist", id, play: true });
                }}
                style={[
                  S.playlistPlayOverlay,
                  !availableCount && { opacity: 0.4 },
                ]}
              >
                <Play size={14} color="white" fill="white" />
              </Pressable>
            )}
          </View>
          <View
            style={
              section.layout === "list" ? S.trackInfoCol : S.playlistTextCol
            }
          >
            <TextR serif style={S.playlistTitle} numberOfLines={2}>
              {playlist.title}
            </TextR>
            <TextR style={S.playlistSubtitle} numberOfLines={1}>
              {resolvedSubtitle}
            </TextR>
          </View>
        </TactilePressable>
      );
    });
    const chips = section.type === "categories" && section.layout === "chips";
    if (chips) {
      const gridItems: CategoryGridItem[] = ids.flatMap((id): CategoryGridItem[] => {
        const cat = categoryMap.get(id);
        if (!cat) return [];
        const image = images.get(cat.imageId ?? "");
        return [
          {
            id: cat.id,
            title: copy(cat.name),
            count: categoryTrackCounts.get(cat.id) ?? 0,
            theme: cat.icon ?? cat.theme,
            imageUri: image?.thumbnail,
            imageAlt: image ? copy(image.alt) : undefined,
          },
        ];
      });
      const sectionTitle = copy(section.title).trim();
      const sectionSubtitle = copy(section.subtitle).trim();
      return (
        <TourTarget id="library.categories" style={S.categoriesSection}>
          <View style={S.categoriesHeaderRow}>
            <View style={{ flex: 1, minWidth: 140 }}>
              {!!sectionTitle && (
                <TextR serif style={S.sectionHeading}>
                  {sectionTitle}
                </TextR>
              )}
              {!!sectionSubtitle && (
                <TextR style={S.playlistSubtitle}>{sectionSubtitle}</TextR>
              )}
            </View>
            <TactilePressable
              accessibilityRole="tab"
              accessibilityState={{ selected: selected === "all" }}
              onPress={() => {
                trackControl("music_library", "select_category");
                setCategory("all");
              }}
              style={[
                S.allFilterPill,
                selected === "all" && S.allFilterPillActive,
              ]}
            >
              <TextR
                style={[
                  S.allFilterPillText,
                  selected === "all" && S.allFilterPillTextActive,
                ]}
              >
                {t("All Sacred")} · {tracks.length}
              </TextR>
            </TactilePressable>
          </View>
          <CategoryGrid
            items={gridItems}
            selectedId={selected}
            onSelect={selectCategory}
          />
        </TourTarget>
      );
    }
    return (
      <View
        style={
          section.type === "categories"
            ? S.categoriesSection
            : S.playlistsSection
        }
      >
        {heading(copy(section.title), copy(section.subtitle))}
        {section.layout === "list" ? (
          items
        ) : section.type === "playlists" ? (
          <View style={styles.playlistGrid}>
            {Array.from(
              { length: Math.ceil(items.length / 2) },
              (_, rowIdx) => items.slice(rowIdx * 2, rowIdx * 2 + 2),
            ).map((pair, rowIdx) => (
              <View key={`pl-row-${rowIdx}`} style={styles.playlistGridRow}>
                {pair.map((card, colIdx) => (
                  <View
                    key={`pl-cell-${rowIdx}-${colIdx}`}
                    style={styles.playlistGridCell}
                  >
                    {card}
                  </View>
                ))}
                {pair.length === 1 && <View style={styles.playlistGridCell} />}
              </View>
            ))}
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={S.playlistScroll}
          >
            {items}
          </ScrollView>
        )}
      </View>
    );
  };
  const HeaderIcon = icons[config.header.icon];
  return (
    <Screen scroll={false} contentStyle={S.screenContent}>
      <DawnMeshBackdrop />
      {config.header.visible && (
        <Header
          responsive
          back
          logo={
            config.header.icon === "gita" ? undefined : (
              <HeaderIcon size={28} color={C.saffron} />
            )
          }
          title={copy(config.header.title)}
          eyebrow={copy(config.header.subtitle)}
          showActions={false}
          rightAction={
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TactilePressable
                style={S.headerRefreshBtn}
                accessibilityRole="button"
                accessibilityLabel={t("Downloads")}
                onPress={() => {
                  router.push("/downloads");
                }}
                hitSlop={8}
              >
                <Download size={17} color={C.primary} strokeWidth={2.3} />
              </TactilePressable>
              <TourHelpButton screenId="library" />
            </View>
          }
        />
      )}
      <TourScrollProvider scrollBy={scrollBy}>
        <FlatList
          ref={listRef as any}
          onScroll={(e) => onScroll(e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={16}
          data={rows}
          keyExtractor={(row) => row.key}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            S.listContent,
            {
              paddingBottom: Math.max(
                dock + insets.bottom + (player.currentTrack ? 88 : 20) + 24,
                180,
              ),
            },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void refresh();
              }}
              tintColor={C.saffron}
              colors={[C.saffron, C.gold]}
            />
          }
          ListHeaderComponent={
            <View style={S.headerArea}>
              {!!player.persistenceError && (
                <View style={S.alertBanner} accessibilityRole="alert">
                  <TextR style={S.alertText}>
                    {t("Could not save where you stopped or what you liked.")}
                  </TextR>
                </View>
              )}
              {!!catalog.error && (
                <View style={S.alertBanner} accessibilityRole="alert">
                  <Flame size={14} color={C.primary} />
                  <TextR style={S.alertText}>
                    {formatUserFriendlyCatalogError(catalog.error, language)}
                  </TextR>
                </View>
              )}
              {config.search.visible && (
                <TourTarget id="library.search" style={S.searchBarWrap}>
                  <View style={S.searchIconCircle}>
                    <Search size={18} color="#6E5545" strokeWidth={2.2} />
                  </View>
                  <TextInput
                    accessibilityLabel={copy(config.search.placeholder)}
                    placeholder={copy(config.search.placeholder)}
                    placeholderTextColor="#9A8374"
                    value={query}
                    onChangeText={setQuery}
                    multiline={false}
                    numberOfLines={1}
                    style={S.searchInput}
                    clearButtonMode="while-editing"
                  />
                  {!!query && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("Clear search")}
                      onPress={() => setQuery("")}
                      hitSlop={10}
                      style={S.clearBtn}
                    >
                      <X size={15} color={C.muted} />
                    </Pressable>
                  )}
                </TourTarget>
              )}
              <TourTarget id="library.tabs">
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={S.filterChipsScroll}
                >
                  {(
                    [
                      {
                        id: "explore" as const,
                        label: copy(config.tabs.explore),
                        icon: Compass,
                      },
                      ...(config.tabs.showFavorites
                        ? [
                            {
                              id: "favorites" as const,
                              label: copy(config.tabs.favorites),
                              icon: Heart,
                              badge: player.favorites.size,
                            },
                          ]
                        : []),
                      ...(config.tabs.showRecent
                        ? [
                            {
                              id: "recent" as const,
                              label: copy(config.tabs.recent),
                              icon: Clock,
                            },
                          ]
                        : []),
                    ] as const
                  ).map((chip) => {
                    const isActive = activeTab === chip.id;
                    const Icon = chip.icon;
                    return (
                      <Pressable
                        key={chip.id}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: isActive }}
                        onPress={() => setTab(chip.id)}
                        style={[
                          S.filterChip,
                          isActive && S.filterChipActive,
                        ]}
                      >
                        <Icon
                          size={14}
                          color={isActive ? "#FFFFFF" : "#6E5545"}
                          strokeWidth={2.2}
                        />
                        <TextR
                          style={[
                            S.filterChipText,
                            isActive && S.filterChipTextActive,
                          ]}
                        >
                          {chip.label}
                        </TextR>
                        {"badge" in chip && !!chip.badge && (
                          <View
                            style={[
                              S.filterChipBadge,
                              isActive && S.filterChipBadgeActive,
                            ]}
                          >
                            <TextR
                              style={[
                                S.filterChipBadgeText,
                                isActive && S.filterChipBadgeTextActive,
                              ]}
                            >
                              {chip.badge}
                            </TextR>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push("/downloads")}
                    style={S.filterChip}
                  >
                    <Download size={14} color="#6E5545" strokeWidth={2.2} />
                    <TextR style={S.filterChipText}>{t("Downloads")}</TextR>
                  </Pressable>
                </ScrollView>
              </TourTarget>
              {editorial && quickPicks.length >= 2 && (
                <View style={S.quickPicksSection}>
                  <View style={S.quickPicksGrid}>
                    {Array.from(
                      { length: Math.ceil(quickPicks.length / 2) },
                      (_, rowIdx) => quickPicks.slice(rowIdx * 2, rowIdx * 2 + 2),
                    ).map((pair, rowIdx) => (
                      <View
                        key={`qp-row-${rowIdx}`}
                        style={S.quickPicksRow}
                      >
                        {pair.map((qp) => {
                          const isCurrent = player.currentTrack?.id === qp.id;
                          return (
                            <Pressable
                              key={qp.id}
                              accessibilityRole="button"
                              accessibilityLabel={qp.title}
                              onPress={() => {
                                void player
                                  .activateTrack(qp, quickPicks)
                                  .then(player.openFullPlayer)
                                  .catch(() => undefined);
                              }}
                              style={({ pressed }) => [
                                S.quickPickTile,
                                isCurrent && S.quickPickTileActive,
                                pressed && { opacity: 0.78 },
                              ]}
                            >
                              <MusicArtwork
                                uri={qp.artworkThumbnail ?? qp.artworkUrl}
                                alt={qp.artworkAlt}
                                category={qp.categoryTheme ?? qp.category}
                                style={S.quickPickThumb}
                                iconSize={20}
                              />
                              <View style={S.quickPickTitleCol}>
                                <TextR
                                  numberOfLines={2}
                                  style={[
                                    S.quickPickTitle,
                                    isCurrent && S.quickPickTitleActive,
                                  ]}
                                >
                                  {qp.title}
                                </TextR>
                              </View>
                            </Pressable>
                          );
                        })}
                        {pair.length === 1 && <View style={{ flex: 1 }} />}
                      </View>
                    ))}
                  </View>
                </View>
              )}
              {selected !== "all" && (
                <TactilePressable
                  accessibilityRole="button"
                  onPress={() => setCategory("all")}
                  style={[S.categoryPill, styles.backAllPill]}
                >
                  <TextR style={S.categoryPillText}>← {copy(config.results.all)}</TextR>
                </TactilePressable>
              )}
              {!editorial && !filtered.length && (
                <View style={S.emptyState}>
                  <View style={S.emptyIconCircle}>
                    <Music size={30} color={C.saffron} />
                  </View>
                  <TextR serif style={S.emptyTitle}>
                    {copy(config.results.empty)}
                  </TextR>
                </View>
              )}
            </View>
          }
          renderItem={({ item, index }) => {
            if (item.type === "showMore") {
              return <ShowMoreTracks onPress={() => showMore(item.listId)} />;
            }
            const node =
              item.type === "heading"
                ? heading(item.title, item.subtitle)
                : item.type === "track"
                  ? trackCard(item.track, item.queue, false, item.theme)
                  : renderSection(item.section);
            return index === 0 ? <TourTarget id="library.content">{node}</TourTarget> : node;
          }}
        />
      </TourScrollProvider>
      <Modal
        visible={!!menuTrack}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuTrack(null)}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setMenuTrack(null)}
        >
          {menuTrack && (
            <Pressable
              style={[
                styles.sheetCard,
                { paddingBottom: Math.max(insets.bottom, 16) + 12 },
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.sheetHeader}>
                <MusicArtwork
                  uri={menuTrack.artworkThumbnail ?? menuTrack.artworkUrl}
                  category={menuTrack.categoryTheme ?? menuTrack.category}
                  style={styles.sheetArt}
                  iconSize={20}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <TextR numberOfLines={1} style={styles.sheetTitle}>
                    {menuTrack.title}
                  </TextR>
                  <TextR numberOfLines={1} style={styles.sheetSub}>
                    {menuTrack.subtitle ||
                      menuTrack.artist ||
                      time(menuTrack.durationMs)}
                  </TextR>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("Close")}
                  onPress={() => setMenuTrack(null)}
                  hitSlop={10}
                >
                  <X size={20} color={C.muted} />
                </Pressable>
              </View>
              <Pressable
                style={styles.sheetAction}
                onPress={() => {
                  const tr = menuTrack;
                  setMenuTrack(null);
                  void player
                    .activateTrack(tr, filtered.length ? filtered : tracks)
                    .then(player.openFullPlayer)
                    .catch(() => undefined);
                }}
              >
                <Play size={18} color={C.ink} />
                <TextR style={styles.sheetActionText}>{t("Play")}</TextR>
              </Pressable>
              <Pressable
                style={styles.sheetAction}
                onPress={() => {
                  player.toggleFavorite(menuTrack.id);
                  setMenuTrack(null);
                }}
              >
                <Heart
                  size={18}
                  color={
                    player.favorites.has(menuTrack.id) ? C.saffron : C.ink
                  }
                  fill={
                    player.favorites.has(menuTrack.id)
                      ? C.saffron
                      : "transparent"
                  }
                />
                <TextR style={styles.sheetActionText}>
                  {t(
                    player.favorites.has(menuTrack.id)
                      ? "Remove from favorites"
                      : "Add to favorites",
                  )}
                </TextR>
              </Pressable>
              {downloadedIds.has(menuTrack.id) ? (
                <Pressable
                  style={styles.sheetAction}
                  onPress={() => {
                    const id = menuTrack.id;
                    setMenuTrack(null);
                    void removeDownloadedTrack(id).catch(() => undefined);
                  }}
                >
                  <Trash2 size={18} color={C.primary} />
                  <TextR style={[styles.sheetActionText, { color: C.primary }]}>
                    {t("Remove download")}
                  </TextR>
                </Pressable>
              ) : (
                <Pressable
                  style={styles.sheetAction}
                  onPress={() => {
                    const tr = menuTrack;
                    setMenuTrack(null);
                    void downloadTrack(tr).catch(() => undefined);
                  }}
                >
                  <Download size={18} color={C.ink} />
                  <TextR style={styles.sheetActionText}>{t("Download")}</TextR>
                </Pressable>
              )}
            </Pressable>
          )}
        </Pressable>
      </Modal>
    </Screen>
  );
}
const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 7 },
  backAllPill: { alignSelf: "flex-start", marginBottom: 12 },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
    marginRight: 2,
  },
  collection: { width: 164, flexDirection: "column", alignItems: "stretch", borderBottomWidth: 0 },
  compactImage: {
    width: "100%",
    height: 120,
    borderRadius: 12,
    overflow: "hidden",
  },
  bannerArt: { width: "100%", height: 150, borderRadius: 14, marginBottom: 12 },
  playlistGrid: {
    gap: 14,
    marginTop: 4,
  },
  playlistGridRow: {
    flexDirection: "row",
    gap: 12,
  },
  playlistGridCell: {
    flex: 1,
    minWidth: 0,
  },
  playlistGridCard: {
    width: "100%",
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 10, 4, 0.45)",
    justifyContent: "flex-end",
  },
  sheetCard: {
    backgroundColor: "#FFFCF8",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 18,
    paddingHorizontal: 20,
    gap: 4,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 14,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(140, 64, 16, 0.1)",
  },
  sheetArt: {
    width: 48,
    height: 48,
    borderRadius: 10,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: C.ink,
  },
  sheetSub: {
    fontSize: 12.5,
    color: C.muted,
    marginTop: 2,
  },
  sheetAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
  },
  sheetActionText: {
    fontSize: 15,
    fontWeight: "600",
    color: C.ink,
  },
});
