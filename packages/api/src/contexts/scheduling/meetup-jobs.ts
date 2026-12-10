/**
 * Time-based Meetup behaviour (target architecture, Move 4).
 *
 *   MeetupConfirmed / MeetupRescheduled ─▶ meetup.reminder         T − 24 h
 *                                       ─▶ meetup.attendancePrompt T + 2 h
 *                                       ─▶ meetup.closeUnreported  T + 7 d
 *   MeetupProposed / MeetupCounterProposed ─▶ meetup.expireProposal +72 h
 *
 * Jobs are scheduled from outbox SUBSCRIBERS, so a job exists only for a
 * committed change. Nothing cancels a job: each handler re-reads the meetup
 * and goes through a Meetup aggregate transition that returns null when the
 * job is stale (cancelled, withdrawn, answered, or rescheduled to another
 * time — the time jobs are pinned to `scheduledAt`, the proposal expiry to the
 * proposal `round`).
 */
import type {
  Subscriber,
  SubscriberMap,
} from "@sip-and-speak/contracts/events";
import { db } from "@sip-and-speak/db";
import {
  attendanceReport,
  meetup,
  venue,
} from "@sip-and-speak/db/schema/scheduling";
import { and, eq } from "drizzle-orm";
import type { JobHandlers, JobQueue } from "../../jobs/registry";
import { commitAndEmit } from "../../unit-of-work";
import type { DomainEventToEmit, MeetupSnapshot } from "./meetup-aggregate";
import { Meetup } from "./meetup-aggregate";
import { toBuffered } from "./meetup-events";

const HOUR_MS = 60 * 60 * 1000;

/** Product decision pending — proposed value. A pending proposal expires after this. */
export const PROPOSAL_EXPIRY_HOURS = 72;
/** Reminder lead time before a confirmed meetup. */
export const MEETUP_REMINDER_LEAD_HOURS = 24;
/** Attendance prompt delay after the meetup time. */
export const ATTENDANCE_PROMPT_DELAY_HOURS = 2;
/** Product decision pending — proposed value. Undecided meetups close after this. */
export const CLOSE_UNREPORTED_AFTER_DAYS = 7;

/** Schedule the three time jobs of a meetup at `scheduledAt`. */
async function scheduleMeetupTimeJobs(
  jobs: JobQueue,
  meetupId: string,
  scheduledAt: Date,
  now: Date
): Promise<void> {
  const at = scheduledAt.toISOString();
  const key = `${meetupId}@${at}`;
  const payload = { meetupId, scheduledAt: at };
  const remindAt = new Date(
    scheduledAt.getTime() - MEETUP_REMINDER_LEAD_HOURS * HOUR_MS
  );
  // Confirmed less than a day ahead: the reminder would be late — skip it.
  if (remindAt > now) {
    await jobs.send("meetup.reminder", payload, { key, startAfter: remindAt });
  }
  await jobs.send("meetup.attendancePrompt", payload, {
    key,
    startAfter: new Date(
      scheduledAt.getTime() + ATTENDANCE_PROMPT_DELAY_HOURS * HOUR_MS
    ),
  });
  await jobs.send("meetup.closeUnreported", payload, {
    key,
    startAfter: new Date(
      scheduledAt.getTime() + CLOSE_UNREPORTED_AFTER_DAYS * 24 * HOUR_MS
    ),
  });
}

function scheduleProposalExpiry(
  jobs: JobQueue,
  meetupId: string,
  round: number,
  proposedAt: Date
): Promise<void> {
  return jobs.send(
    "meetup.expireProposal",
    { meetupId, round },
    {
      key: `${meetupId}#${round}`,
      startAfter: new Date(
        proposedAt.getTime() + PROPOSAL_EXPIRY_HOURS * HOUR_MS
      ),
    }
  );
}

/**
 * Scheduling's job-scheduling subscribers. Worker role only: they need the
 * pg-boss `JobQueue`, which the composition root passes in.
 */
