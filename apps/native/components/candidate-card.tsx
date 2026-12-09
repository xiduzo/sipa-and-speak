import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Button, Spinner } from "heroui-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Avatar } from "@/components/avatar";
import { getLanguageFlag } from "@/utils/language-flags";
import { profileSections } from "@/utils/profile-presentation";
import { trpc } from "@/utils/trpc";

const GOLD = "#F2C94C";

interface CandidateCardProps {
  compatibleLanguages?: string[];
  image: string | null;
  interests: string[];
  learningLanguages: string[];
  name: string;
  spokenLanguages: { language: string; proficiency: string | null }[];
  userId: string;
}

export function CandidateCard({
  userId,
  name,
  image,
  spokenLanguages,
  learningLanguages,
  interests,
  compatibleLanguages,
}: CandidateCardProps) {
  const router = useRouter();
  const [sendConflictError, setSendConflictError] = useState<string | null>(
    null
  );
  const sendRequestMutation = useMutation({
    ...trpc.matching.sendMatchRequest.mutationOptions(),
    onError: (error) => {
      if (error.data?.code === "CONFLICT") {
        setSendConflictError(
          "A match request to this candidate already exists."
        );
      }
    },
  });

  const sections = profileSections({
    spokenLanguages,
    learningLanguages,
    interests,
  });

  function handlePress() {
    router.push(`/partner/${userId}` as never);
  }

  return (
    <Pressable
      className="bg-card border-border mb-3 rounded-2xl border p-4 active:opacity-70"
      onPress={handlePress}
      testID="candidate-card"
    >
      <View className="mb-3 flex-row items-center gap-3">
        <Avatar
          className="bg-muted"
          image={image}
          imageTestID="candidate-photo"
          name={name}
          placeholderTestID="candidate-photo-placeholder"
          single
          size={56}
          textClassName="text-muted-foreground text-xl font-semibold"
          tone={null}
        />
        <Text
          className="text-foreground flex-1 text-lg font-semibold"
          testID="candidate-name"
        >
          {name}
        </Text>
      </View>

      {sections.speaks.items.length > 0 && (
        <View className="mb-2">
          <Text className="text-muted-foreground mb-1 text-xs font-medium uppercase">
            {sections.speaks.title}
          </Text>
          <View
            className="flex-row flex-wrap gap-1"
            testID="candidate-offered-languages"
          >
            {sections.speaks.items.map((item) => (
              <View
                className="bg-primary/10 rounded-full px-2 py-0.5"
                key={item.value}
              >
                <Text className="text-primary text-xs">{item.label}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {sections.learning.items.length > 0 && (
        <View className="mb-2">
          <Text className="text-muted-foreground mb-1 text-xs font-medium uppercase">
            {sections.learning.title}
          </Text>
          <View
            className="flex-row flex-wrap gap-1"
            testID="candidate-targeted-languages"
          >
            {sections.learning.items.map((item) => (
              <View
                className="bg-secondary/10 rounded-full px-2 py-0.5"
                key={item.value}
              >
                <Text className="text-secondary-foreground text-xs">
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {(compatibleLanguages ?? []).length > 0 && (
        <View className="mb-2">
          <Text className="text-muted-foreground mb-1 text-xs font-medium uppercase">
            In common
          </Text>
          <View
            className="flex-row flex-wrap gap-1"
            testID="candidate-compatible-languages"
          >
            {(compatibleLanguages ?? []).map((lang) => (
              <View
                className="rounded-full px-2 py-0.5"
                key={lang}
                style={{ backgroundColor: GOLD }}
              >
                <Text
                  className="text-xs font-semibold"
                  style={{ color: "#2C1810" }}
                >
                  {getLanguageFlag(lang)} {lang}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {sections.topics.items.length > 0 && (
        <View className="mb-3">
          <Text className="text-muted-foreground mb-1 text-xs font-medium uppercase">
            {sections.topics.title}
          </Text>
          <View
            className="flex-row flex-wrap gap-1"
            testID="candidate-conversation-topics"
          >
            {sections.topics.items.map((item) => (
              <View
                className="bg-muted rounded-full px-2 py-0.5"
                key={item.value}
              >
                <Text className="text-muted-foreground text-xs">
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* #124 — Confirmation feedback */}
      {sendRequestMutation.isSuccess && (
        <View
          className="bg-primary/10 mb-2 rounded-xl p-2"
          testID="confirmation-message"
        >
          <Text className="text-primary text-center text-xs">
            Request sent! We'll let you know when they respond.
          </Text>
        </View>
      )}

      {/* #123 — Conflict error */}
      {sendConflictError && (
        <View
          className="bg-danger/10 mb-2 rounded-xl p-2"
          testID="conflict-error-message"
        >
          <Text className="text-danger text-center text-xs">
            {sendConflictError}
          </Text>
        </View>
      )}

      {/* #122 — Send Request quick action */}
      <Button
        isDisabled={
          sendRequestMutation.isPending || sendRequestMutation.isSuccess
        }
        onPress={() => sendRequestMutation.mutate({ receiverId: userId })}
        testID="send-request-button"
        variant="primary"
      >
        {sendRequestMutation.isPending ? (
          <Spinner size="sm" />
        ) : (
          <Button.Label>
            {sendRequestMutation.isSuccess ? "Request Sent" : "Send Request"}
          </Button.Label>
        )}
      </Button>
    </Pressable>
  );
}
