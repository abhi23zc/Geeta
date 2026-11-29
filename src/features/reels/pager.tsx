import React, { forwardRef, useImperativeHandle, useRef } from "react";
import PagerView from "react-native-pager-view";
import { View } from "react-native";
export type ReelsPagerHandle = { select(index: number): void };
export type ReelsPagerProps = {
  count: number;
  initialIndex: number;
  renderPage(index: number): React.ReactNode;
  onSelect(index: number): void;
  onMoving(moving: boolean): void;
};
export const ReelsPager = forwardRef<ReelsPagerHandle, ReelsPagerProps>(
  function ReelsPager(
    { count, initialIndex, renderPage, onSelect, onMoving },
    ref,
  ) {
    const pager = useRef<PagerView>(null),
      pending = useRef(initialIndex),
      scrolling = useRef(false);
    useImperativeHandle(
      ref,
      () => ({ select: (index) => pager.current?.setPage(index) }),
      [],
    );
    return (
      <PagerView
        ref={pager}
        initialPage={initialIndex}
        style={{ flex: 1 }}
        orientation="vertical"
        onPageSelected={(e) => {
          pending.current = e.nativeEvent.position;
          if (!scrolling.current) onSelect(pending.current);
        }}
        onPageScrollStateChanged={(e) => {
          scrolling.current = e.nativeEvent.pageScrollState !== "idle";
          if (!scrolling.current) onSelect(pending.current);
          onMoving(scrolling.current);
        }}
      >
        {Array.from({ length: count }, (_, i) => (
          <View
            key={i}
            collapsable={false}
            style={{ width: "100%", height: "100%" }}
          >
            {renderPage(i)}
          </View>
        ))}
      </PagerView>
    );
  },
);
