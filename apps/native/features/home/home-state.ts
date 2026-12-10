import { assertNever } from "@/shared/assert-never";
import { epochMs as instant } from "@/shared/dates";
import type { RouterOutputs } from "@/shared/trpc";

// Server-backed shapes are inferred from the router; each is narrowed with
// `Pick` to the fields the home heroes read, so fixtures stay small.

type ConfirmedRow = RouterOutputs["meetup"]["getConfirmed"][number];
type MeetupRow = RouterOutputs["meetup"]["list"][number];
type DiscoverRow = RouterOutputs["matching"]["discover"]["partners"][number];

export type ConfirmedMeetup = Pick<
  ConfirmedRow,
  | "hasReported"
  | "isPast"
  | "meetupId"
  | "myAttendance"
  | "myRating"
  | "optIn"
  | "partner"
  | "rescheduleIsFromMe"
  | "reschedulePending"
  | "scheduledAt"
  | "status"
  | "venue"
>;

export type PendingProposal = Pick<
  MeetupRow,
  "createdAt" | "id" | "isProposer" | "partner" | "scheduledAt" | "venue"
>;

export type MyMatch = RouterOutputs["matching"]["getMyMatches"][number];

export type DiscoverPartner = Pick<DiscoverRow, "spokenLanguages">;

export type HomeState =
  | { kind: "post"; meetup: ConfirmedMeetup }
  | { kind: "confirmed"; meetup: ConfirmedMeetup }
  | { kind: "waiting"; proposal: PendingProposal }
  | { kind: "matchfound"; match: MyMatch }
  | { kind: "nomeetup"; matchCount: number; partners: DiscoverPartner[] };

interface Inputs {
  confirmed: ConfirmedMeetup[];
  discover: DiscoverPartner[];
  matches: MyMatch[];
  pending: PendingProposal[];
}

function needsAction(state: HomeState): boolean {
  switch (state.kind) {
    case "post":
      return true;
    case "confirmed":
      return state.meetup.reschedulePending && !state.meetup.rescheduleIsFromMe;
    case "waiting":
      return !state.proposal.isProposer;
    case "matchfound":
      return true;
    case "nomeetup":
      return false;
    default:
      return assertNever(state);
  }
}

function buildPostList(confirmed: ConfirmedMeetup[]): HomeState[] {
  return confirmed
    .filter((m) => m.isPast && !m.hasReported)
    .sort((a, b) => instant(b.scheduledAt) - instant(a.scheduledAt))
    .map((m) => ({ kind: "post", meetup: m }));
}

function buildConfirmedList(confirmed: ConfirmedMeetup[]): HomeState[] {
  return confirmed
    .filter((m) => !m.isPast && m.status === "confirmed")
    .sort((a, b) => {
      const aAction = a.reschedulePending && !a.rescheduleIsFromMe ? 1 : 0;
      const bAction = b.reschedulePending && !b.rescheduleIsFromMe ? 1 : 0;
      if (aAction !== bAction) {
        return bAction - aAction;
      }
      return instant(a.scheduledAt) - instant(b.scheduledAt);
    })
    .map((m) => ({ kind: "confirmed", meetup: m }));
}

function buildWaitingList(pending: PendingProposal[]): HomeState[] {
  return [...pending]
    .sort((a, b) => instant(a.createdAt) - instant(b.createdAt))
    .map((p) => ({ kind: "waiting", proposal: p }));
}

function pickMatchfound(matches: MyMatch[]): MyMatch | null {
  if (matches.length === 0) {
    return null;
  }
  const [latest] = [...matches].sort(
    (a, b) => instant(b.matchedAt) - instant(a.matchedAt)
  );
  return latest ?? null;
}

export function resolveHomeState(inputs: Inputs): {
  heros: HomeState[];
  secondaries: HomeState[];
} {
  const posts = buildPostList(inputs.confirmed);
  const upcomings = buildConfirmedList(inputs.confirmed);
  const meetupHeros = [...posts, ...upcomings];

  const discoverCard: HomeState = {
    kind: "nomeetup",
    matchCount: inputs.discover.length,
    partners: inputs.discover,
  };

  if (meetupHeros.length > 0) {
    const secondaries: HomeState[] = [];
    const [waiting] = buildWaitingList(inputs.pending);
    if (waiting) {
      secondaries.push(waiting);
    }
    const top = pickMatchfound(inputs.matches);
    if (top) {
      secondaries.push({ kind: "matchfound", match: top });
    }
    secondaries.push(discoverCard);
    return { heros: meetupHeros, secondaries };
  }

  const waitingList = buildWaitingList(inputs.pending);
  if (waitingList.length > 0) {
    const secondaries: HomeState[] = [];
    const top = pickMatchfound(inputs.matches);
    if (top) {
      secondaries.push({ kind: "matchfound", match: top });
    }
    secondaries.push(discoverCard);
    return { heros: waitingList, secondaries };
  }

  const top = pickMatchfound(inputs.matches);
  if (top) {
    return {
      heros: [{ kind: "matchfound", match: top }],
      secondaries: [discoverCard],
    };
  }

  return {
    heros: [discoverCard],
    secondaries: [],
  };
}

export { needsAction };
