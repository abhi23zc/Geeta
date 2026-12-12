import { TextR } from "@/components/ritual-ui";
import { C } from "@/constants/ritual-theme";
import { useLanguage } from "@/i18n/provider";
import { ChevronDown } from "lucide-react-native";
import { useState } from "react";
import { libraryStyles } from "./library-styles";
import { TactilePressable } from "./tactile-pressable";

export const TRACK_PAGE_SIZE = 10;

export function useTrackListPagination(scope: string) {
  const [page, setPage] = useState(() => ({ scope, limits: new Map<string, number>() }));
  if (page.scope !== scope) {
    setPage({ scope, limits: new Map() });
  }

  const showMore = (listId: string) => {
    setPage((current) => {
      const limits = new Map(current.limits);
      limits.set(listId, (limits.get(listId) ?? TRACK_PAGE_SIZE) + TRACK_PAGE_SIZE);
      return { scope, limits };
    });
  };

  return { limits: page.limits, showMore };
}

export function ShowMoreTracks({ onPress }: { onPress: () => void }) {
  const { t } = useLanguage();
  return (
    <TactilePressable
      accessibilityRole="button"
      onPress={onPress}
      style={[libraryStyles.categoryPill, libraryStyles.showMoreTracks]}
    >
      <TextR style={libraryStyles.categoryPillText}>{t("Show more")}</TextR>
      <ChevronDown size={18} color={C.primary} />
    </TactilePressable>
  );
}
