import { chatRouter, messagingRouter } from "../contexts/conversation";
import { contentRouter } from "../contexts/conversation-practice";
import { alumniAdminRouter } from "../contexts/identity/alumni-admin";
import { profileRouter } from "../contexts/identity/profile";
import { matchingRouter } from "../contexts/matching/matching";
import { moderationRouter } from "../contexts/moderation";
import { meetupRouter } from "../contexts/scheduling/meetup";
import { venueRouter } from "../contexts/scheduling/venue";
import { adminVenueRouter } from "../contexts/scheduling/venue-admin";
import { protectedProcedure, publicProcedure, router } from "../index";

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
