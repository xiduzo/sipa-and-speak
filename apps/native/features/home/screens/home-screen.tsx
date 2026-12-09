import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { HeroCarousel } from "@/features/home/components/hero-carousel";
import { HeroConfirmed } from "@/features/home/components/hero-confirmed";
import { HeroMatchFound } from "@/features/home/components/hero-matchfound";
import { HeroNoMeetup } from "@/features/home/components/hero-nomeetup";
import { HeroPost } from "@/features/home/components/hero-post";
import { HeroWaiting } from "@/features/home/components/hero-waiting";
import { SecondaryCard } from "@/features/home/components/secondary-card";
import type { HomeState } from "@/features/home/home-state";
import { resolveHomeState } from "@/features/home/home-state";
import type { MeetupFlowMode } from "@/features/meetups";
import {
  invalidateConfirmedMeetups,
  MeetupFlowModal,
} from "@/features/meetups";
import { ProfileModal } from "@/features/profile";
import { assertNever } from "@/shared/assert-never";
import { queryClient, trpc } from "@/shared/trpc";
import { firstInitial } from "@/shared/ui/avatar-presentation";
import { Container } from "@/shared/ui/container";
import { GOLD } from "@/shared/ui/tokens";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) {
    return "GOEDEMORGEN";
  }
  if (h < 18) {
    return "GOEDEMIDDAG";
  }
  return "GOEDENAVOND";
}

