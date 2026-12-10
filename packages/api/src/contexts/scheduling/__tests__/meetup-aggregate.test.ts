import { describe, expect, it } from "bun:test";
import { must } from "../../../lib/must";
import type { MeetupSnapshot, VenueSnapshot } from "../meetup-aggregate";
import { Meetup, MeetupRuleError } from "../meetup-aggregate";

const SUSPENDED_STUDENTS_RE = /Suspended Students/u;
const MATCHED_PARTNER_RE = /matched partner/u;
const ALREADY_AWAITING_RE = /already awaiting/u;
const LOCATION_NOT_FOUND_RE = /Location not found/u;
const NO_LONGER_AVAILABLE_RE = /no longer available/u;
const FUTURE_RE = /future/u;
const RESPONDER_RE = /responder/u;
const ALREADY_BEEN_RESPONDED_RE = /already been responded/u;
const SCHEDULING_CONFLICT_RE = /Scheduling conflict/u;
const MAXIMUM_COUNTER_PROPOSAL_ROUNDS_RE = /Maximum counter-proposal rounds/u;
const AT_LEAST_ONE_DETAIL_RE = /at least one detail/u;
const CONFIRMED_MEETUPS_RE = /confirmed meetups/u;
const ALREADY_TAKEN_PLACE_RE = /already taken place/u;
const PROPOSER_RE = /proposer/u;
const PENDING_RE = /pending/u;
const ALREADY_PENDING_RE = /already pending/u;
const YOUR_OWN_RESCHEDULE_RE = /your own reschedule/u;
const ALREADY_REPORTED_RE = /already reported/u;
const RATING_CAN_ONLY_BE_PROVIDED_RE = /Rating can only be provided/u;
const AFTER_THE_MEETUP_S_SCHEDULED_RE = /after the meetup's scheduled time/u;

const NOW = new Date("2030-06-01T10:00:00Z");
const FUTURE_AT = new Date("2030-12-01T18:00:00Z");
const FUTURE_AT_ALT = new Date("2030-12-01T19:00:00Z");
const FUTURE_AT_ALT2 = new Date("2030-12-01T20:00:00Z");
const FUTURE_AT_ALT3 = new Date("2030-12-01T21:00:00Z");
const PAST_AT = new Date("2020-01-01T10:00:00Z");

const activeVenue: VenueSnapshot = {
  id: "v-1",
  name: "Cafe One",
  isActive: true,
};
const inactiveVenue: VenueSnapshot = {
  id: "v-2",
  name: "Closed Cafe",
  isActive: false,
};

function pending(overrides: Partial<MeetupSnapshot> = {}): MeetupSnapshot {
  return {
    id: "m-1",
    proposerId: "u-A",
    receiverId: "u-B",
    venueId: "v-1",
    scheduledAt: FUTURE_AT,
    status: "pending",
    round: 1,
    rescheduleProposerId: null,
    rescheduleVenueId: null,
    rescheduleScheduledAt: null,
    ...overrides,
  };
}
function confirmed(overrides: Partial<MeetupSnapshot> = {}): MeetupSnapshot {
  return pending({ status: "confirmed", ...overrides });
}

describe("Meetup.propose", () => {
  const baseArgs = {
    proposerId: "u-A",
    proposerSuspended: false,
    receiverId: "u-B",
    isMatched: true,
    hasDuplicatePending: false,
    venue: activeVenue,
    scheduledAt: FUTURE_AT,
    now: NOW,
  };

  it("emits MeetupProposed with round=1 and status=pending", () => {
    const { row, events } = Meetup.propose(baseArgs);
    expect(row.status).toBe("pending");
    expect(row.round).toBe(1);
    expect(events).toHaveLength(1);
    expect(must(events[0]).name).toBe("MeetupProposed");
  });

  it("rejects self-proposal", () => {
    expect(() => Meetup.propose({ ...baseArgs, receiverId: "u-A" })).toThrow(
      MeetupRuleError
    );
  });

  it("rejects suspended proposer", () => {
    expect(() =>
      Meetup.propose({ ...baseArgs, proposerSuspended: true })
    ).toThrow(SUSPENDED_STUDENTS_RE);
  });

  it("rejects when not matched", () => {
    expect(() => Meetup.propose({ ...baseArgs, isMatched: false })).toThrow(
      MATCHED_PARTNER_RE
    );
  });

  it("rejects duplicate pending", () => {
    expect(() =>
      Meetup.propose({ ...baseArgs, hasDuplicatePending: true })
    ).toThrow(ALREADY_AWAITING_RE);
  });

  it("rejects unknown venue", () => {
    expect(() => Meetup.propose({ ...baseArgs, venue: null })).toThrow(
      LOCATION_NOT_FOUND_RE
    );
  });

  it("rejects inactive venue", () => {
    expect(() => Meetup.propose({ ...baseArgs, venue: inactiveVenue })).toThrow(
      NO_LONGER_AVAILABLE_RE
    );
  });

  it("rejects past date/time", () => {
    expect(() => Meetup.propose({ ...baseArgs, scheduledAt: PAST_AT })).toThrow(
      FUTURE_RE
    );
  });
});

