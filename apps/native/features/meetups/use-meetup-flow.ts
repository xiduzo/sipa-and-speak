/**
 * Headless meetup-flow view-models — the behaviour behind `MeetupFlowModal`.
 * This file holds the propose flow; `use-respond-flow.ts` and
 * `use-reschedule-flow.ts` hold the respond and reschedule flows.
 *
 * `meetup-flow-modal.tsx` is the presentation: JSX, styling, and the small
 * pieces of UI-only state (which native picker is open). Everything with a bug
 * surface — the tRPC queries that feed the screens, the mutation cascades
 * (which queries get invalidated, which alert fires, whether the modal
 * dismisses or shows the confirmation), the validate→guard→submit sequencing,
 * the positional join between the slot-availability queries and the suggested
 * times, and the counter-propose pre-fill — lives here, behind a small
 * per-flow interface, so it can be driven by `renderHook` without rendering a
 * single `View`.
 *
 * Mirrors the split already made for the pure rules in `@/features/meetups/meetup-flow`
 * (which this consumes) and for `use-notification-tap-handler`: the component
 * owns pixels, the hook owns behaviour. Server stays the source of truth for
 * eligibility, round limits, and real slot availability — these hooks only
 * orchestrate the client calls and the local date/slot math.
 */
import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Alert } from "react-native";
import { invalidateProposalSent } from "@/features/meetups/keys";
import type { SuggestionCard } from "@/features/meetups/meetup-flow";
import {
  buildSuggestions,
  freeSlotsFor,
  validateProposedScheduledAt,
} from "@/features/meetups/meetup-flow";
import { dayBoundsIso, toIsoDate } from "@/shared/dates";
import { queryClient, trpc } from "@/shared/trpc";

// ── propose flow ────────────────────────────────────────────────────────────

export interface UseProposeFlowArgs {
  onDismiss: () => void;
  partnerId: string;
  partnerName: string;
}

/**
 * View-model for the "Plan a sip" screen. Owns venue + per-suggestion slot
 * queries, the custom date/time selection, validation, and the propose
 * mutation cascade (invalidate pending list + matches, alert, dismiss).
 */
export function useProposeFlow({
  partnerId,
  partnerName,
  onDismiss,
}: UseProposeFlowArgs) {
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);
  const [selectedSuggestionIdx, setSelectedSuggestionIdx] = useState<
    number | null
  >(0);
  const [customMode, setCustomMode] = useState(false);
  const [customDate, setCustomDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [customTime, setCustomTime] = useState("");
  const [error, setError] = useState<string | null>(null);

  const suggestions = useMemo(buildSuggestions, []);
  const venuesQuery = useQuery(trpc.venue.listForPicker.queryOptions());
  const slotChecks = useQueries({
    queries: suggestions.map((s) => {
      const bounds = dayBoundsIso(s.date);
      return trpc.meetup.getAvailableSlots.queryOptions(
        {
          partnerId,
          startIso: bounds?.startIso ?? "",
          endIso: bounds?.endIso ?? "",
        },
        { enabled: !!partnerId && !!bounds }
      );
    }),
  });

  const customDateIso = customDate ? toIsoDate(customDate) : "";
  const customBounds = customDateIso ? dayBoundsIso(customDateIso) : null;
  const customSlotsQuery = useQuery(
    trpc.meetup.getAvailableSlots.queryOptions(
      {
        partnerId,
        startIso: customBounds?.startIso ?? "",
        endIso: customBounds?.endIso ?? "",
      },
      { enabled: !!partnerId && !!customBounds }
    )
  );

  const proposeMutation = useMutation(
    trpc.meetup.propose.mutationOptions({
      onSuccess: () => {
        invalidateProposalSent(queryClient);
        Alert.alert(
          "Proposal sent!",
          `Your meetup proposal has been sent to ${partnerName}.`,
          [{ text: "OK", onPress: onDismiss }]
        );
      },
      onError: (err) => setError(err.message),
    })
  );

  const venues = venuesQuery.data ?? [];

  // Suggested-time cards carry their availability so the JSX never has to index
  // `slotChecks` by position (the fragile half of the old inline render).
  const suggestionCards: SuggestionCard[] = suggestions.map((s, idx) => {
    const blocked = slotChecks[idx]?.data ?? [];
    return { ...s, isFree: freeSlotsFor(s.date, blocked).includes(s.time) };
  });

  const customSlotsLoaded = !!(customDateIso && customSlotsQuery.data);
  const customFreeSlots = customDateIso
    ? freeSlotsFor(customDateIso, customSlotsQuery.data ?? [])
    : [];

  function clearError() {
    setError(null);
  }

  function selectVenue(id: string) {
    setSelectedVenueId(id);
  }

  /** Pick a suggested time: leaves custom mode, selects it, clears any error. */
  function selectSuggestion(idx: number) {
    setCustomMode(false);
    setSelectedSuggestionIdx(idx);
    setError(null);
  }

  /** Toggle the "propose another time" custom panel. */
  function toggleCustomMode() {
    setCustomMode((m) => !m);
    setSelectedSuggestionIdx(null);
    setError(null);
  }

  function pickCustomDate(date: Date) {
    setCustomDate(date);
    setError(null);
  }

  function submit() {
    setError(null);
    if (!selectedVenueId) {
      setError("Please pick a venue");
      return;
    }
    const result = validateProposedScheduledAt({
      customMode,
      customDateIso,
      customTime,
      selectedSuggestionIdx,
      suggestions,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    proposeMutation.mutate({
      partnerId,
      venueId: selectedVenueId,
      scheduledAt: result.scheduledAt.toISOString(),
    });
  }

  return {
    partnerName,
    venues,
    venuesLoading: venuesQuery.status === "pending",
    selectedVenueId,
    selectVenue,
    suggestions: suggestionCards,
    selectedSuggestionIdx,
    customMode,
    selectSuggestion,
    toggleCustomMode,
    customDate,
    pickCustomDate,
    showDatePicker,
    setShowDatePicker,
    customSlotsLoaded,
    customFreeSlots,
    customTime,
    setCustomTime,
    clearError,
    error,
    submit,
    submitting: proposeMutation.isPending,
  };
}
