import React, { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import type { FlatList, ScrollView, SectionList } from 'react-native';

export type TourScrollContextValue = {
  scrollBy: (deltaY: number) => Promise<void>;
};

const TourScrollContext = createContext<TourScrollContextValue | null>(null);

export function TourScrollProvider({
  children,
  scrollBy,
}: {
  children: React.ReactNode;
  scrollBy: (deltaY: number) => Promise<void>;
}) {
  const value = useMemo(() => ({ scrollBy }), [scrollBy]);
  return <TourScrollContext.Provider value={value}>{children}</TourScrollContext.Provider>;
}

export function useTourScroll() {
  return useContext(TourScrollContext);
}

/** Provides auto-scrolling for a ScrollView (used by Screen, JaapPage, QuizScreen, FullScreenPlayer). */
export function useScrollViewTourBridge(externalRef?: React.RefObject<ScrollView | null>) {
  const internalRef = useRef<ScrollView | null>(null);
  const scrollRef = externalRef ?? internalRef;
  const scrollY = useRef(0);

  const onScroll = useCallback((offsetY: number) => {
    scrollY.current = offsetY;
  }, []);

  const scrollBy = useCallback(
    async (deltaY: number) => {
      const node = scrollRef.current;
      if (!node || Math.abs(deltaY) < 4) return;
      const targetY = Math.max(0, scrollY.current + deltaY);
      node.scrollTo({ y: targetY, animated: true });
      await new Promise((resolve) => setTimeout(resolve, 280));
    },
    [scrollRef],
  );

  return { scrollRef, onScroll, scrollBy };
}

/** Provides auto-scrolling for a FlatList or SectionList (used by Today, Library, Playlist, Quiz lists). */
export function useListTourBridge<T = any>(
  externalRef?: React.RefObject<FlatList<T> | SectionList<T, any> | null>,
) {
  const internalRef = useRef<FlatList<T> | SectionList<T, any> | null>(null);
  const listRef = externalRef ?? internalRef;
  const scrollY = useRef(0);

  const onScroll = useCallback((offsetY: number) => {
    scrollY.current = offsetY;
  }, []);

  const scrollBy = useCallback(
    async (deltaY: number) => {
      const node = listRef.current as any;
      if (!node || Math.abs(deltaY) < 4) return;
      const targetOffset = Math.max(0, scrollY.current + deltaY);
      if (typeof node.scrollToOffset === 'function') {
        node.scrollToOffset({ offset: targetOffset, animated: true });
      } else if (typeof node.scrollToLocation === 'function') {
        const responder = node.getScrollResponder?.();
        responder?.scrollTo?.({ y: targetOffset, animated: true });
      }
      await new Promise((resolve) => setTimeout(resolve, 280));
    },
    [listRef],
  );

  return { listRef, onScroll, scrollBy };
}
