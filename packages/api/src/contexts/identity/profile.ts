import {
  INTEREST_SLUGS,
  LEARNING_PROFICIENCY_LEVELS,
  PROFICIENCY_LEVELS,
} from "@sip-and-speak/contracts";
import { db } from "@sip-and-speak/db";
import { account, session, user } from "@sip-and-speak/db/schema/auth";
import { conversation } from "@sip-and-speak/db/schema/conversation";
import {
  languageProfile,
  userDeviceToken,
  userInterest,
  userLanguage,
} from "@sip-and-speak/db/schema/identity";
import { studentComment } from "@sip-and-speak/db/schema/moderation";
import { meetup } from "@sip-and-speak/db/schema/scheduling";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray, ne, or } from "drizzle-orm";
import { z } from "zod";
import { protectedProcedure, router } from "../../index";
import type { BufferedEvent, Tx } from "../../unit-of-work";
import { commitAndEmit, domainEvent } from "../../unit-of-work";
import type { OnboardingSnapshot } from "./onboarding-progression";
import {
  OnboardingProgression,
  OnboardingRuleError,
} from "./onboarding-progression";
import { getProfileForUser } from "./profile-read-model";

/**
 * Load the cross-table snapshot the OnboardingProgression aggregate needs.
 * Reads identity + languages + interest count in parallel.
 */
async function loadOnboardingSnapshot(
  userId: string
): Promise<OnboardingSnapshot> {
  const [identityRows, languageRows, interestRows] = await Promise.all([
    db
      .select({ name: user.name, surname: user.surname })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1),
    db
      .select({
        language: userLanguage.language,
        proficiency: userLanguage.proficiency,
        type: userLanguage.type,
      })
      .from(userLanguage)
      .where(eq(userLanguage.userId, userId)),
    db
      .select({ id: userInterest.id })
      .from(userInterest)
      .where(eq(userInterest.userId, userId)),
  ]);
  return {
    identity: {
      name: identityRows[0]?.name ?? null,
      surname: identityRows[0]?.surname ?? null,
    },
    languages: languageRows.map((l) => ({
      language: l.language,
      proficiency: l.proficiency ?? undefined,
      type: l.type as "spoken" | "learning",
    })),
    interestCount: interestRows.length,
  };
}

const interestEnum = z.enum(INTEREST_SLUGS);

const proficiencyEnum = z.enum(PROFICIENCY_LEVELS);

const spokenLanguageSchema = z.object({
  language: z.string(),
  proficiency: proficiencyEnum,
});

const learningProficiencyEnum = z.enum(LEARNING_PROFICIENCY_LEVELS);

const learningLanguageSchema = z.object({
  language: z.string(),
  proficiency: learningProficiencyEnum.optional(),
});

const upsertProfileInput = z.object({
  bio: z.string().max(500).optional(),
  university: z.string().optional(),
  age: z.number().int().min(16).max(99).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  spokenLanguages: z.array(spokenLanguageSchema).min(1),
  learningLanguages: z.array(learningLanguageSchema).min(1),
  interests: z.array(interestEnum).min(1, "Select at least one interest"),
});

const partialProfileInput = z.object({
  bio: z.string().max(500).optional(),
  university: z.string().optional(),
  age: z.number().int().min(16).max(99).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  spokenLanguages: z.array(spokenLanguageSchema).optional(),
  learningLanguages: z.array(learningLanguageSchema).optional(),
  interests: z.array(interestEnum).optional(),
});

/** Translate a rule violation from the aggregate into the matching TRPCError. */
function toTrpcError(err: unknown): never {
  if (err instanceof OnboardingRuleError) {
    throw new TRPCError({ code: err.code, message: err.message });
  }
  throw err;
}

/** Run an onboarding rule check, translating rule violations to TRPCError. */
function decide(fn: () => void): void {
  try {
    fn();
  } catch (err) {
    toTrpcError(err);
  }
}

const PROFILE_FIELDS = [
  "bio",
  "university",
  "age",
  "latitude",
  "longitude",
] as const;

/** The language-profile columns present in a partial update, in column order. */
function pickProfileData(
  input: Partial<Record<(typeof PROFILE_FIELDS)[number], unknown>>
): Record<string, unknown> {
  const profileData: Record<string, unknown> = {};
  for (const key of PROFILE_FIELDS) {
    if (input[key] !== undefined) {
      profileData[key] = input[key];
    }
  }
  return profileData;
}

