# ADR 0005 — Bounded-context boundaries are a lint rule

- **Status**: Accepted
- **Date**: 2026-12-09
- **Context tags**: Architecture / all api contexts

## Context

`packages/api/src/contexts/*` split the server into six bounded contexts
(identity, matching, scheduling, conversation, conversation-practice,
moderation), and `packages/db/src/schema/*` gave each one a schema file. But the
split was a habit, not a rule. Any file could import any table, so:

- Identity's `softDeleteAccount` **wrote** `meetup` and `conversation`, and
  `getCandidateComments` read moderation's `studentComment`.
- Matching read identity's profile tables and scheduling's `meetup` /
  `attendanceReport`.
- Scheduling **wrote** matching's `studentMatch` when a meetup completed.
- Conversation read scheduling's `meetup`, `venue` and `attendanceReport`.
- Moderation's cascade subscribers **wrote** `meetup` and `conversation`.

A context that writes another context's table owns that table's invariants
without knowing them. Move 2 of `docs/architecture/target-architecture.html`
asked for the boundary to be enforced.

## Decision

### A context is its `index.ts` plus the tables it owns

1. **Public surface.** Each context's `index.ts` is its only public surface:
   routers (or router factories), public query functions, public command
   functions, outbox subscribers, and public types. Another context — and any
   code outside the contexts (the `routers/` composition root, `apps/server`) —
   imports a context only through that file.
2. **Shared code sits below every context.** `src/lib`, `src/outbox`,
   `src/unit-of-work.ts`, `src/context.ts` and the tRPC init in `src/index.ts`
   may be imported by any context and never import one. Only `routers/` composes
   contexts.
3. **Table ownership.** A context imports only its own schema module, from its
   own subpath (`@sip-and-speak/db/schema/<context>`):

   | Context               | Owns                               |
   | --------------------- | ---------------------------------- |
   | identity              | `schema/identity`, `schema/alumni` |
   | matching              | `schema/matching`                  |
   | scheduling            | `schema/scheduling`                |
   | conversation          | `schema/conversation`              |
   | moderation            | `schema/moderation`                |
   | conversation-practice | none                               |

   `schema/platform` (the outbox) is imported only by the unit of work and the
   relay. The `@sip-and-speak/db` root exports the `db` client and its types,
   never tables; the `schema` barrel and `relations` stay internal to db (the
   client is still built with the full schema, so relational queries work).

### `auth.user` is the shared kernel

Every context reads `user` (`schema/auth`): names, images, `studentStatus`,
`deletedAt`. It is the identity every context already shares, and routing each
name lookup through Identity would add calls without protecting an invariant.
Writes to `user` stay with Identity (profile, soft delete) and Moderation
(`studentStatus`), as before.

### Cross-context reads: the owner's query functions

The owner exports a query function that takes ids (batched — `string[]`, never
one call per row) and an optional `Queryable` (`db` or the caller's `tx`), and
returns plain rows. When a join is needed it happens on the owner's side.
Callers assemble several such results in memory — a read model may call more
than one owner. Examples: identity `getMatchingProfiles(userIds)` /
`getDiscoverableProfiles(viewerId, excludedIds)` / `getLanguagesForUsers(ids)`;
scheduling `getMeetupContextForConversations(userId)` /
`getSharedMeetupIds(a, b)` / `getMeetupParticipants(id)` /
`getMeetupStatsForStudent(id)` / `getActiveMeetupPartnerIds(id)`; conversation
`getMessagingStateForMeetups(userId, meetupIds)`; moderation
`getPublicCommentsForUser(id)`.

### Cross-context writes: a command in the same transaction, or a subscriber

The decision rule:

- **Command with the caller's `tx` (synchronous)** when atomicity with the
  caller's own change is a business invariant — the two writes are one fact.
  The owner exports a command that takes `tx` as its first argument. Example:
  a completed meetup and its `connected` StudentMatch must commit together, so
  Scheduling calls Matching's `promoteMatchOnMomentCompleted(tx, a, b)` inside
  the attendance unit of work.
- **Subscriber on an outbox event (asynchronous, eventual)** when the follow-up
  may lag the cause. The cause records an event in its own unit of work; each
  owner subscribes and changes only its own tables. The outbox makes this
  certain: the event commits with the cause, and the relay retries until each
  subscriber succeeds. Subscribers must be idempotent: filter the update on the
  _from_ state and re-check the Student's current status first, so a late
  retry cannot undo a later moderation action.
  - Moderation's `StudentSuspended` / `SuspensionLifted` / `StudentRemoved`:
    `schedulingSubscribers` cancel the Student's active proposals (still a
    deliberate **bulk** update — not `Meetup.cancel`, which would skip pending
    rows — and still record `ProposalsCancelledByCascade` with the same
    payload); `conversationSubscribers` suspend / re-open / close the
    conversations. Moderation keeps only its own blocklist subscriber.
  - Identity's soft delete records `AccountDeleted { userId, deletedAt }`;
    Scheduling cancels the active proposals (and records
    `ProposalsCancelledByCascade`), Conversation closes the open conversations.

### Upstream reads are injected at the composition root

The context dependency graph must stay acyclic (the `no-circular` rule; an ESM
cycle between router modules also breaks at load time). The direction is
identity ← matching ← scheduling ← conversation, with moderation read by
identity. Two reads point the other way: Matching shows Scheduling's meetup
stats, and Scheduling's meetup list shows Conversation's opt-in state. For
those, the reading context exports a router factory with a small `Deps`
interface (`createMatchingRouter`, `createMeetupRouter`), and `routers/index.ts`
passes the owner's public query in. The AppRouter shape does not change.

### Enforcement

`.dependency-cruiser.cjs` (run by `bun run check:arch`, also in CI):

- `api-context-public-api` — no deep import from one context into another.
- `api-context-public-api-from-outside` — the same for non-context code.
- `api-shared-never-imports-contexts`.
- `api-context-owns-its-tables` (one rule, `$1` group matching on the context
  directory) and `api-identity-owns-its-tables` (identity also owns alumni).
- `api-platform-schema-only-from-outbox`.

`scripts/check-arch.sh` also fails if `packages/db/src/index.ts` re-exports the
schema (`db-root-exports-no-tables`), which dependency-cruiser cannot see.
Tests (`__tests__`, `__test-support__`) are exempt: integration tests seed
fixtures across contexts.

## Consequences

- A context's internals can change freely; only its `index.ts` is a contract.
- Account deletion and the moderation cascades are now **eventual** across
  contexts: right after `deleteAccount` commits, the meetups and conversations
  are unchanged until the relay delivers `AccountDeleted` (in-process, normally
  milliseconds). Integration tests drain the outbox to observe the end state.
- Subscriber ids changed with ownership (`moderation.*` →
  `scheduling.*` / `conversation.*`); the relay re-delivers rows still pending
  for the old ids, which the idempotent cascades absorb.
- Some reads take one extra round trip (e.g. opt-ins are fetched after the
  meetups they belong to, instead of in a join).
- New cross-context needs add a function to the owner's `index.ts` — the lint
  failure points there.
