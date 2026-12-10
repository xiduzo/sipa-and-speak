// Pure projection: a confirmed-meetup row → the status pill + reschedule
// affordances its card shows. No React — mirrors
// `components/home/home-state.ts`.

export type PillTone = "gold" | "mint" | "muted" | "rose";

export interface MeetupCardStatusInput {
  hasReported: boolean;
  isPast: boolean;
  myAttendance: boolean | null;
  rescheduleIsFromMe: boolean;
  reschedulePending: boolean;
}

export interface MeetupCardStatus {
  /** Partner proposed a new time — I need to answer. */
  partnerProposedReschedule: boolean;
  pillLabel: string;
  pillTone: PillTone;
  /** My own reschedule is still unanswered — button disabled. */
  rescheduleDisabled: boolean;
  /** Label of the reschedule button (future meetups only). */
  rescheduleLabel: string;
}

function rescheduleLabelFor(m: MeetupCardStatusInput): string {
  if (!m.reschedulePending) {
    return "Reschedule";
  }
  return m.rescheduleIsFromMe ? "Reschedule pending…" : "Answer";
}

export function meetupCardStatus(m: MeetupCardStatusInput): MeetupCardStatus {
  const partnerProposedReschedule =
    m.reschedulePending && !m.rescheduleIsFromMe;

  let pillLabel: string;
  let pillTone: PillTone;
  if (m.isPast && m.hasReported) {
    pillLabel = m.myAttendance ? "Met up" : "Missed";
    pillTone = m.myAttendance ? "mint" : "muted";
  } else if (m.isPast) {
    pillLabel = "Just now";
    pillTone = "mint";
  } else if (partnerProposedReschedule) {
    pillLabel = "New time";
    pillTone = "mint";
  } else if (m.reschedulePending) {
    pillLabel = "Pending";
    pillTone = "muted";
  } else {
    pillLabel = "Confirmed";
    pillTone = "gold";
  }

  const rescheduleLabel = rescheduleLabelFor(m);

  return {
    pillLabel,
    pillTone,
    rescheduleLabel,
    rescheduleDisabled: m.rescheduleIsFromMe && m.reschedulePending,
    partnerProposedReschedule,
  };
}
