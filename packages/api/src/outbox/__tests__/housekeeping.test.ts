/** outbox.housekeeping: processed rows older than 30 days go; the rest stay. */
import { beforeEach, describe, expect, it } from "bun:test";
import { outboxEvent } from "@sip-and-speak/db/schema/platform";
import { resetDb, testDb } from "../../__test-support__/harness";
import { OUTBOX_RETENTION_DAYS, purgeProcessedOutbox } from "../relay";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2030-03-01T03:30:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * DAY);

describe("purgeProcessedOutbox", () => {
  beforeEach(async () => {
    resetDb();
    const row = (
      name: string,
      extra: Partial<typeof outboxEvent.$inferInsert>
    ) => ({
      name,
      payload: {},
      occurredAt: ago(90),
      availableAt: ago(90),
      attempts: 0,
      deliveredTo: [],
      ...extra,
    });
    await testDb.insert(outboxEvent).values([
      row("old-processed", { processedAt: ago(OUTBOX_RETENTION_DAYS + 1) }),
      row("recent-processed", {
        processedAt: ago(OUTBOX_RETENTION_DAYS - 1),
      }),
      row("old-dead", { deadAt: ago(60), attempts: 8 }),
      row("pending", {}),
    ]);
  });

  it("deletes only processed rows past the retention window", async () => {
    expect(await purgeProcessedOutbox(testDb, NOW)).toBe(1);
    const names = (await testDb.select().from(outboxEvent))
      .map((r) => r.name)
      .sort();
    expect(names).toEqual(["old-dead", "pending", "recent-processed"]);
  });
});
