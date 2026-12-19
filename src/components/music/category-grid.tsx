import React, { useMemo } from "react";
import { View, useWindowDimensions } from "react-native";
import {
  Activity,
  BookOpen,
  Flame,
  Music,
  Disc3,
  Sun,
  Wind,
} from "lucide-react-native";
import { TextR } from "@/components/ritual-ui";
import { useLanguage } from "@/i18n/provider";
import {
  MUSIC_THEMES,
  type MusicTheme,
} from "../../../shared/music-presentation";
import { libraryStyles as S } from "./library-styles";
import { MusicArtwork } from "./music-artwork";
import { TactilePressable } from "./tactile-pressable";

export type CategoryGridItem = {
  id: string;
  title: string;
  count: number;
  theme: MusicTheme | "all";
  imageUri?: string;
  imageAlt?: string;
};

export function resolveCategoryTheme(value: string): MusicTheme {
  return MUSIC_THEMES.includes(value as MusicTheme)
    ? (value as MusicTheme)
    : "gita";
}

function inferVisualTheme(
  item: CategoryGridItem,
): MusicTheme | "all" {
  if (item.theme !== "gita") return item.theme;
  const hay = `${item.id} ${item.title}`.toLowerCase();
  if (hay.includes("wake") || hay.includes("calm") || hay.includes("flute")) {
    return "flute";
  }
  if (hay.includes("mantra") || hay.includes("jap")) {
    return "mantra";
  }
  if (hay.includes("bhakti") || hay.includes("raga") || hay.includes("bhajan")) {
    return "raga";
  }
  if (hay.includes("breath") || hay.includes("pranayama")) {
    return "pranayama";
  }
  if (hay.includes("bell") || hay.includes("ambient") || hay.includes("sound")) {
    return "soundscape";
  }
  return item.theme;
}

type CategoryGridProps = {
  items: CategoryGridItem[];
  selectedId: string;
  onSelect: (id: string) => void;
};

const THEME_PALETTE: Record<
  MusicTheme | "all",
  { cardBg: string; iconBg: string; iconColor: string }
> = {
  all: { cardBg: "#FFF4E8", iconBg: "#FFE2C4", iconColor: "#E56B27" },
  gita: { cardBg: "#FFF5EE", iconBg: "#FFE1CD", iconColor: "#C65314" },
  flute: { cardBg: "#FFF9EB", iconBg: "#FEEBB8", iconColor: "#B45309" },
  mantra: { cardBg: "#FFF3EE", iconBg: "#FFDDD0", iconColor: "#C2410C" },
  raga: { cardBg: "#FDF2F7", iconBg: "#FAD9E8", iconColor: "#9D174D" },
  pranayama: { cardBg: "#F1FAF4", iconBg: "#D4F2DE", iconColor: "#166534" },
  soundscape: { cardBg: "#F8F3FC", iconBg: "#EADAF8", iconColor: "#6B21A8" },
};

const THEME_ICONS: Record<MusicTheme | "all", typeof Disc3> = {
  all: Disc3,
  gita: BookOpen,
  mantra: Flame,
  raga: Music,
  flute: Wind,
  pranayama: Activity,
  soundscape: Sun,
};

/**
 * Spotify-style 2-column tinted category grid for Sacred Library.
 * Uses uniform 70px cards and smart theme/icon inference so every category feels distinct.
 */
export function CategoryGrid({
  items,
  selectedId,
  onSelect,
}: CategoryGridProps) {
  const { text: t, formatNumber } = useLanguage();
  const { width, fontScale } = useWindowDimensions();
  const singleCol = width < 330 || fontScale >= 1.4;

  const rows = useMemo(() => {
    const step = singleCol ? 1 : 2;
    const chunked: CategoryGridItem[][] = [];
    for (let i = 0; i < items.length; i += step) {
      chunked.push(items.slice(i, i + step));
    }
    return chunked;
  }, [items, singleCol]);

  return (
    <View style={S.categoryGrid}>
      {rows.map((pair, rowIndex) => (
        <View
          key={pair.map((item) => item.id).join("-") || `row-${rowIndex}`}
          style={S.categoryGridRow}
        >
          {pair.map((item) => {
            const active = selectedId === item.id;
            const visualTheme = inferVisualTheme(item);
            const palette = THEME_PALETTE[visualTheme] ?? THEME_PALETTE.all;
            const IconComponent = THEME_ICONS[visualTheme] ?? Disc3;
            const countLabel = `${formatNumber(item.count)} ${
              item.count === 1 ? t("track") : t("tracks")
            }`;

            return (
              <View key={item.id} style={S.categoryGridCell}>
                <TactilePressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${item.title}, ${countLabel}`}
                  onPress={() => onSelect(item.id)}
                  style={[
                    S.categoryGridTile,
                    { backgroundColor: active ? "#FFEAD6" : palette.cardBg },
                    active && S.categoryGridTileActive,
                  ]}
                >
                  <View
                    style={[
                      S.categoryGridThumb,
                      { backgroundColor: palette.iconBg },
                    ]}
                  >
                    {item.imageUri ? (
                      <MusicArtwork
                        uri={item.imageUri}
                        alt={item.imageAlt}
                        category={
                          visualTheme === "all" ? "gita" : visualTheme
                        }
                        style={S.categoryGridThumbImg}
                        iconSize={22}
                      />
                    ) : (
                      <IconComponent
                        size={22}
                        color={palette.iconColor}
                        strokeWidth={2.2}
                      />
                    )}
                  </View>

                  <View style={S.categoryGridTextCol}>
                    <TextR
                      style={[
                        S.categoryGridTitle,
                        active && S.categoryGridTitleActive,
                      ]}
                      numberOfLines={2}
                    >
                      {item.title}
                    </TextR>
                    <TextR style={S.categoryGridCount} numberOfLines={1}>
                      {countLabel}
                    </TextR>
                  </View>
                </TactilePressable>
              </View>
            );
          })}
          {!singleCol && pair.length === 1 && <View style={S.categoryGridSpacer} />}
        </View>
      ))}
    </View>
  );
}
