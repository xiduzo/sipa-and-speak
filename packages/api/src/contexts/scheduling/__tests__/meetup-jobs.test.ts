/**
 * Time-based Meetup behaviour (Move 4): the aggregate's time transitions, the
 * subscribers that schedule jobs, and the job handlers against pg-mem.
 */
import "../../../__test-support__/harness";

import { beforeEach, describe, expect, it } from "bun:test";
import { db } from "@sip-and-speak/db";
import { user } from "@sip-and-speak/db/schema/auth";
import {
  attendanceReport,
  meetup,
  venue,
} from "@sip-and-speak/db/schema/scheduling";
import { eq } from "drizzle-orm";
import { captureEvents, resetDb } from "../../../__test-support__/harness";
import { InMemoryJobQueue } from "../../../jobs/in-memory";
import { must } from "../../../lib/must";
import type { MeetupSnapshot } from "../meetup-aggregate";
import { Meetup } from "../meetup-aggregate";
import {
  CLOSE_UNREPORTED_AFTER_DAYS,
  createMeetupJobSubscribers,
  meetupJobHandlers,
  PROPOSAL_EXPIRY_HOURS,
} from "../meetup-jobs";

const HOUR = 60 * 60 * 1000;
const T = new Date("2030-06-10T16:00:00Z");
const A = "job-A";
const B = "job-B";

const ctxAt = (now: Date) => ({ jobId: "job-1", now });

function confirmed(overrides: Partial<MeetupSnapshot> = {}): MeetupSnapshot {
  return {
    id: "m-1",
    proposerId: A,
    receiverId: B,
    venueId: "v-1",
    scheduledAt: T,
    status: "confirmed",
    round: 1,
    rescheduleProposerId: null,
    rescheduleVenueId: null,
    rescheduleScheduledAt: null,
    ...overrides,
  };
}

describe("Meetup aggregate — time transitions", () => {
  it("remind: only a confirmed meetup still at the job's time", () => {
    const now = new Date(T.getTime() - 24 * HOUR);
    const args = { jobScheduledAt: T, venueName: "Atlas", now };
    expect(Meetup.remind(confirmed(), args)?.events[0]?.name).toBe(
      "MeetupReminderDue"
    );
    expect(Meetup.remind(confirmed({ status: "cancelled" }), args)).toBeNull();
    expect(
      Meetup.remind(
        confirmed({ scheduledAt: new Date(T.getTime() + HOUR) }),
        args
      )
    ).toBeNull();
    expect(
      Meetup.remind(confirmed(), { ...args, now: new Date(T.getTime() + 1) })
    ).toBeNull();
  });

  it("promptAttendance: only the students who have not reported", () => {
    const decision = Meetup.promptAttendance(confirmed(), {
      jobScheduledAt: T,
      existingReports: [{ studentId: A, attended: true }],
    });
    expect(decision?.events[0]?.payload.studentIds).toEqual([B]);
    expect(
      Meetup.promptAttendance(confirmed({ status: "completed" }), {
        jobScheduledAt: T,
        existingReports: [],
      })
    ).toBeNull();
  });

  it("expireProposal: a pending proposal of the same round only", () => {
    const pending = confirmed({ status: "pending", round: 2 });
    const now = new Date();
    expect(
      Meetup.expireProposal(pending, { round: 2, now })?.state.status
    ).toBe("cancelled");
    expect(Meetup.expireProposal(pending, { round: 1, now })).toBeNull();
    expect(Meetup.expireProposal(confirmed(), { round: 1, now })).toBeNull();
  });

  it("closeUnreported: confirmed and past → not_attended", () => {
    const now = new Date(T.getTime() + 7 * 24 * HOUR);
    const decision = Meetup.closeUnreported(confirmed(), {
      jobScheduledAt: T,
      existingReports: [{ studentId: A, attended: true }],
      now,
    });
    expect(decision?.state.status).toBe("not_attended");
    expect(decision?.events[0]?.payload.reportCount).toBe(1);
    expect(
      Meetup.closeUnreported(confirmed(), {
        jobScheduledAt: T,
        existingReports: [],
        now: new Date(T.getTime() - 1),
      })
    ).toBeNull();
  });
});

