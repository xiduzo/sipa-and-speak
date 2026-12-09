# Domain language — Sip&Speak

The bounded-context map lives in [steering/VISION.md](steering/VISION.md). This file
records names introduced by deepening refactors that aren't yet in VISION.

## Glossary additions

### Context boundary

A bounded context in `packages/api/src/contexts/<name>/` is its **`index.ts`**
(the only public surface: routers or router factories, public queries, public
commands, subscribers, public types) plus the **tables it owns**
(`@sip-and-speak/db/schema/<name>`; identity also owns `schema/alumni`).
`auth.user` is the **shared kernel** every context may read. Cross-context
reads go through the owner's **public query** functions (batched by id array,
take an optional `Queryable` = `db | tx`); cross-context writes go through the
owner's **public command** taking the caller's `tx` (when the two writes are one
fact, e.g. `promoteMatchOnMomentCompleted`) or through the owner's
**subscriber** on an outbox event (when eventual is fine, e.g. the moderation
and `AccountDeleted` cascades). Enforced by dependency-cruiser; see ADR-0005.

Public surface per context:

- **identity** — `profileRouter`, `alumniAdminRouter`; queries
  `getMatchingProfiles`, `getDiscoverableProfiles`, `getLanguagesForUsers`.
- **matching** — `createMatchingRouter(deps)`; query `isMatchedPair`; command
  `promoteMatchOnMomentCompleted(tx, a, b)`.
- **scheduling** — `createMeetupRouter(deps)`, `venueRouter`,
  `adminVenueRouter`, `schedulingSubscribers`; queries
  `getMeetupStatsForStudent`, `getActiveMeetupPartnerIds`,
  `getMeetupParticipants`, `getSharedMeetupIds`,
  `getMeetupContextForConversations`.
- **conversation** — `chatRouter`, `messagingRouter`,
  `conversationSubscribers`; query `getMessagingStateForMeetups`.
- **moderation** — `moderationRouter`, `moderationSubscribers`,
  `isEmailBlocklisted`, `addEmailToBlocklist`; query
  `getPublicCommentsForUser`.
- **conversation-practice** — `contentRouter`, starter content.

### Composition root

`packages/api/src/routers/index.ts`. Builds the `AppRouter` from the contexts'
`index.ts` files and injects the two reads that point upstream against the
acyclic context graph (identity ← matching ← scheduling ← conversation):
Scheduling's meetup stats / active partners into `createMatchingRouter`, and
Conversation's `getMessagingStateForMeetups` into `createMeetupRouter`.

### Meetup aggregate

The pure state machine for the Meetup Scheduling context. Each method takes
a `meetup` row plus the extra rows the transition needs (matched-pair
record, venue, suspension flag, attendance reports) and returns the next
persistent state plus the domain events to emit. Lives at
`packages/api/src/contexts/scheduling/meetup-aggregate.ts`.

Aggregate methods correspond 1:1 to Meetup lifecycle transitions:

- `propose` → `MeetupProposed`
- `confirm` / `decline` (initial response by the receiver)
- `counterPropose` (swap roles, increment round; capped at round 5)
- `cancel` (confirmed → cancelled, before the meetup time)
- `proposeReschedule` / `acceptReschedule` / `declineReschedule`
- `reportAttendance` → `AttendanceReported`, plus
  `SipAndSpeakMomentCompleted` or `MeetupNotAttended` when the union of
  reports decides the outcome.

`MeetupRuleError` is the aggregate's invariant-violation error; the tRPC
router translates it into a `TRPCError` with the matching code.

### OnboardingProgression

Phase derivation for the Identity & Onboarding context. Pure function over
a snapshot of (identity row, language rows, interest count). Phases:

- **Registering** — `user.name` and/or `user.surname` are blank.
- **IdentitySet** — identity is present but the matching-eligibility triple
  (≥1 spoken language, ≥1 learning language, ≥1 interest) is incomplete.
- **Submitted** — matching-eligible. Persisted as
  `languageProfile.onboardingComplete = true`.

`OnboardingProgression.evaluate` returns the phase, identity-completeness,
`matchingEligible`, and a `missingFields` list. `assertCanSubmit` and
`assertNoNativeSpokenLearningConflict` are the two guard helpers.

### Conversation Practice context

