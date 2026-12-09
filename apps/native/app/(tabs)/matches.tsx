import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useRef } from "react";
import type { LayoutChangeEvent } from "react-native";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { Container } from "@/components/container";
import { CARD, GOLD } from "@/components/home/tokens";
import { epochMs } from "@/lib/dates";
import { queryClient, trpc } from "@/utils/trpc";

const DARK = "#1A1A1A";
const MUTED = "#8A7570";
const DIVIDER = "#EFE7DD";
const CREAM_BORDER = "#FAF6F1";

const NEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

interface MatchEntry {
  matchedAt: string;
  matchId: string;
  partnerId: string;
  partnerName: string;
  partnerPhotoUrl: string | null;
}

function MatchAvatar({
  name,
  image,
  isNew,
}: {
  name: string;
  image: string | null;
  isNew?: boolean;
}) {
  const size = 84;
  return (
    <View style={{ width: size, height: size }}>
      <Avatar
        color={DARK}
        fontSize={30}
        image={image}
        letterSpacing={-0.5}
        name={name}
        size={size}
      />
      {isNew ? (
        <View
          accessibilityLabel="new match"
          style={{
            position: "absolute",
            top: 2,
            right: 4,
            width: 14,
            height: 14,
            borderRadius: 7,
            backgroundColor: GOLD,
            borderWidth: 2,
            borderColor: CREAM_BORDER,
          }}
        />
      ) : null}
    </View>
  );
}