export function createMeetupJobSubscribers(jobs: JobQueue): SubscriberMap {
  const onConfirmed: Subscriber<"MeetupConfirmed"> = {
    id: "scheduling.scheduleMeetupJobsOnConfirmed",
    event: "MeetupConfirmed",
    handle: (event) =>
      scheduleMeetupTimeJobs(
        jobs,
        event.meetupId,
        event.scheduledAt,
        new Date()
      ),
  };
  const onRescheduled: Subscriber<"MeetupRescheduled"> = {
    id: "scheduling.scheduleMeetupJobsOnRescheduled",
    event: "MeetupRescheduled",
    handle: (event) =>
      scheduleMeetupTimeJobs(
        jobs,
        event.meetupId,
        event.newScheduledAt,
        new Date()
      ),
  };
  const onProposed: Subscriber<"MeetupProposed"> = {
    id: "scheduling.scheduleExpiryOnProposed",
    event: "MeetupProposed",
    handle: (event) =>
      scheduleProposalExpiry(jobs, event.meetupId, 1, event.proposedAt),
  };
  const onCounterProposed: Subscriber<"MeetupCounterProposed"> = {
    id: "scheduling.scheduleExpiryOnCounterProposed",
    event: "MeetupCounterProposed",
    handle: (event) =>
      scheduleProposalExpiry(
        jobs,
        event.meetupId,
        event.round,
        event.counterProposedAt
      ),
  };
  return [onConfirmed, onRescheduled, onProposed, onCounterProposed];
}

async function loadMeetup(meetupId: string): Promise<MeetupSnapshot | null> {
  const [row] = await db
    .select()
    .from(meetup)
    .where(eq(meetup.id, meetupId))
    .limit(1);
  return row ?? null;
}

function loadReports(meetupId: string) {
  return db
    .select({
      studentId: attendanceReport.studentId,
      attended: attendanceReport.attended,
    })
    .from(attendanceReport)
    .where(eq(attendanceReport.meetupId, meetupId));
}

/**
 * Persist a job's status change only while the row is still in `from` — a
 * user action that landed between the load and this write wins, and the job
 * then records no event.
 */
async function applyStatusFrom(
  state: MeetupSnapshot,
  from: MeetupSnapshot["status"],
  decision: { state: MeetupSnapshot; events: DomainEventToEmit[] }
): Promise<void> {
  await commitAndEmit(async (tx) => {
    const updated = await tx
      .update(meetup)
      .set({ status: decision.state.status })
      .where(and(eq(meetup.id, state.id), eq(meetup.status, from)))
      .returning({ id: meetup.id });
    return {
      result: undefined,
      events: updated.length > 0 ? toBuffered(decision.events) : [],
    };
  });
}

export const meetupJobHandlers: Pick<
  JobHandlers,
  | "meetup.attendancePrompt"
  | "meetup.closeUnreported"
  | "meetup.expireProposal"
  | "meetup.reminder"
> = {
  async "meetup.reminder"(payload, { now }) {
    const state = await loadMeetup(payload.meetupId);
    if (!state) {
      return;
    }
    const [venueRow] = await db
      .select({ name: venue.name })
      .from(venue)
      .where(eq(venue.id, state.venueId))
      .limit(1);
    const decision = Meetup.remind(state, {
      jobScheduledAt: new Date(payload.scheduledAt),
      venueName: venueRow?.name ?? "",
      now,
    });
    if (decision) {
      await commitAndEmit(() =>
        Promise.resolve({
          result: undefined,
          events: toBuffered(decision.events),
        })
      );
    }
  },

  async "meetup.attendancePrompt"(payload) {
    const state = await loadMeetup(payload.meetupId);
    if (!state) {
      return;
    }
    const decision = Meetup.promptAttendance(state, {
      jobScheduledAt: new Date(payload.scheduledAt),
      existingReports: await loadReports(state.id),
    });
    if (decision) {
      await commitAndEmit(() =>
        Promise.resolve({
          result: undefined,
          events: toBuffered(decision.events),
        })
      );
    }
  },

  async "meetup.expireProposal"(payload, { now }) {
    const state = await loadMeetup(payload.meetupId);
    if (!state) {
      return;
    }
    const decision = Meetup.expireProposal(state, {
      round: payload.round,
      now,
    });
    if (decision) {
      await applyStatusFrom(state, "pending", decision);
    }
  },

  async "meetup.closeUnreported"(payload, { now }) {
    const state = await loadMeetup(payload.meetupId);
    if (!state) {
      return;
    }
    const decision = Meetup.closeUnreported(state, {
      jobScheduledAt: new Date(payload.scheduledAt),
      existingReports: await loadReports(state.id),
      now,
    });
    if (decision) {
      await applyStatusFrom(state, "confirmed", decision);
    }
  },
};