describe("meetup job subscribers", () => {
  const confirmedEvent = (scheduledAt: Date) => ({
    meetupId: "m-1",
    proposerId: A,
    receiverId: B,
    venueName: "Atlas",
    scheduledAt,
    date: "2030-06-10",
    time: "18:00",
    confirmedAt: new Date(),
  });
  /** A subscriber by id; the payload each test passes matches its event. */
  const subscriber = (jobs: InMemoryJobQueue, id: string) =>
    must(
      createMeetupJobSubscribers(jobs).find((s) => s.id === id),
      `subscriber ${id}`
    ) as unknown as {
      handle: (payload: unknown, ctx: { eventId: string }) => Promise<void>;
    };

  it("MeetupConfirmed schedules reminder, prompt and close-out at the meetup time", async () => {
    const jobs = new InMemoryJobQueue();
    const onConfirmed = subscriber(
      jobs,
      "scheduling.scheduleMeetupJobsOnConfirmed"
    );
    const far = new Date(Date.now() + 10 * 24 * HOUR);

    await onConfirmed.handle(confirmedEvent(far), { eventId: "e1" });
    // A relay retry sends the same jobs again: they collapse.
    await onConfirmed.handle(confirmedEvent(far), { eventId: "e1" });

    expect(jobs.sent.map((j) => [j.name, j.startAfter?.getTime()])).toEqual([
      ["meetup.reminder", far.getTime() - 24 * HOUR],
      ["meetup.attendancePrompt", far.getTime() + 2 * HOUR],
      [
        "meetup.closeUnreported",
        far.getTime() + CLOSE_UNREPORTED_AFTER_DAYS * 24 * HOUR,
      ],
    ]);
    expect(jobs.named("meetup.reminder")[0]?.payload).toEqual({
      meetupId: "m-1",
      scheduledAt: far.toISOString(),
    });
  });

  it("skips the reminder when the meetup is less than 24 h away", async () => {
    const jobs = new InMemoryJobQueue();
    const soon = new Date(Date.now() + 3 * HOUR);
    await subscriber(jobs, "scheduling.scheduleMeetupJobsOnConfirmed").handle(
      confirmedEvent(soon),
      { eventId: "e1" }
    );
    expect(jobs.sent.map((j) => j.name)).toEqual([
      "meetup.attendancePrompt",
      "meetup.closeUnreported",
    ]);
  });

  it("MeetupRescheduled schedules a new set pinned to the new time", async () => {
    const jobs = new InMemoryJobQueue();
    const first = new Date(Date.now() + 5 * 24 * HOUR);
    const second = new Date(Date.now() + 6 * 24 * HOUR);
    await subscriber(jobs, "scheduling.scheduleMeetupJobsOnConfirmed").handle(
      confirmedEvent(first),
      { eventId: "e1" }
    );
    await subscriber(jobs, "scheduling.scheduleMeetupJobsOnRescheduled").handle(
      {
        meetupId: "m-1",
        proposerId: A,
        receiverId: B,
        venueName: "Atlas",
        newScheduledAt: second,
        newDate: "x",
        newTime: "y",
        rescheduledAt: new Date(),
      },
      { eventId: "e2" }
    );
    expect(
      jobs.named("meetup.reminder").map((j) => j.payload.scheduledAt)
    ).toEqual([first.toISOString(), second.toISOString()]);
  });

  it("proposals and counter-proposals schedule an expiry per round", async () => {
    const jobs = new InMemoryJobQueue();
    const at = new Date("2030-01-01T10:00:00Z");
    await subscriber(jobs, "scheduling.scheduleExpiryOnProposed").handle(
      {
        meetupId: "m-1",
        proposerId: A,
        receiverId: B,
        venueName: "Atlas",
        scheduledAt: T,
        date: "d",
        time: "t",
        proposedAt: at,
      },
      { eventId: "e1" }
    );
    await subscriber(jobs, "scheduling.scheduleExpiryOnCounterProposed").handle(
      {
        meetupId: "m-1",
        newProposerId: B,
        newReceiverId: A,
        venueName: "Atlas",
        scheduledAt: T,
        date: "d",
        time: "t",
        round: 2,
        counterProposedAt: at,
      },
      { eventId: "e2" }
    );
    expect(
      jobs
        .named("meetup.expireProposal")
        .map((j) => [j.payload.round, j.startAfter?.getTime()])
    ).toEqual([
      [1, at.getTime() + PROPOSAL_EXPIRY_HOURS * HOUR],
      [2, at.getTime() + PROPOSAL_EXPIRY_HOURS * HOUR],
    ]);
  });
});

