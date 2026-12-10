/**
 * Pushes for the time-based events the job handlers record: reminder,
 * attendance prompt, proposal expiry and match-request expiry.
 */
import { beforeEach, describe, expect, it } from "bun:test";
import {
  buildAttendancePromptRecipes,
  buildMatchRequestExpiredRecipes,
  buildMeetupExpiredRecipes,
  buildMeetupReminderRecipes,
} from "../builders";
import { setDelivery } from "../delivery";
import { InMemoryDelivery } from "../in-memory-delivery";
import { InMemoryTokenStore } from "../in-memory-token-store";
import { resetSentLedger, setTokenStore } from "../recipe";
import { publish } from "./support";

describe("time-based push recipes", () => {
  it("reminds both students of the meetup", () => {
    const recipes = buildMeetupReminderRecipes({
      meetupId: "m-1",
      studentAId: "a",
      studentBId: "b",
      venueName: "Atlas",
      scheduledAt: new Date("2026-12-10T13:00:00Z"),
      date: "2026-12-10",
      time: "14:00",
    });
    expect(recipes.map((r) => r.recipientId)).toEqual(["a", "b"]);
    expect(recipes[0]?.body).toBe("Tomorrow: Atlas · 2026-12-10 at 14:00");
    expect(recipes[0]?.data).toEqual({
      type: "meetup_reminder",
      meetupId: "m-1",
    });
  });

  it("prompts only the students who have not reported", () => {
    const recipes = buildAttendancePromptRecipes({
      meetupId: "m-1",
      scheduledAt: new Date(),
      studentIds: ["b"],
    });
    expect(recipes.map((r) => r.recipientId)).toEqual(["b"]);
    expect(recipes[0]?.data).toEqual({
      type: "meetup_attendance_prompt",
      meetupId: "m-1",
    });
  });

  it("tells the proposer their proposal expired", () => {
    const recipes = buildMeetupExpiredRecipes({
      meetupId: "m-1",
      proposerId: "p",
      receiverId: "r",
      expiredAt: new Date(),
    });
    expect(recipes.map((r) => r.recipientId)).toEqual(["p"]);
    expect(recipes[0]?.data).toEqual({
      type: "meetup_proposal_expired",
      meetupId: "m-1",
    });
  });

  it("tells the requester their match request expired", () => {
    const recipes = buildMatchRequestExpiredRecipes({
      matchRequestId: "mr-1",
      requesterId: "req",
      receiverId: "rec",
      expiredAt: new Date(),
    });
    expect(recipes.map((r) => r.recipientId)).toEqual(["req"]);
    expect(recipes[0]?.data).toEqual({
      type: "match_request_expired",
      matchRequestId: "mr-1",
    });
  });
});

describe("time-based push subscribers", () => {
  const delivery = new InMemoryDelivery();
  const store = new InMemoryTokenStore();

  beforeEach(() => {
    delivery.reset();
    store.reset();
    resetSentLedger();
    setDelivery(delivery);
    setTokenStore(store);
    store.set("a", [{ id: "tok-a", token: "ExponentPushToken[a]" }]);
    store.set("b", [{ id: "tok-b", token: "ExponentPushToken[b]" }]);
  });

  it("MeetupReminderDue pushes to both students", async () => {
    await publish("MeetupReminderDue", {
      meetupId: "m-1",
      studentAId: "a",
      studentBId: "b",
      venueName: "Atlas",
      scheduledAt: new Date(),
      date: "2026-12-10",
      time: "14:00",
    });
    expect(delivery.sent.flat().map((m) => m.to)).toEqual([
      "ExponentPushToken[a]",
      "ExponentPushToken[b]",
    ]);
  });

  it("MeetupClosedUnreported sends no push", async () => {
    await publish("MeetupClosedUnreported", {
      meetupId: "m-1",
      studentAId: "a",
      studentBId: "b",
      reportCount: 0,
      closedAt: new Date(),
    });
    expect(delivery.sent).toHaveLength(0);
  });
});
