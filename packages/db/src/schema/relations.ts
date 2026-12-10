/**
 * Drizzle relational-query definitions for every table.
 *
 * Kept apart from the table files so those only import "downward" (a context
 * table may reference `auth.ts` `user` or another table for an FK), while the
 * many-sided relation graph — which points in every direction — lives here and
 * imports all of them. Re-exported from `./index` with the tables.
 */
import { relations } from "drizzle-orm";
import { account, session, user } from "./auth";
import {
  conversation,
  message,
  messageReadStatus,
  messagingOptIn,
} from "./conversation";
import { languageProfile, userInterest, userLanguage } from "./identity";
import { matchRequest, studentMatch } from "./matching";
import { studentComment } from "./moderation";
import { meetup, venue } from "./scheduling";

export const userRelations = relations(user, ({ one, many }) => ({
  sessions: many(session),
  accounts: many(account),
  languageProfile: one(languageProfile, {
    fields: [user.id],
    references: [languageProfile.userId],
  }),
  languages: many(userLanguage),
  interests: many(userInterest),
  proposedMeetups: many(meetup, { relationName: "meetupProposer" }),
  receivedMeetups: many(meetup, { relationName: "meetupReceiver" }),
  conversationsAsUser1: many(conversation, {
    relationName: "conversationUser1",
  }),
  conversationsAsUser2: many(conversation, {
    relationName: "conversationUser2",
  }),
  sentMessages: many(message),
  messageReadStatuses: many(messageReadStatus),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const conversationRelations = relations(
  conversation,
  ({ one, many }) => ({
    user1: one(user, {
      fields: [conversation.user1Id],
      references: [user.id],
      relationName: "conversationUser1",
    }),
    user2: one(user, {
      fields: [conversation.user2Id],
      references: [user.id],
      relationName: "conversationUser2",
    }),
    messages: many(message),
    messageReadStatuses: many(messageReadStatus),
  })
);

export const messageRelations = relations(message, ({ one }) => ({
  conversation: one(conversation, {
    fields: [message.conversationId],
    references: [conversation.id],
  }),
  sender: one(user, {
    fields: [message.senderId],
    references: [user.id],
  }),
}));

export const messageReadStatusRelations = relations(
  messageReadStatus,
  ({ one }) => ({
    conversation: one(conversation, {
      fields: [messageReadStatus.conversationId],
      references: [conversation.id],
    }),
    user: one(user, {
      fields: [messageReadStatus.userId],
      references: [user.id],
    }),
  })
);

export const messagingOptInRelations = relations(messagingOptIn, ({ one }) => ({
  meetup: one(meetup, {
    fields: [messagingOptIn.meetupId],
    references: [meetup.id],
  }),
  student: one(user, {
    fields: [messagingOptIn.studentId],
    references: [user.id],
  }),
}));

export const languageProfileRelations = relations(
  languageProfile,
  ({ one }) => ({
    user: one(user, {
      fields: [languageProfile.userId],
      references: [user.id],
    }),
  })
);

export const userLanguageRelations = relations(userLanguage, ({ one }) => ({
  user: one(user, {
    fields: [userLanguage.userId],
    references: [user.id],
  }),
}));

export const userInterestRelations = relations(userInterest, ({ one }) => ({
  user: one(user, {
    fields: [userInterest.userId],
    references: [user.id],
  }),
}));

export const matchRequestRelations = relations(matchRequest, ({ one }) => ({
  requester: one(user, {
    fields: [matchRequest.requesterId],
    references: [user.id],
    relationName: "matchRequester",
  }),
  receiver: one(user, {
    fields: [matchRequest.receiverId],
    references: [user.id],
    relationName: "matchReceiver",
  }),
}));

export const studentMatchRelations = relations(studentMatch, ({ one }) => ({
  studentA: one(user, {
    fields: [studentMatch.studentAId],
    references: [user.id],
    relationName: "studentMatchA",
  }),
  studentB: one(user, {
    fields: [studentMatch.studentBId],
    references: [user.id],
    relationName: "studentMatchB",
  }),
  matchRequest: one(matchRequest, {
    fields: [studentMatch.matchRequestId],
    references: [matchRequest.id],
  }),
}));

export const studentCommentRelations = relations(studentComment, ({ one }) => ({
  author: one(user, {
    fields: [studentComment.authorId],
    references: [user.id],
    relationName: "commentAuthor",
  }),
  target: one(user, {
    fields: [studentComment.targetId],
    references: [user.id],
    relationName: "commentTarget",
  }),
}));

export const venueRelations = relations(venue, ({ many }) => ({
  meetups: many(meetup),
}));

export const meetupRelations = relations(meetup, ({ one }) => ({
  proposer: one(user, {
    fields: [meetup.proposerId],
    references: [user.id],
    relationName: "meetupProposer",
  }),
  receiver: one(user, {
    fields: [meetup.receiverId],
    references: [user.id],
    relationName: "meetupReceiver",
  }),
  venue: one(venue, {
    fields: [meetup.venueId],
    references: [venue.id],
  }),
}));