describe("meetup job handlers (pg-mem)", () => {
  let meetupId: string;

  beforeEach(async () => {
    resetDb();
    await db.insert(user).values([
      { id: A, name: "Ann", email: "ann@example.com" },
      { id: B, name: "Ben", email: "ben@example.com" },
    ]);
    const [v] = await db
      .insert(venue)
      .values({ name: "Atlas", latitude: 51.4, longitude: 5.4 })
      .returning();
    const [m] = await db
      .insert(meetup)
      .values({
        proposerId: A,
        receiverId: B,
        venueId: must(v).id,
        scheduledAt: T,
        status: "confirmed",
      })
      .returning();
    meetupId = must(m).id;
  });

  const status = async () =>
    must(
      (
        await db
          .select({ status: meetup.status })
          .from(meetup)
          .where(eq(meetup.id, meetupId))
      )[0]
    ).status;

  it("reminder records MeetupReminderDue with display date and time", async () => {
    const capture = captureEvents();
    await meetupJobHandlers["meetup.reminder"](
      { meetupId, scheduledAt: T.toISOString() },
      ctxAt(new Date(T.getTime() - 24 * HOUR))
    );
    expect(capture.events).toHaveLength(1);
    expect(capture.events[0]?.payload).toMatchObject({
      meetupId,
      studentAId: A,
      studentBId: B,
      venueName: "Atlas",
      date: "2030-06-10",
      time: "18:00",
    });
  });

  it("a reminder for an old time (rescheduled since) does nothing", async () => {
    const capture = captureEvents();
    await meetupJobHandlers["meetup.reminder"](
      { meetupId, scheduledAt: new Date(T.getTime() - HOUR).toISOString() },
      ctxAt(new Date(T.getTime() - 25 * HOUR))
    );
    expect(capture.events).toHaveLength(0);
  });

  it("attendance prompt addresses the student who has not reported", async () => {
    await db
      .insert(attendanceReport)
      .values({ meetupId, studentId: A, attended: true });
    const capture = captureEvents();
    await meetupJobHandlers["meetup.attendancePrompt"](
      { meetupId, scheduledAt: T.toISOString() },
      ctxAt(new Date(T.getTime() + 2 * HOUR))
    );
    expect(capture.events.map((e) => e.name)).toEqual(["AttendancePromptDue"]);
    expect(capture.events[0]?.payload).toMatchObject({ studentIds: [B] });
  });

  it("close-out marks an undecided meetup not_attended, once", async () => {
    const capture = captureEvents();
    const run = () =>
      meetupJobHandlers["meetup.closeUnreported"](
        { meetupId, scheduledAt: T.toISOString() },
        ctxAt(new Date(T.getTime() + 7 * 24 * HOUR))
      );
    await run();
    await run();
    expect(await status()).toBe("not_attended");
    expect(capture.events.map((e) => e.name)).toEqual([
      "MeetupClosedUnreported",
    ]);
  });

  it("expiry closes a still-pending proposal of the same round", async () => {
    await db
      .update(meetup)
      .set({ status: "pending" })
      .where(eq(meetup.id, meetupId));
    const capture = captureEvents();
    await meetupJobHandlers["meetup.expireProposal"](
      { meetupId, round: 2 },
      ctxAt(new Date())
    );
    expect(await status()).toBe("pending");
    await meetupJobHandlers["meetup.expireProposal"](
      { meetupId, round: 1 },
      ctxAt(new Date())
    );
    expect(await status()).toBe("cancelled");
    expect(capture.events.map((e) => e.name)).toEqual(["MeetupExpired"]);
    expect(capture.events[0]?.payload).toMatchObject({ proposerId: A });
  });

  it("an answered proposal does not expire", async () => {
    const capture = captureEvents();
    await meetupJobHandlers["meetup.expireProposal"](
      { meetupId, round: 1 },
      ctxAt(new Date())
    );
    expect(await status()).toBe("confirmed");
    expect(capture.events).toHaveLength(0);
  });
});