function assertNoNativeSpokenLearningConflict(
  spokenLanguages: { language: string; proficiency: string }[],
  learningLanguages: { language: string }[]
) {
  decide(() =>
    OnboardingProgression.assertNoNativeSpokenLearningConflict({
      spoken: spokenLanguages,
      learning: learningLanguages,
    })
  );
}

async function syncMatchingEligibility(
  tx: Tx,
  userId: string
): Promise<boolean> {
  // The aggregate only needs language/interest counts here — identity is
  // already enforced elsewhere — so build a minimal snapshot.
  const [languages, interests] = await Promise.all([
    tx
      .select({ type: userLanguage.type })
      .from(userLanguage)
      .where(eq(userLanguage.userId, userId)),
    tx
      .select({ id: userInterest.id })
      .from(userInterest)
      .where(eq(userInterest.userId, userId))
      .limit(1),
  ]);

  // Identity is not part of the matching-eligibility rule, so we feed the
  // aggregate stub values for name/surname. `evaluate` returns the same
  // `matchingEligible` flag regardless.
  const snapshot: OnboardingSnapshot = {
    identity: { name: "x", surname: "x" },
    languages: languages.map((l) => ({
      language: "",
      type: l.type as "spoken" | "learning",
    })),
    interestCount: interests.length,
  };
  const isEligible = OnboardingProgression.evaluate(snapshot).matchingEligible;

  await tx
    .update(languageProfile)
    .set({ onboardingComplete: isEligible })
    .where(eq(languageProfile.userId, userId));

  return isEligible;
}

/**
 * #447/#446 — Soft-delete an account.
 *
 * Hard-deleting the user row used to cascade away every meetup and conversation,
 * which broke the *other* party's history and silently skipped the meetup
 * `cancelled` transition. Instead we keep the row and:
 *   1. Cancel in-progress meetups (pending/confirmed) and notify the partners
 *      (reusing the `ProposalsCancelledByCascade` cascade the moderation context
 *      already wires to push notifications).
 *   2. Close open conversations (read-only, history preserved).
 *   3. Remove the user from the matching pool.
 *   4. Scrub PII and stamp `deletedAt` so every surface treats them as an
 *      unavailable/placeholder user.
 *   5. Revoke auth (sessions, credentials, device tokens) so the account can no
 *      longer be accessed.
 *
 * Exported for integration testing.
 */
export function softDeleteAccount(userId: string): Promise<void> {
  const now = new Date();

  // One transaction: a crash half-way must never leave a scrubbed user with
  // live meetups, or cancelled meetups without the partners' cascade event.
  return commitAndEmit(async (tx) => {
    const events: BufferedEvent[] = [];

    // 1. Cancel in-progress meetups and collect the affected partners.
    const cancelled = await tx
      .update(meetup)
      .set({ status: "cancelled" })
      .where(
        and(
          or(eq(meetup.proposerId, userId), eq(meetup.receiverId, userId)),
          inArray(meetup.status, ["pending", "confirmed"])
        )
      )
      .returning({
        proposerId: meetup.proposerId,
        receiverId: meetup.receiverId,
      });

    if (cancelled.length > 0) {
      const peerIds = [
        ...new Set(
          cancelled.map((m) =>
            m.proposerId === userId ? m.receiverId : m.proposerId
          )
        ),
      ];
      events.push(
        domainEvent("ProposalsCancelledByCascade", {
          targetId: userId,
          peerIds,
        })
      );
    }

    // 2. Close any open conversations — history stays, but they become read-only.
    await tx
      .update(conversation)
      .set({ status: "closed" })
      .where(
        and(
          or(
            eq(conversation.user1Id, userId),
            eq(conversation.user2Id, userId)
          ),
          eq(conversation.status, "open")
        )
      );

    // 3. Drop out of the matching pool.
    await tx
      .update(languageProfile)
      .set({ onboardingComplete: false })
      .where(eq(languageProfile.userId, userId));

    // 4. Scrub PII and mark soft-deleted. The email is anonymized but kept
    //    unique (the column has a unique constraint) so the original address
    //    can later re-register.
    await tx
      .update(user)
      .set({
        deletedAt: now,
        studentStatus: "removed",
        name: "Deleted user",
        surname: null,
        image: null,
        email: `deleted+${userId}@deleted.invalid`,
        emailVerified: false,
      })
      .where(eq(user.id, userId));

    // 5. Revoke all access for the account.
    await tx.delete(session).where(eq(session.userId, userId));
    await tx.delete(account).where(eq(account.userId, userId));
    await tx.delete(userDeviceToken).where(eq(userDeviceToken.userId, userId));

    return { result: undefined, events };
  });
}

