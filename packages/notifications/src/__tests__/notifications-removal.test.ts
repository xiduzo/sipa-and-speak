/**
 * Tests for task #112 — Mark flag as resolved and notify the removed Student
 *
 * Covers:
 *   - Removed Student receives push notification
 *   - Notification failure does not roll back removal (dispatch never throws)
 *
 * Drives the real `notificationSubscribers` (as the outbox relay would), with
 * the dispatch seam (InMemoryDelivery + InMemoryTokenStore) replacing DB,
 * drizzle, and fetch mocks.
 */
import { beforeEach, describe, expect, it, spyOn } from "bun:test";
import type { NotificationDelivery } from "../delivery";
import { setDelivery } from "../delivery";
import { InMemoryDelivery } from "../in-memory-delivery";
import { InMemoryTokenStore } from "../in-memory-token-store";
import { setTokenStore } from "../recipe";
import { must, publish } from "./support";

const delivery = new InMemoryDelivery();
const tokens = new InMemoryTokenStore();

describe("handleStudentRemovedNotify (#112)", () => {
  beforeEach(() => {
    delivery.reset();
    tokens.reset();
    setDelivery(delivery);
    setTokenStore(tokens);
  });

  it("sends push notification to removed Student", async () => {
    tokens.set("student-1", [
      { id: "tok-removed", token: "ExponentPushToken[removed-student]" },
    ]);
    await publish("StudentRemoved", {
      flagId: "flag-1",
      targetId: "student-1",
      moderatorId: "mod-1",
      removedAt: new Date(),
    });
    const batch = delivery.sent.find(
      (b) => b[0]?.title === "Your account has been removed"
    );
    expect(batch).toBeDefined();
    expect(must(must(batch)[0]).to).toBe("ExponentPushToken[removed-student]");
  });

  it("no notification sent when Student has no device token", async () => {
    await publish("StudentRemoved", {
      flagId: "flag-2",
      targetId: "student-2",
      moderatorId: "mod-1",
      removedAt: new Date(),
    });
    const batch = delivery.sent.find(
      (b) => b[0]?.title === "Your account has been removed"
    );
    expect(batch).toBeUndefined();
  });

  it("notification failure does not throw — removal stands", async () => {
    const errorSpy = spyOn(console, "error").mockImplementation(
      () => undefined
    );
    const failing: NotificationDelivery = {
      send: () => Promise.reject(new Error("Expo push failed")),
    };
    setDelivery(failing);
    tokens.set("student-3", [
      { id: "tok-3", token: "ExponentPushToken[student-3]" },
    ]);
    // Should not throw / produce an unhandled rejection
    await publish("StudentRemoved", {
      flagId: "flag-3",
      targetId: "student-3",
      moderatorId: "mod-1",
      removedAt: new Date(),
    });
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
