import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Alert } from "react-native";
import { invalidateProposalAnswered } from "@/features/meetups/keys";
import {
  freeSlotsFor,
  timeFromDate,
  validateScheduledAt,
} from "@/features/meetups/meetup-flow";
import { dayBoundsIso, toDate, toIsoDate } from "@/shared/dates";
import { queryClient, trpc } from "@/shared/trpc";

// ── respond / counter-propose flow ──────────────────────────────────────────

export interface UseRespondFlowArgs {
  meetupId?: string;
  onDismiss: () => void;
}

/**
 * View-model for the incoming-proposal screen and its counter-propose sub-flow.
 * Owns the proposal + venue + slot queries, the three mutations
 * (accept/counter/decline) with their distinct cascades — including decline's
 * branch on `canCounterPropose` and accept's confirmation-vs-dismiss branch —
 * and the counter pre-fill from the live proposal.
 */
export function useRespondFlow({
  meetupId: meetupIdProp,
  onDismiss,
}: UseRespondFlowArgs) {
  const [counterMode, setCounterMode] = useState(false);
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    venueName: string;
    scheduledAt: Date | string;
  } | null>(null);

  const proposalQuery = useQuery(trpc.meetup.getPendingIncoming.queryOptions());
  const venuesQuery = useQuery(trpc.venue.listForPicker.queryOptions());
  const counterBounds = date ? dayBoundsIso(date) : null;
  const slotsQuery = useQuery(
    trpc.meetup.getAvailableSlots.queryOptions(
      {
        partnerId: proposalQuery.data?.proposer.id ?? "",
        startIso: counterBounds?.startIso ?? "",
        endIso: counterBounds?.endIso ?? "",
      },
      { enabled: !!proposalQuery.data?.proposer.id && !!counterBounds }
    )
  );

  const proposal = proposalQuery.data;
  const activeMeetupId = meetupIdProp ?? proposal?.meetupId;

  const acceptMutation = useMutation(
    trpc.meetup.acceptProposal.mutationOptions({
      onSuccess: () => {
        invalidateProposalAnswered(queryClient);
        if (proposal) {
          setConfirmed({
            venueName: proposal.venue.name,
            scheduledAt: proposal.scheduledAt,
          });
        } else {
          onDismiss();
        }
      },
      onError: (err) => setError(err.message),
    })
  );

  const counterMutation = useMutation(
    trpc.meetup.counterPropose.mutationOptions({
      onSuccess: () => {
        Alert.alert(
          "Counter-proposal sent!",
          "Your counter-proposal has been sent."
        );
        invalidateProposalAnswered(queryClient);
        onDismiss();
      },
      onError: (err) => setError(err.message),
    })
  );

  const declineMutation = useMutation(
    trpc.meetup.declineProposal.mutationOptions({
      onSuccess: () => {
        invalidateProposalAnswered(queryClient);
        if (proposal?.canCounterPropose) {
          Alert.alert("Proposal declined", "The proposal has been declined.");
          onDismiss();
        } else {
          Alert.alert(
            "No match found",
            "Oops, you couldn't find a suitable timeslot to meet. You can try to propose a meeting again.",
            [{ text: "OK", onPress: onDismiss }]
          );
        }
      },
      onError: (err) => setError(err.message),
    })
  );

  const isPending =
    acceptMutation.isPending ||
    counterMutation.isPending ||
    declineMutation.isPending;

  const proposalScheduled = proposal ? toDate(proposal.scheduledAt) : null;
  const counterFreeSlots = date
    ? freeSlotsFor(date, slotsQuery.data ?? [])
    : [];
  const counterSlotsLoaded = !!(date && slotsQuery.data);

  function dismissConfirmed() {
    setConfirmed(null);
    onDismiss();
  }

  function selectVenue(id: string) {
    setSelectedVenueId(id);
  }

  function pickCounterDate(picked: Date) {
    setDate(toIsoDate(picked));
    setError(null);
  }

  /** Enter the counter-propose panel, pre-filled from the live proposal. */
  function startCounter() {
    if (!proposal) {
      return;
    }
    const at = proposalScheduled ?? new Date();
    setSelectedVenueId(proposal.venue.id);
    setDate(toIsoDate(at));
    setTime(timeFromDate(at));
    setCounterMode(true);
  }

  function exitCounter() {
    setCounterMode(false);
    setError(null);
    setShowDatePicker(false);
  }

  function accept() {
    setError(null);
    if (!activeMeetupId) {
      return;
    }
    acceptMutation.mutate({ meetupId: activeMeetupId });
  }

  function decline() {
    setError(null);
    if (!activeMeetupId) {
      return;
    }
    Alert.alert(
      "Decline proposal",
      "Are you sure you want to decline this meetup proposal?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Decline",
          style: "destructive",
          onPress: () => declineMutation.mutate({ meetupId: activeMeetupId }),
        },
      ]
    );
  }

  function submitCounter() {
    setError(null);
    if (!activeMeetupId) {
      return;
    }
    if (!selectedVenueId) {
      setError("Please select a location");
      return;
    }
    const result = validateScheduledAt(date, time);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    counterMutation.mutate({
      meetupId: activeMeetupId,
      venueId: selectedVenueId,
      scheduledAt: result.scheduledAt.toISOString(),
    });
  }

  return {
    isLoading: proposalQuery.status === "pending",
    proposal,
    hasProposal: !!proposal && !!activeMeetupId,
    proposalScheduled,
    confirmed,
    dismissConfirmed,
    counterMode,
    startCounter,
    exitCounter,
    venues: venuesQuery.data ?? [],
    venuesLoading: venuesQuery.status === "pending",
    selectedVenueId,
    selectVenue,
    date,
    time,
    setTime,
    pickCounterDate,
    showDatePicker,
    setShowDatePicker,
    counterFreeSlots,
    counterSlotsLoaded,
    error,
    isPending,
    accepting: acceptMutation.isPending,
    countering: counterMutation.isPending,
    declining: declineMutation.isPending,
    accept,
    decline,
    submitCounter,
  };
}
