import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const matchRequest = pgTable(
  "match_request",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    requesterId: text("requester_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    receiverId: text("receiver_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // "expired": a pending request the receiver did not answer in time
    // (matching.expireRequest job). Like "declined", it may be re-sent.
    status: text("status", {
      enum: ["pending", "accepted", "declined", "voided", "expired"],
    })
      .notNull()
      .default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("match_request_requesterId_idx").on(table.requesterId),
    index("match_request_receiverId_idx").on(table.receiverId),
  ]
);

export const studentMatch = pgTable(
  "student_match",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    studentAId: text("student_a_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    studentBId: text("student_b_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    matchRequestId: text("match_request_id")
      .notNull()
      .references(() => matchRequest.id, { onDelete: "cascade" }),
    // Connected state: set to "connected" when both Students confirm attendance
    status: text("status", { enum: ["matched", "connected"] })
      .notNull()
      .default("matched"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("student_match_studentA_idx").on(table.studentAId),
    index("student_match_studentB_idx").on(table.studentBId),
  ]
);