function MatchTile({
  match,
  isNew,
  onPress,
}: {
  match: MatchEntry;
  isNew?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={`Open ${match.partnerName}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        width: "33.3333%",
        alignItems: "center",
        paddingHorizontal: 4,
        paddingVertical: 8,
        opacity: pressed ? 0.7 : 1,
      })}
      testID="matched-partner-card"
    >
      <MatchAvatar
        image={match.partnerPhotoUrl}
        isNew={isNew}
        name={match.partnerName}
      />
      <Text
        className="font-jakarta"
        numberOfLines={1}
        style={{ fontSize: 15, color: DARK, marginTop: 10 }}
      >
        {match.partnerName}
      </Text>
    </Pressable>
  );
}

/** Dimmed while a request is in flight, otherwise the usual press feedback. */
function pressOpacity(
  pending: boolean,
  pressed: boolean,
  pressedOpacity: number
): number {
  if (pending) {
    return 0.5;
  }
  return pressed ? pressedOpacity : 1;
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text
      className="font-manrope-semi"
      style={{
        fontSize: 11,
        color: MUTED,
        letterSpacing: 2,
        marginBottom: 14,
      }}
    >
      {children}
    </Text>
  );
}

export default function MatchesScreen() {
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const matchesListY = useRef(0);

  const onMatchesListLayout = (e: LayoutChangeEvent) => {
    matchesListY.current = e.nativeEvent.layout.y;
  };

  const scrollToMatchesList = () => {
    scrollRef.current?.scrollTo({ y: matchesListY.current, animated: true });
  };
  const matchesQuery = useQuery(
    trpc.matching.getMyMatches.queryOptions({ includeWithActiveMeetup: true })
  );
  const incomingRequestsQuery = useQuery(
    trpc.matching.getIncomingRequests.queryOptions()
  );
  const outgoingRequestsQuery = useQuery(
    trpc.matching.getOutgoingRequests.queryOptions()
  );

  const invalidateAll = () => {
    void queryClient.invalidateQueries(
      trpc.matching.getMyMatches.queryOptions({ includeWithActiveMeetup: true })
    );
    void queryClient.invalidateQueries(
      trpc.matching.getMyMatches.queryOptions()
    );
    void queryClient.invalidateQueries(
      trpc.matching.getIncomingRequests.queryOptions()
    );
    void queryClient.invalidateQueries(
      trpc.matching.getOutgoingRequests.queryOptions()
    );
  };

  const acceptMutation = useMutation(
    trpc.matching.acceptMatchRequest.mutationOptions({
      onSuccess: invalidateAll,
    })
  );
  const declineMutation = useMutation(
    trpc.matching.declineMatchRequest.mutationOptions({
      onSuccess: invalidateAll,
    })
  );
  const withdrawMutation = useMutation(
    trpc.matching.withdrawMatchRequest.mutationOptions({
      onSuccess: invalidateAll,
    })
  );

  const matches = (matchesQuery.data ?? []) as MatchEntry[];
  const requests = incomingRequestsQuery.data ?? [];
  const outgoing = outgoingRequestsQuery.data ?? [];

  const now = Date.now();
  const newMatches = matches.filter(
    (m) => now - epochMs(m.matchedAt) < NEW_WINDOW_MS
  );
  const olderMatches = matches.filter(
    (m) => now - epochMs(m.matchedAt) >= NEW_WINDOW_MS
  );

  const isEmpty =
    matches.length === 0 && requests.length === 0 && outgoing.length === 0;

  const openPartner = (partnerId: string) =>
    router.push({ pathname: "/partner/[id]", params: { id: partnerId } });

  return (
    <Container isScrollable={false}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View
          style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 18 }}
        >
          <Text
            className="font-jakarta"
            style={{
              fontSize: 42,
              lineHeight: 46,
              color: DARK,
              letterSpacing: -0.5,
            }}
          >
            Matches
          </Text>
          {!isEmpty && (
            <View
              className="flex-row items-center"
              style={{ gap: 8, marginTop: 4 }}
            >
              <Text
                className="font-manrope"
                style={{ fontSize: 14, color: MUTED }}
              >
                {matches.length} {matches.length === 1 ? "match" : "matches"}
              </Text>
              {newMatches.length > 0 && (
                <>
                  <Text
                    className="font-manrope"
                    style={{ fontSize: 14, color: MUTED }}
                  >
                    ·
                  </Text>
                  <Text
                    className="font-manrope-semi"
                    style={{ fontSize: 14, color: GOLD }}
                  >
                    {newMatches.length} new this week
                  </Text>
                </>
              )}
            </View>
          )}
        </View>

        {/* Invitations you sent — awaiting a reply (#8/#9) */}
        {outgoing.length > 0 && (
          <View style={{ paddingHorizontal: 24, marginBottom: 28 }}>
            <SectionLabel>INVITATIONS SENT</SectionLabel>
            <View style={{ gap: 12 }}>
              {outgoing.map((req) => {
                const pending =
                  withdrawMutation.isPending &&
                  withdrawMutation.variables?.matchRequestId ===
                    req.matchRequestId;
                return (
                  <View
                    key={req.matchRequestId}
                    style={{
                      backgroundColor: CARD,
                      borderRadius: 18,
                      padding: 16,
                    }}
                    testID="outgoing-request-card"
                  >
                    <Pressable
                      onPress={() => openPartner(req.receiverId)}
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        opacity: pressed ? 0.7 : 1,
                      })}
                    >
                      <Avatar
                        color={DARK}
                        fontSize={20}
                        image={req.receiverPhotoUrl}
                        name={req.receiverName}
                        size={52}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          className="font-jakarta"
                          numberOfLines={1}
                          style={{ fontSize: 17, color: DARK }}
                        >
                          {req.receiverName}
                        </Text>
                        <Text
                          className="font-manrope"
                          numberOfLines={1}
                          style={{ fontSize: 13, color: MUTED, marginTop: 2 }}
                        >
                          Waiting for a reply…
                        </Text>
                      </View>
                    </Pressable>

                    <View
                      className="flex-row"
                      style={{ gap: 10, marginTop: 14 }}
                    >
                      <Pressable
                        disabled={pending}
                        onPress={() =>
                          withdrawMutation.mutate({
                            matchRequestId: req.matchRequestId,
                          })
                        }
                        style={({ pressed }) => ({
                          flex: 1,
                          alignItems: "center",
                          justifyContent: "center",
                          height: 40,
                          borderRadius: 20,
                          borderWidth: 1,
                          borderColor: DIVIDER,
                          opacity: pressOpacity(pending, pressed, 0.7),
                        })}
                        testID="withdraw-match-request"
                      >
                        <Text
                          className="font-manrope-semi"
                          style={{ fontSize: 14, color: MUTED }}
                        >
                          {pending ? "Withdrawing…" : "Withdraw"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Invitations received — accept or decline (#9 relabel) */}
        {requests.length > 0 && (
          <View style={{ paddingHorizontal: 24, marginBottom: 28 }}>
            <SectionLabel>INVITATIONS RECEIVED</SectionLabel>
            <View style={{ gap: 12 }}>
              {requests.map((req) => {
                const pending =
                  (acceptMutation.isPending &&
                    acceptMutation.variables?.matchRequestId ===
                      req.matchRequestId) ||
                  (declineMutation.isPending &&
                    declineMutation.variables?.matchRequestId ===
                      req.matchRequestId);
                return (
                  <View
                    key={req.matchRequestId}
                    style={{
                      backgroundColor: CARD,
                      borderRadius: 18,
                      padding: 16,
                    }}
                    testID="incoming-request-card"
                  >
                    <Pressable
                      onPress={() =>
                        router.push(
                          `/partner/${req.requesterId}?matchRequestId=${req.matchRequestId}` as never
                        )
                      }
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        opacity: pressed ? 0.7 : 1,
                      })}
                    >
                      <Avatar
                        color={DARK}
                        fontSize={20}
                        image={req.requesterPhotoUrl}
                        name={req.requesterName}
                        size={52}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          className="font-jakarta"
                          numberOfLines={1}
                          style={{ fontSize: 17, color: DARK }}
                        >
                          {req.requesterName}
                        </Text>
                        {req.requesterOfferedLanguages.length > 0 && (
                          <Text
                            className="font-manrope"
                            numberOfLines={1}
                            style={{ fontSize: 13, color: MUTED, marginTop: 2 }}
                          >
                            Speaks {req.requesterOfferedLanguages.join(", ")}
                            {req.requesterTargetedLanguages.length > 0
                              ? ` · Learning ${req.requesterTargetedLanguages.join(", ")}`
                              : ""}
                          </Text>
                        )}
                      </View>
                    </Pressable>

                    <View
                      className="flex-row"
                      style={{ gap: 10, marginTop: 14 }}
                    >
                      <Pressable
                        disabled={pending}
                        onPress={() =>
                          acceptMutation.mutate({
                            matchRequestId: req.matchRequestId,
                          })
                        }
                        style={({ pressed }) => ({
                          flex: 1,
                          alignItems: "center",
                          justifyContent: "center",
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: GOLD,
                          opacity: pressOpacity(pending, pressed, 0.85),
                        })}
                        testID="accept-match-request"
                      >
                        <Text
                          className="font-manrope-semi"
                          style={{ fontSize: 14, color: DARK }}
                        >
                          Accept
                        </Text>
                      </Pressable>
                      <Pressable
                        disabled={pending}
                        onPress={() =>
                          declineMutation.mutate({
                            matchRequestId: req.matchRequestId,
                          })
                        }
                        style={({ pressed }) => ({
                          flex: 1,
                          alignItems: "center",
                          justifyContent: "center",
                          height: 40,
                          borderRadius: 20,
                          borderWidth: 1,
                          borderColor: DIVIDER,
                          opacity: pressOpacity(pending, pressed, 0.7),
                        })}
                        testID="decline-match-request"
                      >
                        <Text
                          className="font-manrope-semi"
                          style={{ fontSize: 14, color: MUTED }}
                        >
                          Decline
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Matches section — schedule a new moment (#9) */}
        {matches.length > 0 && (
          <View style={{ paddingHorizontal: 24, marginBottom: 20 }}>
            <Pressable
              accessibilityRole="button"
              onPress={scrollToMatchesList}
              style={({ pressed }) => ({
                height: 52,
                borderRadius: 26,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: GOLD,
                opacity: pressed ? 0.85 : 1,
              })}
              testID="schedule-new-moment"
            >
              <Text
                className="font-manrope-bold"
                style={{ fontSize: 15, color: DARK }}
              >
                Schedule a new moment →
              </Text>
            </Pressable>
          </View>
        )}

        {/* Existing matches — open a profile to propose a meet-up.
            The "Schedule a new moment" button above scrolls here. */}
        <View onLayout={onMatchesListLayout}>
          {/* New this week */}
          {newMatches.length > 0 && (
            <View style={{ paddingHorizontal: 20, marginBottom: 24 }}>
              <View style={{ paddingHorizontal: 4 }}>
                <SectionLabel>NEW THIS WEEK</SectionLabel>
              </View>
              <View className="flex-row flex-wrap">
                {newMatches.map((m) => (
                  <MatchTile
                    isNew
                    key={m.matchId}
                    match={m}
                    onPress={() => openPartner(m.partnerId)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Everyone */}
          {olderMatches.length > 0 && (
            <View style={{ paddingHorizontal: 20 }}>
              <View style={{ paddingHorizontal: 4 }}>
                <SectionLabel>
                  {newMatches.length > 0 ? "EVERYONE" : "MY MATCHES"}
                </SectionLabel>
              </View>
              <View className="flex-row flex-wrap">
                {olderMatches.map((m) => (
                  <MatchTile
                    key={m.matchId}
                    match={m}
                    onPress={() => openPartner(m.partnerId)}
                  />
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Empty state */}
        {isEmpty ? (
          <View className="items-center px-8" style={{ paddingTop: 96 }}>
            <View
              className="mb-6 items-center justify-center rounded-full"
              style={{ width: 72, height: 72, backgroundColor: CARD }}
            >
              <Text style={{ fontSize: 32 }}>☕</Text>
            </View>
            <Text
              className="font-jakarta mb-2 text-center"
              style={{ fontSize: 24, color: DARK }}
            >
              No matches yet
            </Text>
            <Text
              className="font-manrope text-center"
              style={{ fontSize: 14, color: MUTED, lineHeight: 20 }}
            >
              Find someone new from the home screen — when you both say hoi,
              they'll show up here.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </Container>
  );
}
