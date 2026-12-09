import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { RouterOutputs } from "@/shared/trpc";
import { trpc } from "@/shared/trpc";

interface CardDeckProps {
  /** The active card language to browse cards in (from the #403 picker). */
  language: string;
}

/**
 * Lets a buddy flip through the curated conversation-starter cards for the
 * active language, one card at a time.
 *
 * Cards come from `content.starters.listByLanguage` (#404). The current
 * position is held in screen-local `useState`, clamped to
 * `[0, cards.length - 1]`, with no wrap-around — mirroring the index-based
 * stepper in `apps/native/app/match.tsx`. Switching language remounts a fresh
 * deck (the parent keys this component by language), so the index always
 * starts back at the first card.
 */
export function CardDeck({ language }: CardDeckProps) {
  const cardsQuery = useQuery(
    trpc.content.starters.listByLanguage.queryOptions({ language })
  );

  if (cardsQuery.status === "pending") {
    return <DeckLoading />;
  }

  if (cardsQuery.isError) {
    return <DeckError />;
  }

  const [first, ...rest] = cardsQuery.data?.cards ?? [];

  if (!first) {
    return <DeckEmpty language={language} />;
  }

  return <DeckBrowser cards={[first, ...rest]} language={language} />;
}

function cardAccessibilityLabel(
  canTranslate: boolean,
  showTranslation: boolean
): string | undefined {
  if (!canTranslate) {
    return;
  }
  return showTranslation
    ? "Card, showing English translation. Tap to show the original."
    : "Card. Tap to reveal the English translation.";
}

type Card =
  RouterOutputs["content"]["starters"]["listByLanguage"]["cards"][number];

function DeckBrowser({
  cards,
  language,
}: {
  cards: readonly [Card, ...Card[]];
  language: string;
}) {
  // The index is stored together with the language it belongs to. Defensive
  // reset: if the same mounted deck ever receives a card set for a new
  // language, the stale index is ignored and browsing starts at the first card.
  const [position, setPosition] = useState({ language, index: 0 });
  const index = position.language === language ? position.index : 0;
  const lastIndex = cards.length - 1;

  function setIndex(next: (i: number) => number) {
    setPosition((p) => ({
      language,
      index: next(p.language === language ? p.index : 0),
    }));
  }

  const safeIndex = Math.min(index, lastIndex);
  const current = cards[safeIndex] ?? cards[0];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === lastIndex;

  // Per-card reveal: tapping flips between the chosen-language `text` and the
  // English `translation`. Reset to the chosen language whenever the active
  // card changes so the reveal never leaks across Next/Previous.
  // The reveal is keyed by the card it was made on, so any card change (or
  // language change) reads as "not revealed" without a reset effect.
  const cardKey = `${language}:${safeIndex}`;
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const revealed = revealedKey === cardKey;

  // When the chosen language is English there is nothing to translate — the
  // card already carries identical `text`/`translation`. Hide the affordance
  // and make tapping a no-op so the card never looks broken.
  const canTranslate = current.translation !== current.text;
  const showTranslation = canTranslate && revealed;

  function toggleReveal() {
    if (!canTranslate) {
      return;
    }
    setRevealedKey(revealed ? null : cardKey);
  }

  return (
    <View className="w-full items-center" testID="card-deck">
      <Pressable
        accessibilityLabel={cardAccessibilityLabel(
          canTranslate,
          showTranslation
        )}
        accessibilityRole="button"
        accessibilityState={{
          expanded: canTranslate ? showTranslation : false,
        }}
        className="bg-brand-gold w-full items-center justify-center rounded-3xl px-6 py-12"
        disabled={!canTranslate}
        onPress={toggleReveal}
        testID="card-deck-card"
      >
        <Text
          className="text-foreground text-center text-2xl font-semibold"
          testID="card-deck-text"
        >
          {showTranslation ? current.translation : current.text}
        </Text>

        {canTranslate ? (
          <Text
            className="text-muted-foreground mt-4 text-center text-xs font-medium tracking-wide uppercase"
            testID="card-deck-translation-hint"
          >
            {showTranslation ? "Tap to show original" : "Tap to translate"}
          </Text>
        ) : null}
      </Pressable>

      <Text
        className="text-muted-foreground mt-4 text-center text-sm"
        testID="card-deck-position"
      >
        {`${safeIndex + 1} / ${cards.length}`}
      </Text>

      <View className="mt-6 w-full flex-row justify-between gap-3">
        <StepperButton
          disabled={isFirst}
          label="Previous"
          onPress={() => setIndex((i) => Math.max(0, i - 1))}
          testID="card-deck-previous"
        />
        <StepperButton
          disabled={isLast}
          label="Next"
          onPress={() => setIndex((i) => Math.min(lastIndex, i + 1))}
          testID="card-deck-next"
        />
      </View>
    </View>
  );
}

function StepperButton({
  testID,
  label,
  disabled,
  onPress,
}: {
  testID: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`flex-1 rounded-full px-6 py-3 ${
        disabled ? "bg-muted" : "bg-primary"
      }`}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
    >
      <Text
        className={`text-center text-sm font-semibold ${
          disabled ? "text-muted-foreground" : "text-primary-foreground"
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function DeckLoading() {
  return (
    <Text
      className="text-muted-foreground text-center text-sm"
      testID="card-deck-loading"
    >
      Loading cards…
    </Text>
  );
}

function DeckError() {
  return (
    <View className="items-center" testID="card-deck-error">
      <Text className="text-foreground text-center text-lg font-semibold">
        Couldn't load cards
      </Text>
      <Text className="text-muted-foreground mt-2 text-center text-sm">
        Something went wrong loading your conversation starters. Please try
        again.
      </Text>
    </View>
  );
}

function DeckEmpty({ language }: { language: string }) {
  return (
    <View className="items-center" testID="card-deck-empty">
      <Text className="text-foreground text-center text-lg font-semibold">
        No cards yet
      </Text>
      <Text className="text-muted-foreground mt-2 text-center text-sm">
        We don't have conversation starters for {language} yet. Check back soon.
      </Text>
    </View>
  );
}
