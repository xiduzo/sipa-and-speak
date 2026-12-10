import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Container } from "@/components/container";
import { CardDeck } from "@/components/conversation-starters/card-deck";
import type { ProfileLanguage } from "@/components/conversation-starters/card-language-picker";
import {
  CardLanguagePicker,
  dedupeLanguages,
} from "@/components/conversation-starters/card-language-picker";
import { trpc } from "@/utils/trpc";

/**
 * Conversation Starters entry point, gated on the buddy's profile languages.
 *
 * A buddy with no spoken or learning languages has nothing to practice, so the
 * screen guides them to add languages first. Everyone with at least one
 * language reaches the ready-state container that later Features (#377 picker,
 * #378 deck) fill in.
 */
export default function ConversationStartersScreen() {
  const router = useRouter();
  const profileQuery = useQuery(trpc.profile.getMyProfile.queryOptions());

  if (profileQuery.status === "pending") {
    return <LoadingState />;
  }

  if (profileQuery.isError) {
    return <ErrorState />;
  }

  const languages = profileQuery.data?.languages ?? [];
  const hasLanguages = languages.length > 0;

  if (!hasLanguages) {
    return <EmptyState onAddLanguages={() => router.push("/(tabs)/home")} />;
  }

  return <ReadyState languages={languages} />;
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <Container>
      <View className="flex-1 items-center justify-center p-6">{children}</View>
    </Container>
  );
}

function LoadingState() {
  return (
    <Centered>
      <Text
        className="text-muted-foreground text-center text-sm"
        testID="conversation-starters-loading"
      >
        Loading your languages…
      </Text>
    </Centered>
  );
}

function ErrorState() {
  return (
    <Centered>
      <Text
        className="text-foreground text-center text-lg font-semibold"
        testID="conversation-starters-error"
      >
        Something went wrong
      </Text>
      <Text className="text-muted-foreground mt-2 text-center text-sm">
        We couldn't load your languages. Please try again.
      </Text>
    </Centered>
  );
}

function EmptyState({ onAddLanguages }: { onAddLanguages: () => void }) {
  return (
    <Centered>
      <View className="items-center" testID="conversation-starters-empty">
        <Text className="text-foreground text-center text-lg font-semibold">
          No languages yet
        </Text>
        <Text className="text-muted-foreground mt-2 text-center text-sm">
          Add the languages you speak or want to learn to your profile to start
          practising with conversation starters.
        </Text>
        <Pressable
          accessibilityRole="button"
          className="bg-primary mt-6 rounded-full px-6 py-3"
          onPress={onAddLanguages}
          testID="conversation-starters-empty-cta"
        >
          <Text className="text-primary-foreground text-center text-sm font-semibold">
            Add a language
          </Text>
        </Pressable>
      </View>
    </Centered>
  );
}

function ReadyState({ languages }: { languages: ProfileLanguage[] }) {
  const options = dedupeLanguages(languages);
  // A buddy with exactly one profile language never needs to pick — the
  // language is auto-selected and the picker collapses (issue #403).
  const autoSelected = options.length === 1 ? (options[0] ?? null) : null;
  const [activeLanguage, setActiveLanguage] = useState<string | null>(
    autoSelected
  );

  // Hide the picker when there is nothing to choose between.
  const showPicker = options.length > 1;

  return (
    <Centered>
      <View className="w-full" testID="conversation-starters-entry-point">
        {showPicker ? (
          <CardLanguagePicker
            activeLanguage={activeLanguage}
            languages={languages}
            onSelect={setActiveLanguage}
          />
        ) : null}

        {activeLanguage ? (
          // Deck-area entry point. Feature #378 (#405) renders the actual deck
          // here; this task only exposes the active language to it.
          <View
            accessibilityLabel={`Cards for ${activeLanguage}`}
            className="mt-6 w-full items-center"
            testID="conversation-starters-deck-area"
          >
            {/*
              Keying by language remounts the deck on language change, so its
              internal position index resets to the first card (issue #405).
            */}
            <CardDeck key={activeLanguage} language={activeLanguage} />
          </View>
        ) : (
          <Text className="text-muted-foreground mt-6 text-center text-sm">
            Pick a language to start practising.
          </Text>
        )}
      </View>
    </Centered>
  );
}
