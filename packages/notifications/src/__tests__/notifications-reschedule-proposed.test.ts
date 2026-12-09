/**
 * Tests for task #89 — Push notification on MeetupRescheduleProposed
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

const delivery = new InMemoryDelivery();
const tokens = new InMemoryTokenStore();

describe("#89 — MeetupRescheduleProposed push notification", () => {
  beforeEach(() => {
    delivery.reset();
    tokens.reset();
    setDelivery(delivery);
    setTokenStore(tokens);
  });

  it("sends a push notification to the receiver when a reschedule is proposed", async () => {
    tokens.set("receiver-1", [{ id: "dt-1", token: "ExponentPushToken[abc]" }]);

    await publish("MeetupRescheduleProposed", {
      meetupId: "m-1",
      proposerId: "proposer-1",
      receiverId: "receiver-1",
      venueId: "v-1",
      venueName: "Atlas Building",
      date: "2026-06-01",
      time: "14:00",
      proposedAt: new Date(),
    });

    expect(delivery.sent.length).toBe(1);
    const msg = must(must(delivery.sent[0])[0]);
    expect(msg.title).toBe("Reschedule request");
    expect(msg.body).toContain("Atlas Building");
    expect(msg.data?.type).toBe("meetup_reschedule_proposed");
  });

  it("skips notification when receiver has no device token", async () => {
    await publish("MeetupRescheduleProposed", {
      meetupId: "m-2",
      proposerId: "proposer-1",
      receiverId: "receiver-no-token",
      venueId: "v-1",
      venueName: "Atlas Building",
      date: "2026-06-01",
      time: "14:00",
      proposedAt: new Date(),
    });

    expect(delivery.sent.length).toBe(0);
  });
});
