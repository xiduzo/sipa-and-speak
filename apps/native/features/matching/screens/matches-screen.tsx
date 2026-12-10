import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useRef } from "react";
import type { LayoutChangeEvent } from "react-native";
import { Pressable, ScrollView, Text, View } from "react-native";
import { epochMs } from "@/shared/dates";
import { trpc } from "@/shared/trpc";
import { Container } from "@/shared/ui/container";
import { CARD, GOLD } from "@/shared/ui/tokens";
import {
  ReceivedInvitations,
  SentInvitations,
} from "../components/invitations";
import { DARK, MatchTile, MUTED, SectionLabel } from "../components/matches-ui";

const NEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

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

  const matches = matchesQuery.data ?? [];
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
          <SentInvitations openPartner={openPartner} outgoing={outgoing} />
        )}

        {/* Invitations received — accept or decline (#9 relabel) */}
        {requests.length > 0 && <ReceivedInvitations requests={requests} />}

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
