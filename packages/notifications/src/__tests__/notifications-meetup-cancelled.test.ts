/**
 * Tests for task #83 — Push notification on MeetupCancelled
 *
 * Drives the real `notificationSubscribers` (as the outbox relay would), with
 * the dispatch seam (InMemoryDelivery + InMemoryTokenStore) replacing DB,
 * drizzle, and fetch mocks.
 */
import { beforeEach, describe, expect, it } from "bun:test";
import { setDelivery } from "../delivery";
import { InMemoryDelivery } from "../in-memory-delivery";
import { InMemoryTokenStore } from "../in-memory-token-store";
import { setTokenStore } from "../recipe";
import { must, publish } from "./support";

const OTHER_STUDENT_ID = "user-b";

const delivery = new InMemoryDelivery();
const tokens = new InMemoryTokenStore();

describe("handleMeetupCancelled", () => {
  beforeEach(() => {
    delivery.reset();
    tokens.reset();
    setDelivery(delivery);
    setTokenStore(tokens);
  });

  it("notifies the other Student when a meetup is cancelled", async () => {
    tokens.set(OTHER_STUDENT_ID, [
      { id: "t-1", token: "ExponentPushToken[other]" },
    ]);
    await publish("MeetupCancelled", {
      meetupId: "m-1",
      cancelledById: "user-a",
      otherStudentId: OTHER_STUDENT_ID,
      cancelledAt: new Date(),
    });
    expect(delivery.sent.length).toBe(1);
    expect(must(must(delivery.sent[0])[0]).title).toBe("Meetup cancelled");
  });

  it("sends no notification when the other Student has no token", async () => {
    await publish("MeetupCancelled", {
      meetupId: "m-2",
      cancelledById: "user-a",
      otherStudentId: OTHER_STUDENT_ID,
      cancelledAt: new Date(),
    });
    expect(delivery.sent.length).toBe(0);
  });
});
