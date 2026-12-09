import { useMutation, useQuery } from "@tanstack/react-query";
import { Spinner } from "heroui-native";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";

import { Container } from "@/components/container";
import { CARD, CARD_BLUE, GOLD } from "@/components/home/tokens";
import type { MeetupFlowMode } from "@/components/meetup-flow-modal";
import { MeetupFlowModal } from "@/components/meetup-flow-modal";
import { colors } from "@/lib/colors";
import { formatDayTime, toDate } from "@/lib/dates";
import type { PillTone } from "@/utils/meetup-card-status";
import { meetupCardStatus } from "@/utils/meetup-card-status";
import { queryClient, trpc } from "@/utils/trpc";

const DARK = "#1A1A1A";
const MUTED = "#8A7570";
const OUTLINE = "#1A1A1A";

const TONE_BG: Record<PillTone, string> = {
  gold: GOLD,
  mint: CARD_BLUE,
  muted: CARD,
  rose: "#F1D9D2",
};

function StatusPill({
  label,
  tone,
  testID,
}: {
  label: string;
  tone: PillTone;
  testID?: string;
}) {
  return (
    <View
      className="rounded-full"
      style={{
        backgroundColor: TONE_BG[tone],
        paddingHorizontal: 12,
        paddingVertical: 5,
      }}
      testID={testID}
    >
      <Text
        className="font-manrope-semi"
        style={{
          fontSize: 10,
          letterSpacing: 1.6,
          color: DARK,
        }}
      >
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

function PrimaryPill({
  label,
  onPress,
  disabled,
  testID,
  flex,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  flex?: boolean;
}) {
  return (
    <Pressable
      className={`items-center justify-center rounded-full ${flex ? "flex-1" : ""}`}
      disabled={disabled}
      onPress={onPress}
      style={{
        height: 46,
        paddingHorizontal: 22,
        backgroundColor: GOLD,
        opacity: disabled ? 0.55 : 1,
      }}
      testID={testID}
    >
      <Text className="font-manrope-bold" style={{ fontSize: 14, color: DARK }}>
        {label}
      </Text>
    </Pressable>
  );
}

function SecondaryPill({
  label,
  onPress,
  disabled,
  testID,
  flex,
  destructive,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  flex?: boolean;
  destructive?: boolean;
}) {
  return (
    <Pressable
      className={`items-center justify-center rounded-full ${flex ? "flex-1" : ""}`}
      disabled={disabled}
      onPress={onPress}
      style={{
        height: 46,
        paddingHorizontal: 22,
        borderWidth: 1.5,
        borderColor: destructive ? colors.destructiveBorder : OUTLINE,
        opacity: disabled ? 0.55 : 1,
      }}
      testID={testID}
    >
      <Text
        className="font-manrope-bold"
        style={{
          fontSize: 14,
          color: destructive ? colors.destructiveText : DARK,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function CardShell({
  children,
  testID,
}: {
  children: React.ReactNode;
  testID?: string;
}) {
  return (
    <View
      className="mb-3 rounded-3xl"
      style={{
        backgroundColor: colors.white,
        padding: 18,
      }}
      testID={testID}
    >
      {children}
    </View>
  );
}

function CardHeader({
  partnerName,
  dateTimeLabel,
  venueName,
  rawDateTime,
  pill,
}: {
  partnerName: string;
  dateTimeLabel: string;
  venueName: string;
  rawDateTime: string;
  pill: React.ReactNode;
}) {
  return (
    <View className="mb-4">
      <View
        className="mb-1.5 flex-row items-start justify-between"
        style={{ gap: 12 }}
      >
        <Text
          className="font-jakarta flex-1"
          style={{ fontSize: 20, color: DARK }}
          testID="meetup-partner"
        >
          With {partnerName}
        </Text>
        {pill}
      </View>
      <View className="flex-row items-center" style={{ gap: 6 }}>
        <Text
          accessibilityLabel={rawDateTime}
          className="font-manrope-semi"
          style={{ fontSize: 13, color: DARK }}
          testID="meetup-datetime"
        >
          {dateTimeLabel}
        </Text>
        <Text className="font-manrope" style={{ fontSize: 13, color: MUTED }}>
          ·
        </Text>
        <Text
          className="font-manrope flex-1"
          numberOfLines={1}
          style={{ fontSize: 13, color: MUTED }}
          testID="meetup-venue"
        >
          {venueName}
        </Text>
      </View>
    </View>
  );
}

export default function ConfirmedMeetupsScreen() {
  const meetupsQuery = useQuery(trpc.meetup.getConfirmed.queryOptions());
  const pendingQuery = useQuery(
    trpc.meetup.list.queryOptions({ status: "pending" })
  );
  const [meetupModal, setMeetupModal] = useState<MeetupFlowMode | null>(null);

  const reportAttendanceMutation = useMutation(
    trpc.meetup.reportAttendance.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries(
          trpc.meetup.getConfirmed.queryOptions()
        );
      },
      onError: (err) => Alert.alert("Error", err.message),
    })
  );

  const cancelMutation = useMutation(
    trpc.meetup.cancelMeetup.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries(
          trpc.meetup.getConfirmed.queryOptions()
        );
        void queryClient.invalidateQueries(
          trpc.meetup.list.queryOptions({ status: "pending" })
        );
        Alert.alert("Meetup cancelled", "The meetup has been cancelled.");
      },
      onError: (err) => Alert.alert("Error", err.message),
    })
  );

  const withdrawMutation = useMutation(
    trpc.meetup.withdrawMeetup.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries(
          trpc.meetup.list.queryOptions({ status: "pending" })
        );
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
            No meetups yet
          </Text>
          <Text
            className="font-manrope text-center"
            style={{ fontSize: 14, color: MUTED, lineHeight: 20 }}
          >
            Propose a meetup to a match to get your coffee book started.
          </Text>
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