New bounded context (Epic #375) owning conversation-starter card content and
the browsing experience. A **buddy** picks a _card language_ — narrowed to the
languages already on their profile (spoken or learning) — and flips through a
flat set of basic conversation-starter cards in that language, tapping a card
to reveal its English translation. Intended for use during a **meet-up**.
Read-only dependency on the Identity profile for the language list; no coupling
to the Meetup aggregate in its first iteration.

### Integration test harness

`packages/api/src/__test-support__/harness.ts`. Boots an in-memory Postgres
via **pg-mem**, applies the production migrations from the drizzle journal,
and replaces `@sip-and-speak/db` with the test DB at import time, so router
code uses it transparently. Helpers: `resetDb()` (restore the
post-migration snapshot), `captureEvents()` (a live view of the events
recorded in the outbox since the call), `drainOutbox(subscribers)` (deliver
due outbox rows to the given subscribers, as the relay would, until nothing is
left), `buildSessionContext(userId)` (produce a fake tRPC context).

### MatchRequest aggregate

The pure state machine for the Matching context, mirroring the Meetup
aggregate. Lives at
`packages/api/src/contexts/matching/match-request-aggregate.ts`. Each method
takes a loaded snapshot + actor input and returns the next state plus the
domain events to emit. Lifecycle:

- `send` → `MatchRequestSent`
- `accept` → `MatchRequestAccepted`, plus a StudentMatch to create
- `decline` → `MatchRequestDeclined`
- `withdraw` (pending → row hard-deleted; no event)
- `unmatch` (→ `voided`, plus the StudentMatch to drop)

`MatchRuleError` is its invariant-violation error; the tRPC router translates
it into a `TRPCError` with the matching code.

### StudentAccount aggregate

The pure state machine for the Trust & Moderation context, mirroring the
Meetup and MatchRequest aggregates. Lives at
`packages/api/src/contexts/moderation/student-account-aggregate.ts`. Each
method takes the loaded student snapshot (plus, for flag-driven transitions,
the flag snapshot) and actor input, and returns the next persistent state,
the flag resolution to persist alongside it, and the domain events to emit.
Lifecycle:

- `suspend` (active → suspended) → `StudentSuspended`, plus the driving
  flag to resolve when acting on a report
- `liftSuspension` (suspended → active) → `SuspensionLifted`
- `remove` (active/suspended → removed, terminal) → `StudentRemoved`;
  idempotent — re-removing is a no-op success with no writes and no events

Guard semantics are canonical across the flag-driven (`suspendStudent` /
`removeStudent`) and direct-admin (`suspendUser` / `removeUser`) procedures:
removed → BAD_REQUEST, already-suspended → CONFLICT, missing student/flag →
NOT_FOUND, resolved flag → CONFLICT (checked before the student guards).

`ModerationRuleError` is its invariant-violation error; the tRPC router
translates it into a `TRPCError` with the matching code.

### Unit of work (`commitAndEmit`)

`packages/api/src/unit-of-work.ts`. The single seam where persistence and
domain events happen together: it runs a transition's writes in one
transaction and inserts one **Outbox** row per buffered event in that same
transaction, so an event exists iff its state change committed. After the
commit it only nudges the **Relay** (`outboxRelay.kick()`); it never calls a
subscriber itself. Every mutation that records an event goes through it —
there is no other way to publish one. `domainEvent(name, payload)` builds a
buffered event checked against `DomainEventMap`. (The transactional rollback is
a Postgres guarantee pg-mem does not emulate — see ADR-0002; it is proven
against real Postgres in `outbox/__tests__/commit-and-emit.pg.test.ts`, which
runs when `TEST_DATABASE_URL` is set, as in CI.)

### Outbox

Table `outbox_event` (`packages/db/src/schema/platform.ts`). One row per
recorded domain event: `name`, `payload` (jsonb — `Date`s become ISO strings
and are revived on delivery), and the delivery bookkeeping — `available_at`
(next attempt), `locked_until` (claim lease), `attempts`, `delivered_to`
(subscriber ids that already succeeded), `processed_at`, `last_error`,
`dead_at` (dead letter). It is also the durable audit trail of every domain
event, including events no subscriber listens to yet.

Events kept without a subscriber (deliberately — each records a distinct fact
and is queryable in the outbox): `LanguageProfileUpdated`,
`InterestProfileUpdated`, `ProfileCompleted` (onboarding submitted / matching
eligible), `StudentProfileCompleted` and `StudentProfileUpdated` (identity
name+surname set for the first time / changed — a different fact from
`ProfileCompleted`, so not a duplicate), `MeetupWithdrawn` and
`AttendanceReported` (the job runner will subscribe), `MessagingAccepted`,
`MessagingDeclined`, `StudentFlagged`. No event was removed: none duplicates
another event's fact.

### Relay

`packages/api/src/outbox/relay.ts`. Delivers outbox rows to **Subscribers**.
`drainOnce` claims due rows with a time-boxed lease (an `UPDATE … WHERE id IN
(due rows) AND <still claimable> RETURNING`, not `SKIP LOCKED`, so pg-mem runs
the same code), then runs each subscriber not yet in `delivered_to`,
sequentially and awaited. All succeed → `processed_at`. Any fail → successes
are recorded, `attempts + 1`, retry after `2^attempts` s (capped at 10 min);
after 8 attempts the row is parked with `dead_at` and logged as
`[outbox] dead`. Delivery is **at-least-once**: a crash between a subscriber's
success and its bookkeeping re-runs it after the lease expires. `startRelay`
polls (1 s) and drains on `kick()`; drains never overlap. It runs in-process in
apps/server for now; a worker role will own it later.

### Subscriber

`Subscriber<K>` (type in `@sip-and-speak/contracts/events`): `{ id, event,
handle(payload, { eventId }) }` — a durable reaction to one event. `id` is
stable (`"notifications.meetupConfirmed"`, `"conversation.suspendConversations"`)
because the relay records it in `delivered_to`; renaming one re-delivers
pending events. Subscribers are plain data with no registration side effects:
`schedulingSubscribers`, `conversationSubscribers`, `moderationSubscribers`
(api — each context reacts by changing only its own tables, ADR-0005) and
`notificationSubscribers` (notifications, which imports contracts, never api —
enforced by the `notifications-never-imports-api` dependency-cruiser rule).
apps/server passes all lists to `createEventBus` (`outbox/bus.ts`, rejects
duplicate ids) and `startRelay`, cascades before notifications.

A subscriber must be idempotent or tolerate a repeat:

- **Cascades** (Scheduling's proposal cancellation, Conversation's
  conversation transitions — on `StudentSuspended`, `SuspensionLifted`,
  `StudentRemoved` and `AccountDeleted`) are status transitions filtered on the _from_ state,
  so a repeat changes nothing and records no event; each also re-checks the
  Student's current status, so a late retry cannot undo a later moderation
  action (e.g. a StudentSuspended retry after the suspension was lifted).
  Each cascade writes through `commitAndEmit`, so cancelling proposals and
  recording `ProposalsCancelledByCascade` commit together.
- **Notifications** accept at-least-once: a push can repeat in the rare
  crash/lease-expiry case. `dispatch` logs and swallows push-transport
  failures, so a notification subscriber only throws (and is retried) when
  loading device tokens fails — before anything was sent.

### Meetup read model

The query side of the Meetup Scheduling context:
`packages/api/src/contexts/scheduling/meetup-read-model.ts`. Owns the
multi-join read queries and view shaping (`listMeetupsForUser`,
`getConfirmedMeetupsForUser`) that the `list` / `getConfirmed` procedures used
to inline. The Meetup aggregate owns the write side; the read model owns the
read side.

### Onboarding wizard gates

Client-side, `apps/native/utils/onboarding-flow.ts`. The onboarding wizard
requires **3–7 interests** (plus ≥1 spoken and ≥1 learning language) to finish
— deliberately STRICTER than the server's matching-eligibility rule (≥1
interest, owned by OnboardingProgression). The server stays the source of truth
for whether a profile is matchable; these gates govern only the wizard UX.
The same module carries the wizard's shared vocabulary (step titles/subtitles,
CEFR `LEVEL_BLOCKS`); interest labels live in `interest-labels.ts` (canonical —
display labels for the server's `user_interest` enum slugs) and flags in
`language-flags.ts`.

### Onboarding view-model

The onboarding wizard is split into three layers so each is testable on its own:

1. **Pure rules** — `apps/native/utils/onboarding-flow.ts` (the gates above,
   `validateOnboardingStep`, `isOnboardingStepComplete`) — no React.
2. **Headless view-model** — `apps/native/hooks/use-onboarding-flow.ts`
   (`useOnboardingFlow`). Owns the step state and per-step advance gates, the
   identity pre-fill / jump-to-step-3 initialisation, the session reset, and
   the mutation cascades — `setIdentityProfile`, finish's
   `upsertProfile` + invalidate + `onFinished`, the header-Skip
   `savePartialProfile` + `onSkipped` — and returns a small view-model.
   Driven directly with `renderHook`.
3. **Presentation** — `apps/native/components/onboarding-wizard.tsx`
   (`OnboardingWizardBody`, `GoldButton`): pure JSX over the hook. BOTH wizard
   surfaces render it: the standalone screen (`app/index.tsx` — routing,
   always-visible partial-save Skip, gold level blocks) and the overlay
   `OnboardingModal` (`components/onboarding-modal.tsx` — `Modal` chrome,
   visibility rule incl. the 2-step identity-only run, step-2-only Skip, dark
   level blocks). Only chrome and genuinely different affordances live in the
   surfaces.

Mirrors the meetup-flow view-model split below.

### Matching read model

The query side of the Matching context:
`packages/api/src/contexts/matching/matching-read-model.ts` (`getRankedCandidates`).
Owns partner discovery — exclusion-list construction, the candidate profiles
(languages and interests batch-loaded by Identity's `getDiscoverableProfiles`),
suspension/deleted-account filtering, staging into the pure `scoreCandidates`
ranker, and cursor pagination — that the `discover` procedure used to inline. The MatchRequest
aggregate owns the write side; this owns the read side. (Mirrors the Meetup
read model.)

### Conversation read model

The query side of the Conversation context:
`packages/api/src/contexts/conversation/chat-read-model.ts`
(`listConversationsForUser`, `unreadCountForUser`, `listEntriesForUser`). Owns
the inbox view shaping (meetup, venue, partner and own-attendance context from
Scheduling's `getMeetupContextForConversations`, `messagingOptIn` enrichment,
locked-phase derivation, per-partner dedupe, phase-rank sort) the `listConversations` / `unreadCount` / `listEntries`
procedures used to inline. Access control stays in the router and stays split —
the read model contains **zero** access logic (see ADR-0004).

### Messaging unlock rule

`isMutuallyOptedIn(responses)` in
`packages/api/src/contexts/conversation/messaging-utils.ts`. Messaging between
two Students unlocks when BOTH participants of a shared meetup responded to the
opt-in prompt with `accept`; a missing response never unlocks. One predicate,
three callers: `respondToOptIn` (open the conversation, #141),
`startConversation` (authorization guard), and
`getMessagingStateForMeetups` (per-meetup state surface). Its sibling
`isOptInDeclineOutcome` names the #142 outcome (both responded, not both
accepted). This names the **unlock** rule only — it is distinct from the
read-vs-send **access** checks, which stay deliberately split per ADR-0004.

### Profile read model

The query side of the Identity context:
`packages/api/src/contexts/identity/profile-read-model.ts` (`getProfileForUser`).
Owns the four-table profile assembly (`languageProfile` + `userLanguage` +
`userInterest` + whitelisted identity fields) the `getMyProfile` procedure used
to inline. The write side — `softDeleteAccount`, `syncMatchingEligibility`,
identity/language/interest mutations — stays in the router; it was already
well-localized. `softDeleteAccount` writes only Identity's tables and `user`,
and records `AccountDeleted`; Scheduling and Conversation clean up their own
rows in subscribers (ADR-0005).

### Notification dispatch seam

`packages/notifications/src/recipe.ts`. `dispatch` is a thin orchestrator over
two pure transforms and two adapters:

- `toDeliveryMessages(recipes, tokensByRecipient)` — pure; flattens recipes ×
  device tokens into the messages to send.
- `staleTokenIds(tickets, tokenIds)` — pure; selects `DeviceNotRegistered`
  tokens to prune.
- `TokenStore` (`getTokenStore` / `setTokenStore`) — the device-token seam,
  mirroring the `Delivery` seam. `DbTokenStore` defers its `@sip-and-speak/db`
  import to call time, so importing the module does not trigger env validation;
  `InMemoryTokenStore` is the test double. Together with `InMemoryDelivery` this
  lets notification tests run with **no** `mock.module` (resolves the ADR-0002
  mock-leak follow-up).

### Meetup flow view-model

The client meetup flow is split into three layers so each is testable on its own:

1. **Pure rules** — `apps/native/utils/meetup-flow.ts`. Transition/validation/date
   helpers for propose / counter-propose / reschedule
   (`validateProposedScheduledAt`, `validateScheduledAt`, `buildSuggestions`,
   `freeSlotsFor`, `pickProposedScheduledAt`, `isValidTimeFormat`) — no React.
2. **Headless view-models** — `apps/native/hooks/use-meetup-flow.ts`
   (`useProposeFlow`, `useRespondFlow`, `useRescheduleFlow`). Each owns the
   flow's state, tRPC queries, and the mutation cascades — which queries
   invalidate, which `Alert` fires, dismiss-vs-confirm, the decline branch on
   `canCounterPropose`, the counter pre-fill — and returns a small view-model.
   Driven directly with `renderHook`, so the orchestration is tested without
   rendering the modal.
3. **Presentation** — `apps/native/components/meetup-flow-modal.tsx`. Pure JSX
   over the hooks (plus the `GoldButton` / `ErrorBanner` / `VenuePicker`
   sub-components).

Server-driven rules (`canCounterPropose`, round limits, available slots) stay
server-owned; the hooks only orchestrate the client calls and the local
date/slot math. Mirrors `onboarding-flow.ts`.

### Profile presentation module

Client-side, `apps/native/utils/profile-presentation.ts` + the single
`apps/native/components/avatar.tsx`. Owns how a person is _shown_:

- `avatarTone(seed)` / `initials(name)` / `firstInitial(name)` — the
  deterministic pastel tone + initials derivation that was copy-pasted across
  the Matches, Chats, Home, partner-profile and card surfaces.
- `profileSections(profile)` — the Speaks/Learning/Topics view data
  (flag emoji, human label, proficiency detail, stable key) for
  `getPartnerProfile`-shaped data. Interest slugs are mapped to labels here,
  once; screens own only chip styling. Consumed by `partner/[id]`,
  `candidate-card`, and `match-card`.
- `Avatar` — one photo-or-initials circle; per-screen size/palette/testID
  differences are props, not forks.

The web partner page (`apps/web/src/routes/partner/$id.tsx`) shows the same
labels via `apps/web/src/utils/interest-labels.ts` — a deliberate tiny
duplicate of the native lookup, since no runtime package is shared between the
two clients (`@sip-and-speak/api` is only type-imported client-side).

### Chats & Meetups list projections

Pure row → view-data projections, extracted from JSX (mirrors
`components/home/home-state.ts` and the meetup-flow view-model split):

- `apps/native/utils/meetup-card-status.ts` — `meetupCardStatus(row)` turns a
  confirmed-meetup row (`isPast`/`hasReported`/`myAttendance`/
  `reschedulePending`/`rescheduleIsFromMe`) into the card's status pill
  (label + tone) and reschedule affordances (label, disabled,
  partner-proposed flag). Used by the Meetups tab and `hero-confirmed`.
- `apps/native/utils/chat-list.ts` — the `ChatEntry` discriminated union as
  served by `chat.listEntries`, `conversationSubtitle(phase, partnerName)`
  (the six locked-conversation phases → subtitle copy), and
  `chatListCounts(entries)`. Used by the Chats tab and the locked-chat screen.

Both screens are thin JSX over these projections; the branch logic is
unit-tested without rendering.

### Contracts package

`packages/contracts` (`@sip-and-speak/contracts`) is the single home for
vocabulary that the server and both clients share. It is pure TypeScript with
zero runtime dependencies, so React Native, the browser and Bun all import it
at runtime. Modules (also subpath exports):

- `interests` — `INTERESTS` (slug + label), `INTEREST_SLUGS` (feeds
  `interestEnum` in api and the `user_interest.interest` column), `InterestSlug`,
  `interestLabel`.
- `languages` — `PROFICIENCY_LEVELS`, `LEARNING_PROFICIENCY_LEVELS`, and the
  language → flag / 2-letter code / native-name lookups.
- `events` — every domain event payload, `DomainEventMap` (name → payload) and
  the `Subscriber` / `SubscriberMap` types, so notifications can react to
  events without importing api. The outbox and relay themselves live in api.
- `push` — `PUSH_TYPES`, `PushType` and the `PushData` union that types each
  push's `data` payload (builders use `satisfies PushData`; native tap routing
  switches over it exhaustively).

What never goes in: runtime dependencies (no zod, drizzle, env, node builtins
or other workspace packages — enforced by the `contracts-is-a-leaf`
dependency-cruiser rule) and server-only logic, which stays in api. Response
shapes are not copied here either: clients infer them from `AppRouter` via
`RouterOutputs` in their `utils/trpc.ts`. Both client tsconfigs enable
`noUncheckedIndexedAccess` like the server, because they compile the router
source with their own options and would otherwise infer non-null types for
`rows[0] ?? null` lookups.
