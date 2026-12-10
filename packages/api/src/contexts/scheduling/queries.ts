/**
 * Scheduling's public read surface for other contexts (ADR-0005).
 *
 * Matching (profile stats, active-meetup filter) and Conversation (opt-in
 * participation, messaging unlock, locked inbox cards) read meetups, venues and
 * attendance only through these functions. Joins with the meetup tables happen
 * here, on the owner's side; callers get plain rows.
 */
import { db } from "@sip-and-speak/db";
import {
  attendanceReport,
  meetup,
  venue,
} from "@sip-and-speak/db/schema/scheduling";
import { and, eq, inArray, ne, or, sql } from "drizzle-orm";
import type { Queryable } from "../../unit-of-work";

type MeetupStatus = (typeof meetup.$inferSelect)["status"];

function involves(userId: string) {
  return or(eq(meetup.proposerId, userId), eq(meetup.receiverId, userId));
}

/**
 * A Student's track record for the partner profile card: how many meetups they
 * reported attending, and the mean rating partners gave them in completed
 * meetups (1 decimal; null when there is none).
 */
export async function getMeetupStatsForStudent(
  userId: string,
  q: Queryable = db
): Promise<{ averageRating: number | null; sipCount: number }> {
  const [completedMeetups, sipCount] = await Promise.all([
    q
      .select({ id: meetup.id })
      .from(meetup)
      .where(and(involves(userId), eq(meetup.status, "completed"))),
    q
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(attendanceReport)
      .where(
        and(
          eq(attendanceReport.studentId, userId),
          eq(attendanceReport.attended, true)
        )
      )
      .then((rows) => rows[0]?.count ?? 0),
  ]);

  const meetupIds = completedMeetups.map((m) => m.id);
  const averageRating =
    meetupIds.length > 0
      ? await q
          .select({ avg: sql<string>`avg(${attendanceReport.rating})` })
          .from(attendanceReport)
          .where(
            and(
              inArray(attendanceReport.meetupId, meetupIds),
              ne(attendanceReport.studentId, userId)
            )
          )
          .then((rows) => {
            const val = rows[0]?.avg ? Number.parseFloat(rows[0].avg) : null;
            return val === null ? null : Math.round(val * 10) / 10;
          })
      : null;

  return { sipCount, averageRating };
}

/** Partners the Student has an active (pending or confirmed) meetup with. */
export async function getActiveMeetupPartnerIds(
  userId: string,
  q: Queryable = db
): Promise<string[]> {
  const rows = await q
    .select({ proposerId: meetup.proposerId, receiverId: meetup.receiverId })
    .from(meetup)
    .where(
      and(inArray(meetup.status, ["pending", "confirmed"]), involves(userId))
    );
  return [
    ...new Set(
      rows.map((p) => (p.proposerId === userId ? p.receiverId : p.proposerId))
    ),
  ];
}

/** A meetup's status and its two participants, or null if it does not exist. */
export async function getMeetupParticipants(
  meetupId: string,
  q: Queryable = db
): Promise<{
  id: string;
  proposerId: string;
  receiverId: string;
  status: MeetupStatus;
} | null> {
  const [row] = await q
    .select({
      id: meetup.id,
      status: meetup.status,
      proposerId: meetup.proposerId,
      receiverId: meetup.receiverId,
    })
    .from(meetup)
    .where(eq(meetup.id, meetupId))
    .limit(1);
  return row ?? null;
}

/** Ids of every meetup (any status) the two Students share, either direction. */
export async function getSharedMeetupIds(
  a: string,
  b: string,
  q: Queryable = db
): Promise<string[]> {
  const rows = await q
    .select({ id: meetup.id })
    .from(meetup)
    .where(
      or(
        and(eq(meetup.proposerId, a), eq(meetup.receiverId, b)),
        and(eq(meetup.proposerId, b), eq(meetup.receiverId, a))
      )
    );
  return rows.map((r) => r.id);
}

/** A confirmed / completed / not-attended meetup, shaped for an inbox card. */
export interface ConversationMeetupContext {
  id: string;
  partner: { id: string; image: string | null; name: string };
  scheduledAt: Date;
  status: "confirmed" | "completed" | "not_attended";
  venue: { id: string; name: string; photoUrl: string | null };
}

/**
 * The meetups that can carry a messaging phase for the Student (confirmed,
 * completed, not attended), each with its venue and partner, plus the ids of
 * meetups the Student already reported attendance for.
 */
export async function getMeetupContextForConversations(
  userId: string,
  q: Queryable = db
): Promise<{
  meetups: ConversationMeetupContext[];
  reportedMeetupIds: Set<string>;
}> {
  const [rows, myReports] = await Promise.all([
    q
      .select({
        id: meetup.id,
        status: meetup.status,
        scheduledAt: meetup.scheduledAt,
        venue: { id: venue.id, name: venue.name, photoUrl: venue.photoUrl },
        partner: {
          id: sql<string>`partner.id`.as("le_partner_id"),
          name: sql<string>`partner.name`.as("le_partner_name"),
          image: sql<string | null>`partner.image`.as("le_partner_image"),
        },
      })
      .from(meetup)
      .innerJoin(venue, eq(meetup.venueId, venue.id))
      .innerJoin(
        sql`"user" as partner`,
        sql`partner.id = CASE WHEN ${meetup.proposerId} = ${userId} THEN ${meetup.receiverId} ELSE ${meetup.proposerId} END`
      )
      .where(
        and(
          inArray(meetup.status, ["confirmed", "completed", "not_attended"]),
          involves(userId)
        )
      ),
    q
      .select({ meetupId: attendanceReport.meetupId })
      .from(attendanceReport)
      .where(eq(attendanceReport.studentId, userId)),
  ]);

  return {
    meetups: rows.map((row) => ({
      ...row,
      status: row.status as ConversationMeetupContext["status"],
    })),
    reportedMeetupIds: new Set(myReports.map((r) => r.meetupId)),
  };
}
