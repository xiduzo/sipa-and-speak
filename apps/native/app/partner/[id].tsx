import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Spinner } from "heroui-native";
import { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { Avatar } from "@/components/avatar";
import { Container } from "@/components/container";
import { FlagUserModal } from "@/components/flag-user-modal";
import { colors } from "@/lib/colors";
import { profileSections } from "@/utils/profile-presentation";
import type { RouterOutputs } from "@/utils/trpc";
import { queryClient, trpc } from "@/utils/trpc";

const GOLD = "#F2C94C";
const BORDER = "#D9C9BC";
const WARM_BROWN = "#2C1810";
const MUTED = "#8A7570";
const CARD_BG = "#EDE5DC";

type PartnerComment = Pick<
  RouterOutputs["profile"]["getCandidateComments"][number],
  "authorName" | "content" | "createdAt"
>;

function PartnerComments({ comments }: { comments: PartnerComment[] }) {
  return (
    <View className="mb-6" testID="comments-section">
      <Text
        className="font-manrope-semi mb-3 text-[11px] tracking-[2px] uppercase"
        style={{ color: MUTED }}
      >
        What others say
      </Text>
      {comments.length === 0 ? (
        <Text
          className="font-manrope text-sm"
          style={{ color: MUTED }}
          testID="comments-empty"
        >
          No reviews yet.
        </Text>
      ) : (
        comments.map((comment) => (
          <View
            className="mb-2 rounded-2xl p-3"
            key={`${comment.createdAt}-${comment.authorName}`}
            style={{
              backgroundColor: CARD_BG,
              borderWidth: 1,
              borderColor: BORDER,
            }}
            testID="comment-item"
          >
            <Text
              className="font-manrope-semi mb-1 text-sm"
              style={{ color: WARM_BROWN }}
            >
              {comment.authorName}
            </Text>
            <Text className="font-manrope text-sm" style={{ color: MUTED }}>
              {comment.content}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

/** "3 sips · 4.5★" — null when there is nothing to show. */
function sipsAndRatingLabel(
  sipCount: number,
  averageRating: number | null
): string | null {
  const parts: string[] = [];
  if (sipCount > 0) {
    parts.push(`${sipCount} ${sipCount === 1 ? "sip" : "sips"}`);
  }
  if (averageRating !== null) {
    parts.push(`${averageRating}★`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

function isNotFoundError(error: unknown): boolean {
  return (
    (error as { data?: { code?: string } } | null)?.data?.code === "NOT_FOUND"
  );
}

export default function PartnerProfileScreen() {
  // matchRequestId present = opened from an incoming request (handled inline on
  // the Matches tab); in that context we suppress the matched-only actions.
  const { id, matchRequestId } = useLocalSearchParams<{
    id: string;
    matchRequestId?: string;
  }>();
  const router = useRouter();

  const [reportVisible, setReportVisible] = useState(false);

  const profileQuery = useQuery(
    trpc.matching.getPartnerProfile.queryOptions({ userId: id })
  );

  const commentsQuery = useQuery(
    trpc.profile.getCandidateComments.queryOptions({ candidateUserId: id })
  );

  // #10 — relationship status drives the footer actions (matched → propose/unmatch).
  // `isMatched` comes from the bidirectional studentMatch record, so it's true
  // for both buddies regardless of who sent the original request.
  const statusQuery = useQuery(
    trpc.matching.getMatchRequestStatus.queryOptions({ candidateUserId: id })
  );

  const unmatchMutation = useMutation(
    trpc.matching.unmatch.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries(
          trpc.matching.getMyMatches.queryOptions({
            includeWithActiveMeetup: true,
          })
        );
        void queryClient.invalidateQueries(
          trpc.matching.getMyMatches.queryOptions()
        );
        void queryClient.invalidateQueries(
          trpc.matching.getMatchRequestStatus.queryOptions({
            candidateUserId: id,
          })
        );
        router.back();
      },
      onError: (e) =>
        Alert.alert(
          "Couldn't unmatch",
          (e as { message?: string }).message ?? "Try again later."
        ),
    })
  );

  useEffect(() => {
    if (profileQuery.error && isNotFoundError(profileQuery.error)) {
      router.back();
    }
  }, [profileQuery.error, router]);

  if (profileQuery.status === "pending") {
    return (
      <Container isScrollable={false}>
        <View className="flex-1 items-center justify-center">
          <Spinner />
        </View>
      </Container>
    );
  }

  if (profileQuery.isError) {
    return (
      <Container isScrollable={false}>
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-foreground text-center text-lg font-semibold">
            This profile is no longer available
          </Text>
          <Text className="text-muted-foreground mt-2 text-center">
            The candidate may have left the platform.
          </Text>
        </View>
      </Container>
    );
  }

  const profile = profileQuery.data;
  const comments = commentsQuery.data ?? [];
  const sections = profileSections(profile);
  const statsLabel = sipsAndRatingLabel(
    profile.sipCount,
    profile.averageRating
  );

  // Show matched-only actions only when actually matched and not in the
  // incoming-request context.
  const isMatched = !matchRequestId && (statusQuery.data?.isMatched ?? false);

  function openPropose() {
    router.push({
      pathname: "/propose-meetup",
      params: { partnerId: id, partnerName: profile.name },
    });
  }

  function confirmUnmatch() {
    Alert.alert(
      "Unmatch?",
      "You'll both be removed from each other's matches and won't be suggested again. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unmatch",
          style: "destructive",
          onPress: () => unmatchMutation.mutate({ partnerId: id }),
        },
      ]
    );
  }

  return (
    <Container isScrollable={false}>
      {/* Custom header */}
      <View className="flex-row items-center justify-between px-5 pt-4 pb-2">
        <TouchableOpacity hitSlop={12} onPress={() => router.back()}>
          <Text className="font-manrope" style={{ color: MUTED, fontSize: 14 }}>
            ← back
          </Text>
        </TouchableOpacity>
        <TouchableOpacity hitSlop={12} onPress={() => setReportVisible(true)}>
          <Text className="font-manrope" style={{ color: MUTED, fontSize: 14 }}>
            ⊏ safety
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 32,
          paddingTop: 8,
        }}
      >
        {/* Avatar */}
        <View className="mb-5 items-center">
          <View
            style={{
              borderWidth: 2,
              borderColor: WARM_BROWN,
              borderRadius: 60,
              padding: 3,
              marginBottom: 16,
            }}
          >
            <Avatar
              color={WARM_BROWN}
              fontSize={40}
              image={profile.image}
              imageTestID="profile-photo"
              name={profile.name}
              placeholderTestID="profile-photo-placeholder"
              single
              size={104}
              tone="#E2C5BD"
            />
          </View>

          {/* Name + age */}
          <Text
            className="font-jakarta"
            style={{ fontSize: 28, color: WARM_BROWN, fontStyle: "italic" }}
            testID="profile-name"
          >
            {typeof profile.age === "number"
              ? `${profile.name}, ${profile.age}`
              : profile.name}
          </Text>

          {/* University */}
          {profile.university ? (
            <Text
              className="font-manrope mt-1"
              style={{ color: MUTED, fontSize: 14 }}
            >
              {profile.university}
            </Text>
          ) : null}

          {/* Sips + rating chip */}
          {statsLabel ? (
            <View
              className="mt-3 rounded-full px-4 py-1.5"
              style={{ backgroundColor: GOLD }}
            >
              <Text
                className="font-manrope-semi text-sm"
                style={{ color: WARM_BROWN }}
              >
                {statsLabel}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Bio card */}
        {profile.bio ? (
          <View
            className="mb-5 rounded-2xl p-4"
            style={{
              backgroundColor: CARD_BG,
              borderWidth: 1.5,
              borderColor: BORDER,
            }}
          >
            <Text
              className="font-manrope"
              style={{
                color: WARM_BROWN,
                fontSize: 15,
                fontStyle: "italic",
                lineHeight: 22,
              }}
            >
              "{profile.bio}"
            </Text>
          </View>
        ) : null}

        {/* Spoken languages */}
        {sections.speaks.items.length > 0 && (
          <View className="mb-4">
            <Text
              className="font-manrope-semi mb-2 text-[11px] tracking-[2px] uppercase"
              style={{ color: MUTED }}
            >
              {sections.speaks.title}
            </Text>
            <View
              className="flex-row flex-wrap gap-2"
              testID="profile-offered-languages"
            >
              {sections.speaks.items.map((item) => (
                <View
                  className="rounded-full px-3 py-1"
                  key={item.value}
                  style={{
                    borderWidth: 1.5,
                    borderColor: GOLD,
                    backgroundColor: colors.highlightBg,
                  }}
                >
                  <Text
                    className="font-manrope-semi text-xs"
                    style={{ color: WARM_BROWN }}
                  >
                    {item.flag} {item.label}
                    {item.detail ? ` · ${item.detail}` : ""}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Learning languages */}
        {sections.learning.items.length > 0 && (
          <View className="mb-4">
            <Text
              className="font-manrope-semi mb-2 text-[11px] tracking-[2px] uppercase"
              style={{ color: MUTED }}
            >
              {sections.learning.title}
            </Text>
            <View
              className="flex-row flex-wrap gap-2"
              testID="profile-targeted-languages"
            >
              {sections.learning.items.map((item) => (
                <View
                  className="rounded-full px-3 py-1"
                  key={item.value}
                  style={{
                    borderWidth: 1.5,
                    borderColor: BORDER,
                    backgroundColor: colors.brandInput,
                  }}
                >
                  <Text
                    className="font-manrope-semi text-xs"
                    style={{ color: MUTED }}
                  >
                    {item.flag} {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Interests */}
        {sections.topics.items.length > 0 && (
          <View className="mb-5">
            <Text
              className="font-manrope-semi mb-2 text-[11px] tracking-[2px] uppercase"
              style={{ color: MUTED }}
            >
              {sections.topics.title}
            </Text>
            <View className="flex-row flex-wrap gap-2" testID="profile-topics">
              {sections.topics.items.map((item) => (
                <View
                  className="rounded-full px-3 py-1.5"
                  key={item.value}
                  style={{
                    borderWidth: 1.5,
                    borderColor: BORDER,
                    backgroundColor: colors.brandInput,
                  }}
                >
                  <Text
                    className="font-manrope text-sm"
                    style={{ color: WARM_BROWN }}
                  >
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <PartnerComments comments={comments} />
      </ScrollView>

      {/* #10 — matched buddies can propose a meet-up or unmatch */}
      {isMatched ? (
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 8,
            borderTopWidth: 1,
            borderTopColor: BORDER,
            gap: 8,
          }}
          testID="matched-actions"
        >
          <Pressable
            onPress={openPropose}
            style={{
              height: 52,
              borderRadius: 26,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: GOLD,
            }}
            testID="propose-meetup-button"
          >
            <Text
              className="font-manrope-bold"
              style={{ color: WARM_BROWN, fontSize: 16 }}
            >
              Propose a meet-up →
            </Text>
          </Pressable>
          <Pressable
            disabled={unmatchMutation.isPending}
            onPress={confirmUnmatch}
            style={{
              alignItems: "center",
              paddingVertical: 10,
              opacity: unmatchMutation.isPending ? 0.5 : 1,
            }}
            testID="unmatch-button"
          >
            <Text
              className="font-manrope text-[13px]"
              style={{
                color: colors.destructiveLink,
                textDecorationLine: "underline",
              }}
            >
              {unmatchMutation.isPending ? "Unmatching…" : "Unmatch"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <FlagUserModal
        onDismiss={() => setReportVisible(false)}
        targetId={id}
        targetName={profile.name}
        visible={reportVisible}
      />
    </Container>
  );
}