export default function HomeScreen() {
  const router = useRouter();
  const [meetupModal, setMeetupModal] = useState<MeetupFlowMode | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileQuery = useQuery(trpc.profile.getMyProfile.queryOptions());
  const discoverQuery = useQuery(trpc.matching.discover.queryOptions({}));
  const matchesQuery = useQuery(trpc.matching.getMyMatches.queryOptions());
  const confirmedQuery = useQuery(trpc.meetup.getConfirmed.queryOptions());
  const pendingQuery = useQuery(
    trpc.meetup.list.queryOptions({ status: "pending" })
  );

  const name = profileQuery.data?.identity?.name ?? "";
  const initial = firstInitial(name);

  const acceptRescheduleMutation = useMutation(
    trpc.meetup.acceptReschedule.mutationOptions({
      onSuccess: () => {
        invalidateConfirmedMeetups(queryClient);
      },
    })
  );

  const { heros, secondaries } = resolveHomeState({
    confirmed: confirmedQuery.data ?? [],
    pending: (pendingQuery.data ?? []).map((p) => ({
      id: p.id,
      isProposer: p.isProposer,
      partner: p.partner,
      venue: { id: p.venue.id, name: p.venue.name, photoUrl: p.venue.photoUrl },
      scheduledAt: p.scheduledAt,
      createdAt: p.createdAt,
    })),
    matches: matchesQuery.data ?? [],
    discover: discoverQuery.data?.partners ?? [],
  });

  function handleSecondaryPress(state: HomeState) {
    switch (state.kind) {
      case "post":
      case "confirmed":
        router.push("/(tabs)/confirmed-meetups");
        return;
      case "waiting":
        if (state.proposal.isProposer) {
          router.push("/(tabs)/confirmed-meetups");
        } else {
          setMeetupModal({ type: "respond", meetupId: state.proposal.id });
        }
        return;
      case "matchfound":
        setMeetupModal({
          type: "propose",
          partnerId: state.match.partnerId,
          partnerName: state.match.partnerName,
        });
        return;
      case "nomeetup":
        router.push("/match");
        return;
      default:
        assertNever(state);
    }
  }

  function renderHero(hero: HomeState) {
    switch (hero.kind) {
      case "post":
        return (
          <HeroPost
            meetup={hero.meetup}
            onOpenChat={(conversationId) =>
              router.push(`/chat/${conversationId}` as never)
            }
            onOpenLocked={(meetupId) =>
              router.push(`/chat/locked/${meetupId}` as never)
            }
            onReschedule={() =>
              setMeetupModal({
                type: "propose",
                partnerId: hero.meetup.partner.id,
                partnerName: hero.meetup.partner.name,
              })
            }
          />
        );
      case "confirmed":
        return (
          <HeroConfirmed
            meetup={hero.meetup}
            onAcceptReschedule={() =>
              acceptRescheduleMutation.mutate({
                meetupId: hero.meetup.meetupId,
              })
            }
            onReschedule={() =>
              setMeetupModal({
                type: "reschedule",
                meetupId: hero.meetup.meetupId,
                currentVenueId: hero.meetup.venue.id,
                currentScheduledAt: hero.meetup.scheduledAt,
              })
            }
          />
        );
      case "waiting":
        return (
          <HeroWaiting
            onRespond={() =>
              setMeetupModal({ type: "respond", meetupId: hero.proposal.id })
            }
            proposal={hero.proposal}
          />
        );
      case "matchfound":
        return (
          <HeroMatchFound
            match={hero.match}
            onPropose={() =>
              setMeetupModal({
                type: "propose",
                partnerId: hero.match.partnerId,
                partnerName: hero.match.partnerName,
              })
            }
            onViewProfile={() =>
              router.push({
                pathname: "/partner/[id]",
                params: { id: hero.match.partnerId },
              })
            }
          />
        );
      case "nomeetup":
        return (
          <HeroNoMeetup
            matchCount={hero.matchCount}
            onFindPartner={() => router.push("/match")}
            partners={hero.partners}
          />
        );
      default:
        return assertNever(hero);
    }
  }

  return (
    <Container>
      <MeetupFlowModal
        mode={meetupModal}
        onDismiss={() => setMeetupModal(null)}
      />
      <ProfileModal
        onDismiss={() => setProfileOpen(false)}
        visible={profileOpen}
      />
      <View className="flex-1 px-6 pt-4">
        <View className="mb-10 flex-row items-start justify-between">
          <View>
            <Text
              className="font-manrope-semi text-brand-muted-foreground tracking-widest"
              style={{ fontSize: 12 }}
            >
              {greeting()}
            </Text>
            <Text
              className="text-brand-foreground font-jakarta"
              style={{ fontSize: 24, marginTop: 2 }}
            >
              {name || "Welcome"}
            </Text>
          </View>
          <Pressable
            className="items-center justify-center rounded-full"
            onPress={() => setProfileOpen(true)}
            style={{ width: 44, height: 44, backgroundColor: GOLD }}
            testID="profile-avatar"
          >
            {profileQuery.data?.identity?.image ? (
              <Image
                source={{ uri: profileQuery.data.identity.image }}
                style={{ width: 44, height: 44, borderRadius: 22 }}
              />
            ) : (
              <Text className="font-manrope-bold" style={{ fontSize: 16 }}>
                {initial}
              </Text>
            )}
          </Pressable>
        </View>

        <HeroCarousel heros={heros} renderHero={renderHero} />

        {secondaries.length > 0 && (
          <View className="mt-8">
            <Text
              className="font-manrope-semi text-brand-muted-foreground tracking-widest"
              style={{ fontSize: 12 }}
            >
              ALSO FOR YOU
            </Text>
            <View className="mt-3" style={{ gap: 12 }}>
              {Array.from({ length: Math.ceil(secondaries.length / 2) }).map(
                (_, rowIndex) => {
                  const rowCards = secondaries.slice(
                    rowIndex * 2,
                    rowIndex * 2 + 2
                  );
                  return (
                    <View
                      className="flex-row"
                      key={rowCards.map((s) => s.kind).join("+")}
                      style={{ gap: 12 }}
                    >
                      {rowCards.map((s) => (
                        <SecondaryCard
                          key={s.kind}
                          onPress={() => handleSecondaryPress(s)}
                          state={s}
                        />
                      ))}
                      {rowCards.length === 1 && <View style={{ flex: 1 }} />}
                    </View>
                  );
                }
              )}
            </View>
          </View>
        )}
      </View>
    </Container>
  );
}
