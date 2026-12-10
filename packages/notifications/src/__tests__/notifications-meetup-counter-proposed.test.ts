/**
 * Tests for task #76 — Push notification on MeetupCounterProposed
 *
 * Covers:
 *   - Original proposer (now the new receiver) notified when a counter-proposal arrives
 *   - No notification sent when the new receiver has no device token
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

const ORIGINAL_PROPOSER_ID = "orig-proposer-123"; // becomes newReceiverId after counter

const delivery = new InMemoryDelivery();
const tokens = new InMemoryTokenStore();

describe("handleMeetupCounterProposed", () => {
  beforeEach(() => {
    delivery.reset();
    tokens.reset();
    setDelivery(delivery);
    setTokenStore(tokens);
  });

  it("notifies the original proposer (new receiver) of the counter-proposal", async () => {
    tokens.set(ORIGINAL_PROPOSER_ID, [
      { id: "token-1", token: "ExponentPushToken[orig-proposer]" },
    ]);

    await publish("MeetupCounterProposed", {
      meetupId: "meetup-1",
      newProposerId: "counter-proposer-456",
      newReceiverId: ORIGINAL_PROPOSER_ID,
      venueName: "Vertigo",
      date: "2026-05-15",
      time: "10:30",
      round: 2,
      counterProposedAt: new Date(),
    });

    expect(delivery.sent.length).toBe(1);
    const msg = must(must(delivery.sent[0])[0]);
    expect(msg.to).toBe("ExponentPushToken[orig-proposer]");
    expect(msg.title).toContain("round 2");
    expect(msg.body).toContain("Vertigo");
  });

  it("sends no notification when new receiver has no device token", async () => {
    await publish("MeetupCounterProposed", {
      meetupId: "meetup-2",
      newProposerId: "counter-proposer-456",
      newReceiverId: ORIGINAL_PROPOSER_ID,
      venueName: "Atlas",
      date: "2026-05-16",
      time: "11:00",
      round: 2,
      counterProposedAt: new Date(),
    });

    expect(delivery.sent.length).toBe(0);
  });
});
