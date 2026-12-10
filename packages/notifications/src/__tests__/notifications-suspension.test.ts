/**
 * Tests for:
 *   task #102 — Cancel active proposals on Student suspension + notify peers
 *   task #104 — Notify suspended Student of the moderation decision
 *   task #106 — Notify Student when suspension is lifted
 *
 * The proposal cancellation (DB side) and peer-id resolution now live in the
 * moderation context handlers. The notifications package subscribes to
 * ProposalsCancelledByCascade (which carries peer IDs) instead of re-querying.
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

function setup() {
  delivery.reset();
  tokens.reset();
  setDelivery(delivery);
  setTokenStore(tokens);
}

describe("handleStudentSuspended — proposal cancellation (#102)", () => {
  beforeEach(setup);

  it("notifies affected peer when proposal is cancelled", async () => {
    tokens.set("student-2", [
      { id: "peer-tok", token: "ExponentPushToken[peer]" },
    ]);
    await publish("ProposalsCancelledByCascade", {
      targetId: "student-1",
      peerIds: ["student-2"],
    });
    const batch = delivery.sent.find(
      (b) => b[0]?.title === "Meetup proposal cancelled"
    );
    expect(batch).toBeDefined();
    expect(must(must(batch)[0]).body).toBe(
      "Your meetup proposal has been cancelled."
    );
  });

  it("notification does not reveal moderation reason", async () => {
    tokens.set("student-2", [
      { id: "peer-tok", token: "ExponentPushToken[peer]" },
    ]);
    await publish("ProposalsCancelledByCascade", {
      targetId: "student-1",
      peerIds: ["student-2"],
    });
    const batch = delivery.sent.find(
      (b) => b[0]?.title === "Meetup proposal cancelled"
    );
    expect(must(must(batch)[0]).body).not.toContain("suspend");
    expect(must(must(batch)[0]).body).not.toContain("moderation");
  });

  it("does not push proposal-cancelled when peerIds is empty", async () => {
    await publish("ProposalsCancelledByCascade", {
      targetId: "student-1",
      peerIds: [],
    });
    const batch = delivery.sent.find(
      (b) => b[0]?.title === "Meetup proposal cancelled"
    );
    expect(batch).toBeUndefined();
  });
});

describe("handleSuspensionLifted — notify Student (#106)", () => {
  beforeEach(setup);

  it("notifies Student when suspension is lifted", async () => {
    tokens.set("student-1", [
      { id: "s-tok", token: "ExponentPushToken[student]" },
    ]);
    await publish("SuspensionLifted", {
      targetId: "student-1",
      moderatorId: "mod-1",
      liftedAt: new Date(),
    });
    const batch = delivery.sent.find(
      (b) => b[0]?.title === "Suspension lifted"
    );
    expect(batch).toBeDefined();
  });

  it("sends no notification when Student has no device token", async () => {
    await publish("SuspensionLifted", {
      targetId: "student-2",
      moderatorId: "mod-1",
      liftedAt: new Date(),
    });
    expect(
      delivery.sent.filter((b) => b[0]?.title === "Suspension lifted").length
    ).toBe(0);
  });
});