describe("Meetup.confirm", () => {
  it("transitions pending → confirmed for receiver", () => {
    const { state, events } = Meetup.confirm(pending(), {
      actorId: "u-B",
      venueName: "Cafe One",
      conflictsCount: 0,
      now: NOW,
    });
    expect(state.status).toBe("confirmed");
    expect(must(events[0]).name).toBe("MeetupConfirmed");
  });

  it("rejects when actor is not the receiver", () => {
    expect(() =>
      Meetup.confirm(pending(), {
        actorId: "u-A",
        venueName: "Cafe One",
        conflictsCount: 0,
        now: NOW,
      })
    ).toThrow(RESPONDER_RE);
  });

  it("rejects when meetup is not pending", () => {
    expect(() =>
      Meetup.confirm(confirmed(), {
        actorId: "u-B",
        venueName: "Cafe One",
        conflictsCount: 0,
        now: NOW,
      })
    ).toThrow(ALREADY_BEEN_RESPONDED_RE);
  });

  it("rejects on scheduling conflict", () => {
    expect(() =>
      Meetup.confirm(pending(), {
        actorId: "u-B",
        venueName: "Cafe One",
        conflictsCount: 1,
        now: NOW,
      })
    ).toThrow(SCHEDULING_CONFLICT_RE);
  });
});

describe("Meetup.decline", () => {
  it("transitions pending → declined for receiver", () => {
    const { state, events } = Meetup.decline(pending(), {
      actorId: "u-B",
      now: NOW,
    });
    expect(state.status).toBe("declined");
    expect(must(events[0]).name).toBe("MeetupDeclined");
  });

  it("rejects when actor is the proposer", () => {
    expect(() =>
      Meetup.decline(pending(), { actorId: "u-A", now: NOW })
    ).toThrow(RESPONDER_RE);
  });
});

describe("Meetup.counterPropose", () => {
  it("swaps proposer/receiver and increments round", () => {
    const { state, events } = Meetup.counterPropose(pending(), {
      actorId: "u-B",
      venue: { id: "v-3", name: "Cafe Three", isActive: true },
      scheduledAt: FUTURE_AT_ALT,
      now: NOW,
    });
    expect(state.proposerId).toBe("u-B");
    expect(state.receiverId).toBe("u-A");
    expect(state.round).toBe(2);
    expect(must(events[0]).name).toBe("MeetupCounterProposed");
  });

  it("rejects when round is already at the max", () => {
    expect(() =>
      Meetup.counterPropose(pending({ round: 5 }), {
        actorId: "u-B",
        venue: activeVenue,
        scheduledAt: FUTURE_AT_ALT,
        now: NOW,
      })
    ).toThrow(MAXIMUM_COUNTER_PROPOSAL_ROUNDS_RE);
  });

  it("rejects no-op counter-proposal", () => {
    expect(() =>
      Meetup.counterPropose(pending(), {
        actorId: "u-B",
        venue: activeVenue,
        scheduledAt: FUTURE_AT,
        now: NOW,
      })
    ).toThrow(AT_LEAST_ONE_DETAIL_RE);
  });
});

