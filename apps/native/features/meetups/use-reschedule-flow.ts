import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Alert } from "react-native";
import { invalidateConfirmedMeetups } from "@/features/meetups/keys";
import {
  timeFromDate,
  validateScheduledAt,
} from "@/features/meetups/meetup-flow";
import { toDate, toIsoDate } from "@/shared/dates";
import { queryClient, trpc } from "@/shared/trpc";

// ── reschedule flow ──────────────────────────────────────────────────────────

export interface UseRescheduleFlowArgs {
  currentScheduledAt: Date | string;
  currentVenueId: string;
  meetupId: string;
  onDismiss: () => void;
}

/**
 * View-model for the reschedule screen. Seeds venue/date/time from the current
 * meetup, owns the proposeReschedule mutation cascade (invalidate confirmed,
 * alert, dismiss), and the validate→guard→submit sequencing.
 */
export function useRescheduleFlow({
  meetupId,
  currentVenueId,
  currentScheduledAt,
  onDismiss,
}: UseRescheduleFlowArgs) {
  const initial = toDate(currentScheduledAt) ?? new Date();
  const [venueId, setVenueId] = useState(currentVenueId);
  const [date, setDate] = useState(toIsoDate(initial));
  const [time, setTime] = useState(timeFromDate(initial));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const venuesQuery = useQuery(trpc.venue.listForPicker.queryOptions());

  const rescheduleMutation = useMutation(
    trpc.meetup.proposeReschedule.mutationOptions({
      onSuccess: () => {
        invalidateConfirmedMeetups(queryClient);
        Alert.alert(
          "Reschedule proposed",
          "Your reschedule request has been sent to your buddy.",
          [{ text: "OK", onPress: onDismiss }]
        );
      },
      onError: (err) => setError(err.message),
    })
  );

  function selectVenue(id: string) {
    setVenueId(id);
  }

  function pickDate(picked: Date) {
    setDate(toIsoDate(picked));
  }

  function pickTime(picked: Date) {
    setTime(timeFromDate(picked));
  }

  function submit() {
    setError(null);
    if (!venueId) {
      setError("Please select a location");
      return;
    }
    const result = validateScheduledAt(date, time);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    rescheduleMutation.mutate({
      meetupId,
      venueId,
      scheduledAt: result.scheduledAt.toISOString(),
    });
  }

  return {
    venues: venuesQuery.data ?? [],
    venuesLoading: venuesQuery.status === "pending",
    venueId,
    selectVenue,
    date,
    pickDate,
    time,
    pickTime,
    showDatePicker,
    setShowDatePicker,
    showTimePicker,
    setShowTimePicker,
    error,
    submit,
    submitting: rescheduleMutation.isPending,
  };
}
