import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { FlatList, View } from "react-native";
import type { ReelsPagerHandle, ReelsPagerProps } from "./pager";
export const ReelsPager = forwardRef<ReelsPagerHandle, ReelsPagerProps>(
  function ReelsPager(
    { count, initialIndex, renderPage, onSelect, onMoving },
    ref,
  ) {
    const list = useRef<FlatList<number>>(null),
      [height, setHeight] = useState(0),
      timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    React.useEffect(() => () => clearTimeout(timer.current), []);
    useImperativeHandle(
      ref,
      () => ({
        select: (index) =>
          list.current?.scrollToOffset({
            offset: height * index,
            animated: true,
          }),
      }),
      [height],
    );
    return (
      <View
        style={{ flex: 1 }}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
      >
        {height > 0 && (
          <FlatList
            ref={list}
            initialScrollIndex={initialIndex}
            data={Array.from({ length: count }, (_, i) => i)}
            keyExtractor={String}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            getItemLayout={(_, index) => ({
              index,
              length: height,
              offset: height * index,
            })}
            onScroll={(e) => {
              onMoving(true);
              const index = Math.min(
                count - 1,
                Math.max(0, Math.round(e.nativeEvent.contentOffset.y / height)),
              );
              clearTimeout(timer.current);
              timer.current = setTimeout(() => {
                onSelect(index);
                onMoving(false);
              }, 140);
            }}
            scrollEventThrottle={32}
            renderItem={({ item }) => (
              <View style={{ height }}>{renderPage(item)}</View>
            )}
          />
        )}
      </View>
    );
  },
);