describe("Meetup.cancel", () => {
  it("transitions confirmed → cancelled for either participant", () => {
    const { state, events } = Meetup.cancel(confirmed(), {
      actorId: "u-A",
      now: NOW,
    });
    expect(state.status).toBe("cancelled");
    expect(must(events[0]).name).toBe("MeetupCancelled");
    expect(must(events[0]).payload.otherStudentId).toBe("u-B");
  });

  it("rejects when meetup is not confirmed", () => {
    expect(() =>
      Meetup.cancel(pending(), { actorId: "u-A", now: NOW })
    ).toThrow(CONFIRMED_MEETUPS_RE);
  });

  it("rejects when meetup is in the past", () => {
    expect(() =>
      Meetup.cancel(confirmed({ scheduledAt: PAST_AT }), {
        actorId: "u-A",
        now: NOW,
      })
    ).toThrow(ALREADY_TAKEN_PLACE_RE);
  });
});

describe("Meetup.withdraw", () => {
  it("transitions pending → cancelled for the proposer and emits MeetupWithdrawn", () => {
    const { state, events } = Meetup.withdraw(pending(), {
      actorId: "u-A",
      now: NOW,
    });
    expect(state.status).toBe("cancelled");
    expect(events).toHaveLength(1);
    expect(must(events[0]).name).toBe("MeetupWithdrawn");
    expect(must(events[0]).payload.meetupId).toBe("m-1");
    expect(must(events[0]).payload.withdrawnById).toBe("u-A");
    expect(must(events[0]).payload.receiverId).toBe("u-B");
  });

  it("rejects when the actor is the receiver, not the proposer", () => {
    expect(() =>
      Meetup.withdraw(pending(), { actorId: "u-B", now: NOW })
    ).toThrow(PROPOSER_RE);
  });

  it("rejects when the actor is not a participant", () => {
    expect(() =>
      Meetup.withdraw(pending(), { actorId: "u-X", now: NOW })
    ).toThrow(MeetupRuleError);
  });

  it("rejects withdrawing a confirmed meetup", () => {
    expect(() =>
      Meetup.withdraw(confirmed(), { actorId: "u-A", now: NOW })
    ).toThrow(PENDING_RE);
  });

  it("rejects withdrawing a completed meetup", () => {
    expect(() =>
      Meetup.withdraw(pending({ status: "completed" }), {
        actorId: "u-A",
        now: NOW,
      })
    ).toThrow(PENDING_RE);
  });

  // After a counter-proposal the roles swap; only the *current* proposer may withdraw.
  it("rejects the original proposer once roles have swapped via counter-proposal", () => {
    const swapped = pending({ proposerId: "u-B", receiverId: "u-A", round: 2 });
    expect(() =>
      Meetup.withdraw(swapped, { actorId: "u-A", now: NOW })
    ).toThrow(PROPOSER_RE);
  });
});

describe("Meetup.proposeReschedule + accept + decline", () => {
  it("proposeReschedule stores reschedule fields and emits event", () => {
    const { state, events } = Meetup.proposeReschedule(confirmed(), {
      actorId: "u-A",
      venue: { id: "v-9", name: "Other Cafe", isActive: true },
      scheduledAt: FUTURE_AT_ALT2,
      now: NOW,
    });
    expect(state.rescheduleProposerId).toBe("u-A");
    expect(state.rescheduleVenueId).toBe("v-9");
    expect(state.scheduledAt).toEqual(FUTURE_AT); // original scheduledAt preserved
    expect(must(events[0]).name).toBe("MeetupRescheduleProposed");
  });

  it("rejects a second concurrent reschedule proposal", () => {
    const stateWithReschedule = confirmed({
      rescheduleProposerId: "u-A",
      rescheduleVenueId: "v-9",
      rescheduleScheduledAt: FUTURE_AT_ALT2,
    });
    expect(() =>
      Meetup.proposeReschedule(stateWithReschedule, {
        actorId: "u-B",
        venue: activeVenue,
        scheduledAt: FUTURE_AT_ALT3,
        now: NOW,
      })
    ).toThrow(ALREADY_PENDING_RE);
  });

  it("acceptReschedule promotes reschedule fields to canonical and clears them", () => {
    const stateWithReschedule = confirmed({
      rescheduleProposerId: "u-A",
      rescheduleVenueId: "v-9",
      rescheduleScheduledAt: FUTURE_AT_ALT2,
    });
    const { state, events } = Meetup.acceptReschedule(stateWithReschedule, {
      actorId: "u-B",
      rescheduleVenueName: "Other Cafe",
      now: NOW,
    });
    expect(state.venueId).toBe("v-9");
    expect(state.scheduledAt).toEqual(FUTURE_AT_ALT2);
    expect(state.rescheduleProposerId).toBeNull();
    expect(must(events[0]).name).toBe("MeetupRescheduled");
  });

  it("rejects accepting one's own reschedule proposal", () => {
    const stateWithReschedule = confirmed({
      rescheduleProposerId: "u-A",
      rescheduleVenueId: "v-9",
      rescheduleScheduledAt: FUTURE_AT_ALT2,
    });
    expect(() =>
      Meetup.acceptReschedule(stateWithReschedule, {
        actorId: "u-A",
        rescheduleVenueName: "Other Cafe",
        now: NOW,
      })
    ).toThrow(YOUR_OWN_RESCHEDULE_RE);
  });

  it("declineReschedule clears reschedule fields and keeps canonical details", () => {
    const stateWithReschedule = confirmed({
      rescheduleProposerId: "u-A",
      rescheduleVenueId: "v-9",
      rescheduleScheduledAt: FUTURE_AT_ALT2,
    });
    const { state, events } = Meetup.declineReschedule(stateWithReschedule, {
      actorId: "u-B",
      venueName: "Cafe One",
      now: NOW,
    });
    expect(state.rescheduleProposerId).toBeNull();
    expect(state.venueId).toBe("v-1"); // original retained
    expect(must(events[0]).name).toBe("MeetupRescheduleDeclined");
  });
});

