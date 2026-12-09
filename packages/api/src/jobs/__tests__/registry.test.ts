import { describe, expect, it } from "bun:test";
import { InMemoryJobQueue } from "../in-memory";
import { CRON_JOBS, JOB_NAMES, jobId } from "../registry";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

describe("job registry", () => {
  it("jobId is a stable v5-style UUID per name + key", () => {
    const id = jobId("meetup.reminder", "m-1@2030-01-01T00:00:00.000Z");
    expect(id).toMatch(UUID_RE);
    expect(jobId("meetup.reminder", "m-1@2030-01-01T00:00:00.000Z")).toBe(id);
    expect(
      jobId("meetup.attendancePrompt", "m-1@2030-01-01T00:00:00.000Z")
    ).not.toBe(id);
  });

  it("every cron job is a registered job", () => {
    for (const name of Object.keys(CRON_JOBS)) {
      expect(JOB_NAMES as readonly string[]).toContain(name);
    }
  });

  it("the in-memory queue drops a repeat send like pg-boss does", async () => {
    const jobs = new InMemoryJobQueue();
    await jobs.send(
      "matching.expireRequest",
      { matchRequestId: "a" },
      { key: "a" }
    );
    await jobs.send(
      "matching.expireRequest",
      { matchRequestId: "a" },
      { key: "a" }
    );
    expect(jobs.sent).toHaveLength(1);
  });
});
