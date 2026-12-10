/**
 * Composition root of the api: assembles every context's router into the
 * AppRouter. It imports contexts only through their index.ts (ADR-0005) and
 * wires the two read dependencies that point "upstream" against the context
 * graph — Matching reads Scheduling, Scheduling reads Conversation — so the
 * contexts themselves stay acyclic.
 */

import {
  chatRouter,
  getMessagingStateForMeetups,
  messagingRouter,
} from "../contexts/conversation";
import { contentRouter } from "../contexts/conversation-practice";
import { alumniAdminRouter, profileRouter } from "../contexts/identity";
import { createMatchingRouter } from "../contexts/matching";
import { moderationRouter } from "../contexts/moderation";
import {
  adminVenueRouter,
  createMeetupRouter,
  getActiveMeetupPartnerIds,
  getMeetupStatsForStudent,
  venueRouter,
} from "../contexts/scheduling";
import { protectedProcedure, publicProcedure, router } from "../index";

const matchingRouter = createMatchingRouter({
  getActiveMeetupPartnerIds,
  getMeetupStatsForStudent,
});

const meetupRouter = createMeetupRouter({ getMessagingStateForMeetups });

export const appRouter = router({
  healthCheck: publicProcedure.query(() => "OK"),
  privateData: protectedProcedure.query(({ ctx }) => ({
    message: "This is private",
    user: ctx.session.user,
  })),
  profile: profileRouter,
  matching: matchingRouter,
  venue: venueRouter,
  adminVenue: adminVenueRouter,
  adminAlumni: alumniAdminRouter,
  meetup: meetupRouter,
  chat: chatRouter,
  messaging: messagingRouter,
  moderation: moderationRouter,
  content: contentRouter,
});
export type AppRouter = typeof appRouter;
