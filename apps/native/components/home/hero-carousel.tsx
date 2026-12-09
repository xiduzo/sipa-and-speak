import { useCallback, useRef, useState } from "react";
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from "react-native";
import { FlatList, Pressable, View } from "react-native";
import type { HomeState } from "./home-state";
import { needsAction } from "./home-state";
import { GOLD } from "./tokens";

interface Props {
  heros: HomeState[];
  renderHero: (state: HomeState) => React.ReactNode;
}

const DOT_SIZE = 6;
const DOT_GAP = 6;

export function HeroCarousel({ heros, renderHero }: Props) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<HomeState>>(null);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width);
  }, []);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width === 0) {
        return;
      }
      const next = Math.round(e.nativeEvent.contentOffset.x / width);
      if (next !== index) {
        setIndex(next);
      }
    },
    [width, index]
  );

  const jumpTo = useCallback(
    (i: number) => {
      if (width === 0) {
        return;
      }
      listRef.current?.scrollToOffset({ offset: i * width, animated: true });
      setIndex(i);
    },
    [width]
  );

  if (heros.length === 0) {
    return null;
  }
  if (heros.length === 1) {
    return <View testID="hero-carousel">{renderHero(heros[0]!)}</View>;
  }

  return (
    <View onLayout={handleLayout} testID="hero-carousel">
      {width > 0 && (
        <FlatList
          data={heros}
          horizontal
          keyExtractor={heroKey}
          onScroll={handleScroll}
          pagingEnabled
          ref={listRef}
          renderItem={({ item }) => (
            <View style={{ width }}>{renderHero(item)}</View>
          )}
          scrollEventThrottle={16}
          showsHorizontalScrollIndicator={false}
        />
      )}
      <View
        className="mt-3 flex-row items-center justify-center"
        style={{ gap: DOT_GAP }}
        testID="hero-carousel-dots"
      >
        {heros.map((state, i) => {
          const active = i === index;
          const action = i !== index && needsAction(state);
          return (
            <Pressable
              hitSlop={8}
              key={heroKey(state, i)}
              onPress={() => jumpTo(i)}
              style={{
                width: active ? DOT_SIZE * 2 : DOT_SIZE,
                height: DOT_SIZE,
                borderRadius: DOT_SIZE / 2,
                backgroundColor: active
                  ? GOLD
                  : action
                    ? GOLD
                    : "rgba(0,0,0,0.18)",
                opacity: active ? 1 : action ? 0.85 : 1,
              }}
              testID={
                action
                  ? `hero-carousel-dot-action-${i}`
                  : `hero-carousel-dot-${i}`
              }
            />
          );
        })}
      </View>
    </View>
  );
}

function heroKey(state: HomeState, fallback?: number): string {
  switch (state.kind) {
    case "post":
      return `post-${state.meetup.meetupId}`;
    case "confirmed":
      return `confirmed-${state.meetup.meetupId}`;
    case "waiting":
      return `waiting-${state.proposal.id}`;
    case "matchfound":
      return `match-${state.match.matchId}`;
    case "nomeetup":
      return `nomeetup-${fallback ?? 0}`;
  }
}
