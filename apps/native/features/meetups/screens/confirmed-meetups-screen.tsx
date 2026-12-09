import { useMutation, useQuery } from "@tanstack/react-query";
import { Spinner } from "heroui-native";
import { useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import type { MeetupFlowMode } from "@/features/meetups/components/meetup-flow-modal";
import { MeetupFlowModal } from "@/features/meetups/components/meetup-flow-modal";
import {
  invalidateConfirmedMeetups,
  invalidateMeetupLists,
  invalidatePendingMeetups,
} from "@/features/meetups/keys";
import { meetupCardStatus } from "@/features/meetups/meetup-card-status";
import { formatDayTime, toDate } from "@/shared/dates";
import { queryClient, trpc } from "@/shared/trpc";
import { Container } from "@/shared/ui/container";
import { GOLD } from "@/shared/ui/tokens";
import {
  CardHeader,
  CardShell,
  DARK,
  MUTED,
  PrimaryPill,
  SecondaryPill,
  StatusPill,
} from "../components/meetup-card-parts";
import { NoMeetupsState } from "../components/no-meetups-state";

export default function ConfirmedMeetupsScreen() {
  const meetupsQuery = useQuery(trpc.meetup.getConfirmed.queryOptions());
  const pendingQuery = useQuery(
    trpc.meetup.list.queryOptions({ status: "pending" })
  );
  const [meetupModal, setMeetupModal] = useState<MeetupFlowMode | null>(null);

  const reportAttendanceMutation = useMutation(
    trpc.meetup.reportAttendance.mutationOptions({
      onSuccess: () => {
        invalidateConfirmedMeetups(queryClient);
      },
      onError: (err) => Alert.alert("Error", err.message),
    })
  );

  const cancelMutation = useMutation(
    trpc.meetup.cancelMeetup.mutationOptions({
      onSuccess: () => {
        invalidateMeetupLists(queryClient);
        Alert.alert("Meetup cancelled", "The meetup has been cancelled.");
      },
      onError: (err) => Alert.alert("Error", err.message),
    })
  );

  const withdrawMutation = useMutation(
    trpc.meetup.withdrawMeetup.mutationOptions({
      onSuccess: () => {
        invalidatePendingMeetups(queryClient);
        Alert.alert("Proposal withdrawn", "Your proposal has been withdrawn.");
      },
      onError: (err) => Alert.alert("Error", err.message),
    })
  );

  if (meetupsQuery.status === "pending" || pendingQuery.status === "pending") {
    return (
      <Container isScrollable={false}>
        <View className="flex-1 items-center justify-center">
          <Spinner />
        </View>
      </Container>
    );
  }

  const meetups = meetupsQuery.data ?? [];
  const pending = pendingQuery.data ?? [];

  if (
    meetups.length === 0 &&
    pending.length === 0 &&
    !meetupsQuery.isFetching &&
    !pendingQuery.isFetching
  ) {
    return (
      <Container isScrollable={false}>
        <View
          className="flex-1 items-center justify-center px-8"
          testID="no-meetups-state"
        >
          <NoMeetupsState />
        </View>
      </Container>
    );
  }

  function handleCancel(meetupId: string) {
    Alert.alert(
      "Cancel meetup",
      "Are you sure you want to cancel this meetup?",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: "Cancel meetup",
          style: "destructive",
          onPress: () => cancelMutation.mutate({ meetupId }),
        },
      ]
    );
  }

  function handleWithdraw(meetupId: string) {
    Alert.alert(
      "Withdraw proposal",
      "Are you sure you want to withdraw this proposal?",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: "Withdraw",
          style: "destructive",
          onPress: () => withdrawMutation.mutate({ meetupId }),
        },
      ]
    );
  }

  const scheduledCount = meetups.length;
  const pendingCount = pending.length;

  return (
    <Container isScrollable={false}>
      <MeetupFlowModal
        mode={meetupModal}
        onDismiss={() => setMeetupModal(null)}
      />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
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
            Meetups
          </Text>
          <View
            className="flex-row items-center"
            style={{ gap: 8, marginTop: 4 }}
          >
            <Text
              className="font-manrope"
              style={{ fontSize: 14, color: MUTED }}
            >
              {scheduledCount} scheduled
            </Text>
            {pendingCount > 0 && (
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
                  {pendingCount} pending
                </Text>
              </>
            )}
          </View>
        </View>

        {/* Pending proposals */}
        {pending.length > 0 && (
          <View
            style={{ paddingHorizontal: 20, marginBottom: 24 }}
            testID="pending-proposals-section"
          >
            <Text
              className="font-manrope-semi text-brand-muted-foreground mb-3 tracking-widest"
              style={{
                fontSize: 11,
                letterSpacing: 2,
                color: MUTED,
                paddingHorizontal: 4,
              }}
            >
              PENDING
            </Text>

            {pending.map((p) => {
              const isOutgoing = p.isProposer;

              return (
                <CardShell key={p.id} testID="pending-proposal-card">
                  <CardHeader
                    dateTimeLabel={formatDayTime(p.scheduledAt)}
                    partnerName={p.partner.name}
                    pill={
                      <StatusPill
                        label={isOutgoing ? "Waiting" : "Their turn"}
                        tone={isOutgoing ? "muted" : "mint"}
                      />
                    }
                    rawDateTime={toDate(p.scheduledAt)?.toISOString() ?? ""}
                    venueName={p.venue.name}
                  />

                  {isOutgoing ? (
                    <>
                      <Text
                        className="font-manrope text-center"
                        style={{
                          fontSize: 12,
                          color: MUTED,
                          fontStyle: "italic",
                          marginBottom: 12,
                        }}
                        testID="awaiting-response-label"
                      >
                        Awaiting response from {p.partner.name}
                      </Text>
                      <SecondaryPill
                        destructive
                        disabled={withdrawMutation.isPending}
                        label="Withdraw"
                        onPress={() => handleWithdraw(p.id)}
                        testID="withdraw-proposal-btn"
                      />
                    </>
                  ) : (
                    <PrimaryPill
                      label="Respond  →"
                      onPress={() =>
                        setMeetupModal({ type: "respond", meetupId: p.id })
                      }
                      testID="respond-to-proposal-btn"
                    />
                  )}
                </CardShell>
              );
            })}
          </View>
        )}

        {/* Confirmed meetups */}
        {meetups.length > 0 && (
          <View style={{ paddingHorizontal: 20 }}>
            <Text
              className="font-manrope-semi text-brand-muted-foreground mb-3 tracking-widest"
              style={{
                fontSize: 11,
                letterSpacing: 2,
                color: MUTED,
                paddingHorizontal: 4,
              }}
            >
              SCHEDULED
            </Text>

            {meetups.map((m) => {
              const status = meetupCardStatus(m);

              return (
                <CardShell key={m.meetupId} testID="meetup-card">
                  <CardHeader
                    dateTimeLabel={formatDayTime(m.scheduledAt)}
                    partnerName={m.partner.name}
                    pill={
                      <StatusPill
                        label={status.pillLabel}
                        tone={status.pillTone}
                      />
                    }
                    rawDateTime={toDate(m.scheduledAt)?.toISOString() ?? ""}
                    venueName={m.venue.name}
                  />

                  {/* Future meetup actions */}
                  {!m.isPast && (
                    <View className="flex-row" style={{ gap: 10 }}>
                      <PrimaryPill
                        disabled={status.rescheduleDisabled}
                        flex
                        label={status.rescheduleLabel}
                        onPress={() =>
                          setMeetupModal({
                            type: "reschedule",
                            meetupId: m.meetupId,
                            currentVenueId: m.venue.id,
                            currentScheduledAt: m.scheduledAt,
                          })
                        }
                        testID="reschedule-meetup-btn"
                      />
                      <SecondaryPill
                        destructive
                        disabled={cancelMutation.isPending}
                        flex
                        label="Cancel"
                        onPress={() => handleCancel(m.meetupId)}
                        testID="cancel-meetup-btn"
                      />
                    </View>
                  )}

                  {/* Past — attendance prompt */}
                  {m.isPast && !m.hasReported && (
                    <View testID="attendance-prompt">
                      <Text
                        className="font-manrope-semi mb-3"
                        style={{ fontSize: 13, color: DARK }}
                        testID="meetup-past-label"
                      >
                        Did your meetup take place?
                      </Text>
                      <View className="flex-row" style={{ gap: 10 }}>
                        <PrimaryPill
                          disabled={reportAttendanceMutation.isPending}
                          flex
                          label="We met up"
                          onPress={() =>
                            reportAttendanceMutation.mutate(
                              { meetupId: m.meetupId, attended: true },
                              {
                                onSuccess: () =>
                                  Alert.alert(
                                    "Thanks!",
                                    `You reported attending this meetup — wait for ${m.partner.name} to respond.`
                                  ),
                              }
                            )
                          }
                          testID="attendance-yes-btn"
                        />
                        <SecondaryPill
                          disabled={reportAttendanceMutation.isPending}
                          flex
                          label="We didn't"
                          onPress={() =>
                            reportAttendanceMutation.mutate(
                              { meetupId: m.meetupId, attended: false },
                              {
                                onSuccess: () =>
                                  Alert.alert(
                                    "No worries",
                                    `Want to set up another moment with ${m.partner.name}?`,
                                    [
                                      { text: "Not now", style: "cancel" },
                                      {
                                        text: "Propose again",
                                        onPress: () =>
                                          setMeetupModal({
                                            type: "propose",
                                            partnerId: m.partner.id,
                                            partnerName: m.partner.name,
                                          }),
                                      },
                                    ]
                                  ),
                              }
                            )
                          }
                          testID="attendance-no-btn"
                        />
                      </View>
                    </View>
                  )}

                  {/* Past — already reported */}
                  {m.isPast && m.hasReported ? (
                    <Text
                      className="font-manrope"
                      style={{ fontSize: 12, color: MUTED }}
                      testID="attendance-reported-label"
                    >
                      {m.myAttendance
                        ? "You reported attending this meetup"
                        : "You reported not attending this meetup"}
                    </Text>
                  ) : null}
                </CardShell>
              );
            })}
          </View>
        )}
      </ScrollView>
    </Container>
  );
}
