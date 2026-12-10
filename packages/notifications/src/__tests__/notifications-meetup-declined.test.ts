/**
 * Tests for task #77 — Push notification on MeetupDeclined
 *
 * Covers:
 *   - Both Students notified when a proposal is declined
 *   - No notification sent when neither Student has a device token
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

const PROPOSER_ID = "proposer-abc";
const RECEIVER_ID = "receiver-xyz";

const delivery = new InMemoryDelivery();
const tokens = new InMemoryTokenStore();

describe("handleMeetupDeclined", () => {
  beforeEach(() => {
    delivery.reset();
    tokens.reset();
    setDelivery(delivery);
    setTokenStore(tokens);
  });

  it("notifies both Students when a proposal is declined", async () => {
    tokens.set(PROPOSER_ID, [
      { id: "pt-1", token: "ExponentPushToken[proposer-token]" },
    ]);
    tokens.set(RECEIVER_ID, [
      { id: "rt-1", token: "ExponentPushToken[receiver-token]" },
    ]);

    await publish("MeetupDeclined", {
      meetupId: "meetup-1",
      proposerId: PROPOSER_ID,
      receiverId: RECEIVER_ID,
      declinedAt: new Date(),
    });

    expect(delivery.sent.length).toBe(1);
    const msgs = must(delivery.sent[0]);
    expect(msgs.length).toBe(2);
    expect(msgs.map((m) => m.to)).toContain(
      "ExponentPushToken[proposer-token]"
    );
    expect(msgs.map((m) => m.to)).toContain(
      "ExponentPushToken[receiver-token]"
    );
    expect(must(msgs[0]).title).toBe("Meetup proposal declined");
  });

  it("sends no notification when neither Student has a device token", async () => {
    await publish("MeetupDeclined", {
      meetupId: "meetup-2",
      proposerId: PROPOSER_ID,
      receiverId: RECEIVER_ID,
      declinedAt: new Date(),
    });

    expect(delivery.sent.length).toBe(0);
  });
});