const setIdentityProfileInput = z.object({
  name: z.string().trim().min(1, "Name is required"),
  surname: z.string().trim().min(1, "Surname is required"),
  imageUrl: z.string().optional(),
});

export const profileRouter = router({
  setIdentityProfile: protectedProcedure
    .input(setIdentityProfileInput)
    .mutation(({ ctx, input }) => {
      const userId = ctx.session.user.id;

      return commitAndEmit(async (tx) => {
        const existing = await tx
          .select({ surname: user.surname })
          .from(user)
          .where(eq(user.id, userId))
          .limit(1);

        const previousSurname = existing[0]?.surname ?? null;

        await tx
          .update(user)
          .set({
            name: input.name,
            surname: input.surname,
            image: input.imageUrl ?? null,
          })
          .where(eq(user.id, userId));

        const event =
          previousSurname === null
            ? domainEvent("StudentProfileCompleted", {
                userId,
                completedAt: new Date(),
              })
            : domainEvent("StudentProfileUpdated", {
                userId,
                updatedAt: new Date(),
              });

        return { result: { success: true }, events: [event] };
      });
    }),

  // Read assembly lives in the Identity read model (mirrors the Meetup read
  // model): the multi-table fetch + shaping for the Student's own profile.
  getMyProfile: protectedProcedure.query(({ ctx }) =>
    getProfileForUser(ctx.session.user.id)
  ),

  upsertProfile: protectedProcedure
    .input(upsertProfileInput)
    .mutation(({ ctx, input }) => {
      const userId = ctx.session.user.id;

      assertNoNativeSpokenLearningConflict(
        input.spokenLanguages,
        input.learningLanguages
      );

      return commitAndEmit(async (tx) => {
        // Upsert language profile
        const existing = await tx.query.languageProfile.findFirst({
          where: eq(languageProfile.userId, userId),
        });

        if (existing) {
          await tx
            .update(languageProfile)
            .set({
              bio: input.bio,
              university: input.university,
              age: input.age,
              latitude: input.latitude,
              longitude: input.longitude,
              onboardingComplete: true,
            })
            .where(eq(languageProfile.userId, userId));
        } else {
          await tx.insert(languageProfile).values({
            userId,
            bio: input.bio,
            university: input.university,
            age: input.age,
            latitude: input.latitude,
            longitude: input.longitude,
            onboardingComplete: true,
          });
        }

        // Replace languages
        await tx.delete(userLanguage).where(eq(userLanguage.userId, userId));

        const languageRows = [
          ...input.spokenLanguages.map((l) => ({
            userId,
            language: l.language,
            type: "spoken" as const,
            proficiency: l.proficiency,
          })),
          ...input.learningLanguages.map((l) => ({
            userId,
            language: l.language,
            type: "learning" as const,
            proficiency: l.proficiency ?? null,
          })),
        ];

        if (languageRows.length > 0) {
          await tx.insert(userLanguage).values(languageRows);
        }

        // Replace interests
        await tx.delete(userInterest).where(eq(userInterest.userId, userId));

        if (input.interests.length > 0) {
          await tx.insert(userInterest).values(
            input.interests.map((interest) => ({
              userId,
              interest,
            }))
          );
        }

        return {
          result: { success: true },
          events: [
            domainEvent("LanguageProfileUpdated", {
              userId,
              changedAt: new Date(),
            }),
          ],
        };
      });
    }),

  savePartialProfile: protectedProcedure
    .input(partialProfileInput)
    .mutation(({ ctx, input }) => {
      const userId = ctx.session.user.id;

      if (input.spokenLanguages && input.learningLanguages) {
        assertNoNativeSpokenLearningConflict(
          input.spokenLanguages,
          input.learningLanguages
        );
      }

      return commitAndEmit(async (tx) => {
        // Upsert language profile (without setting onboardingComplete)
        const existing = await tx.query.languageProfile.findFirst({
          where: eq(languageProfile.userId, userId),
        });

        const profileData = pickProfileData(input);

        if (existing) {
          if (Object.keys(profileData).length > 0) {
            await tx
              .update(languageProfile)
              .set(profileData)
              .where(eq(languageProfile.userId, userId));
          }
        } else {
          await tx.insert(languageProfile).values({
            userId,
            ...profileData,
          });
        }

        // Replace languages if provided
        if (input.spokenLanguages || input.learningLanguages) {
          await tx.delete(userLanguage).where(eq(userLanguage.userId, userId));

          const languageRows = [
            ...(input.spokenLanguages ?? []).map((l) => ({
              userId,
              language: l.language,
              type: "spoken" as const,
              proficiency: l.proficiency,
            })),
            ...(input.learningLanguages ?? []).map((l) => ({
              userId,
              language: l.language,
              type: "learning" as const,
              proficiency: l.proficiency ?? null,
            })),
          ];

          if (languageRows.length > 0) {
            await tx.insert(userLanguage).values(languageRows);
          }
        }

        // Replace interests if provided
        if (input.interests) {
          await tx.delete(userInterest).where(eq(userInterest.userId, userId));

          if (input.interests.length > 0) {
            await tx.insert(userInterest).values(
              input.interests.map((interest) => ({
                userId,
                interest,
              }))
            );
          }
        }

        const languagesChanged = Boolean(
          input.spokenLanguages || input.learningLanguages
        );
        return {
          result: { success: true },
          events: languagesChanged
            ? [
                domainEvent("LanguageProfileUpdated", {
                  userId,
                  changedAt: new Date(),
                }),
              ]
            : [],
        };
      });
    }),

  getOnboardingStatus: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const [profile, snapshot] = await Promise.all([
      db.query.languageProfile.findFirst({
        where: eq(languageProfile.userId, userId),
        columns: { onboardingComplete: true },
      }),
      loadOnboardingSnapshot(userId),
    ]);

    const state = OnboardingProgression.evaluate(snapshot);
    return {
      complete: profile?.onboardingComplete ?? false,
      hasProfile: profile !== undefined,
      identityProfileComplete: state.identityComplete,
      // New surface: which phase the Student is in + what's still missing.
      phase: state.phase,
      missingFields: state.missingFields,
    };
  }),

  submitProfile: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const [snapshot, existing] = await Promise.all([
      loadOnboardingSnapshot(userId),
      db.query.languageProfile.findFirst({
        where: eq(languageProfile.userId, userId),
        columns: { onboardingComplete: true },
      }),
    ]);

    decide(() => OnboardingProgression.assertCanSubmit(snapshot));

    const wasAlreadyEligible = existing?.onboardingComplete ?? false;

    return commitAndEmit(async (tx) => {
      if (existing) {
        await tx
          .update(languageProfile)
          .set({ onboardingComplete: true })
          .where(eq(languageProfile.userId, userId));
      } else {
        await tx
          .insert(languageProfile)
          .values({ userId, onboardingComplete: true });
      }

      return {
        result: { success: true },
        events: wasAlreadyEligible
          ? []
          : [
              domainEvent("ProfileCompleted", {
                userId,
                completedAt: new Date(),
              }),
            ],
      };
    });
  }),

  upsertLanguage: protectedProcedure
    .input(
      z.object({
        language: z.string(),
        type: z.enum(["spoken", "learning"]),
        proficiency: z
          .enum(["beginner", "intermediate", "advanced", "native"])
          .optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      if (input.type === "learning") {
        // Reject if the language is already native-spoken
        const nativeRow = await db
          .select()
          .from(userLanguage)
          .where(
            and(
              eq(userLanguage.userId, userId),
              eq(userLanguage.language, input.language),
              eq(userLanguage.type, "spoken")
            )
          );
        if (nativeRow.some((r) => r.proficiency === "native")) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `You already speak ${input.language} natively. Remove it from spoken first.`,
          });
        }
      }

      return commitAndEmit(async (tx) => {
        if (input.type === "spoken" && input.proficiency === "native") {
          // Auto-remove from learning to enforce the constraint
          await tx
            .delete(userLanguage)
            .where(
              and(
                eq(userLanguage.userId, userId),
                eq(userLanguage.language, input.language),
                eq(userLanguage.type, "learning")
              )
            );
        }

        const existing = await tx
          .select()
          .from(userLanguage)
          .where(
            and(
              eq(userLanguage.userId, userId),
              eq(userLanguage.language, input.language),
              eq(userLanguage.type, input.type)
            )
          );

        if (existing.length > 0) {
          await tx
            .update(userLanguage)
            .set({ proficiency: input.proficiency ?? null })
            .where(
              and(
                eq(userLanguage.userId, userId),
                eq(userLanguage.language, input.language),
                eq(userLanguage.type, input.type)
              )
            );
        } else {
          await tx.insert(userLanguage).values({
            userId,
            language: input.language,
            type: input.type,
            proficiency: input.proficiency ?? null,
          });
        }

        await syncMatchingEligibility(tx, userId);
        return {
          result: { success: true },
          events: [
            domainEvent("LanguageProfileUpdated", {
              userId,
              changedAt: new Date(),
            }),
          ],
        };
      });
    }),

  removeLanguage: protectedProcedure
    .input(
      z.object({
        language: z.string(),
        type: z.enum(["spoken", "learning"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Every category must always retain at least one language (mirrors the
      // onboarding invariant). Only guard when the language actually exists in
      // the category — removing a non-existent one is a harmless no-op.
      const ofType = await db
        .select()
        .from(userLanguage)
        .where(
          and(
            eq(userLanguage.userId, userId),
            eq(userLanguage.type, input.type)
          )
        );

      const removingExisting = ofType.some(
        (r) => r.language === input.language
      );
      if (removingExisting) {
        decide(() =>
          OnboardingProgression.assertCanRemoveLanguage(
            input.type,
            ofType.length
          )
        );
      }

      return commitAndEmit(async (tx) => {
        await tx
          .delete(userLanguage)
          .where(
            and(
              eq(userLanguage.userId, userId),
              eq(userLanguage.language, input.language),
              eq(userLanguage.type, input.type)
            )
          );

        await syncMatchingEligibility(tx, userId);
        return {
          result: { success: true },
          events: [
            domainEvent("LanguageProfileUpdated", {
              userId,
              changedAt: new Date(),
            }),
          ],
        };
      });
    }),

  toggleInterest: protectedProcedure
    .input(z.object({ interest: interestEnum }))
    .mutation(({ ctx, input }) => {
      const userId = ctx.session.user.id;

      return commitAndEmit(async (tx) => {
        const existing = await tx
          .select()
          .from(userInterest)
          .where(
            and(
              eq(userInterest.userId, userId),
              eq(userInterest.interest, input.interest)
            )
          );

        if (existing.length > 0) {
          await tx
            .delete(userInterest)
            .where(
              and(
                eq(userInterest.userId, userId),
                eq(userInterest.interest, input.interest)
              )
            );
        } else {
          await tx
            .insert(userInterest)
            .values({ userId, interest: input.interest });
        }

        await syncMatchingEligibility(tx, userId);
        return {
          result: { success: true },
          events: [
            domainEvent("InterestProfileUpdated", {
              userId,
              changedAt: new Date(),
            }),
          ],
        };
      });
    }),

  registerDeviceToken: protectedProcedure
    .input(
      z.object({
        token: z.string(),
        platform: z.enum(["ios", "android", "web"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Remove token from any other user (same physical device, different account)
      await db
        .delete(userDeviceToken)
        .where(
          and(
            eq(userDeviceToken.token, input.token),
            ne(userDeviceToken.userId, userId)
          )
        );

      // Upsert: update if (userId, token) exists, insert otherwise
      await db
        .insert(userDeviceToken)
        .values({ userId, token: input.token, platform: input.platform })
        .onConflictDoUpdate({
          target: [userDeviceToken.userId, userDeviceToken.token],
          set: { platform: input.platform, updatedAt: new Date() },
        });

      return { success: true };
    }),

  getCandidateComments: protectedProcedure
    .input(z.object({ candidateUserId: z.string() }))
    .query(async ({ input }) => {
      const comments = await db
        .select({
          id: studentComment.id,
          content: studentComment.content,
          createdAt: studentComment.createdAt,
          authorName: user.name,
        })
        .from(studentComment)
        .leftJoin(user, eq(studentComment.authorId, user.id))
        .where(eq(studentComment.targetId, input.candidateUserId))
        .orderBy(studentComment.createdAt);

      return comments.map((c) => ({
        authorName: c.authorName ?? "Former Student",
        content: c.content,
        createdAt: c.createdAt.toISOString(),
      }));
    }),

  // #447/#446 — account deletion is a SOFT delete. We retain the user row so
  // existing conversations and meetup history don't break or vanish for the
  // other party; instead the row is scrubbed of PII and marked `deletedAt`.
  // The destructive client confirm is the guard, so no input here.
  deleteAccount: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    await softDeleteAccount(userId);
    console.info("[AccountDeleted]", { userId });
    return { success: true as const };
  }),
});