describe("Meetup.reportAttendance", () => {
  const pastConfirmed = confirmed({ scheduledAt: PAST_AT });

  it("first report stays pending — no outcome yet", () => {
    const result = Meetup.reportAttendance(pastConfirmed, {
      actorId: "u-A",
      attended: true,
      rating: 5,
      existingReports: [],
      now: NOW,
    });
    expect(result.outcome).toBe("pending");
    expect(result.state.status).toBe("confirmed");
    expect(result.events).toHaveLength(1);
    expect(must(result.events[0]).name).toBe("AttendanceReported");
  });

  it("both attended → outcome=completed, status=completed, +SipAndSpeakMomentCompleted", () => {
    const result = Meetup.reportAttendance(pastConfirmed, {
      actorId: "u-B",
      attended: true,
      rating: 4,
      existingReports: [{ studentId: "u-A", attended: true }],
      now: NOW,
    });
    expect(result.outcome).toBe("completed");
    expect(result.state.status).toBe("completed");
    expect(result.events.map((e) => e.name)).toEqual([
      "AttendanceReported",
      "SipAndSpeakMomentCompleted",
    ]);
  });

  it("any no-show → outcome=not_attended, status=not_attended, +MeetupNotAttended", () => {
    const result = Meetup.reportAttendance(pastConfirmed, {
      actorId: "u-B",
      attended: false,
      rating: null,
      existingReports: [{ studentId: "u-A", attended: true }],
      now: NOW,
    });
    expect(result.outcome).toBe("not_attended");
    expect(result.state.status).toBe("not_attended");
    expect(result.events.map((e) => e.name)).toEqual([
      "AttendanceReported",
      "MeetupNotAttended",
    ]);
  });

  it("rejects duplicate report from the same student", () => {
    expect(() =>
      Meetup.reportAttendance(pastConfirmed, {
        actorId: "u-A",
        attended: true,
        rating: null,
        existingReports: [{ studentId: "u-A", attended: true }],
        now: NOW,
      })
    ).toThrow(ALREADY_REPORTED_RE);
  });

  it("rejects rating-with-non-attendance", () => {
    expect(() =>
      Meetup.reportAttendance(pastConfirmed, {
        actorId: "u-A",
        attended: false,
        rating: 5,
        existingReports: [],
        now: NOW,
      })
    ).toThrow(RATING_CAN_ONLY_BE_PROVIDED_RE);
  });

  it("rejects reporting before the meetup time has passed", () => {
    expect(() =>
      Meetup.reportAttendance(confirmed(), {
        actorId: "u-A",
        attended: true,
        rating: null,
        existingReports: [],
        now: NOW,
      })
    ).toThrow(AFTER_THE_MEETUP_S_SCHEDULED_RE);
  });
});
