/**
 * Identity's public read surface for other contexts (ADR-0005).
 *
 * Matching ranks and shows profiles, but Identity owns the language profile,
 * the language list and the interests. These functions batch by id array (no
 * N+1) and return plain rows, so callers never touch the identity tables.
 */
import { db } from "@sip-and-speak/db";
import {
  languageProfile,
  userInterest,
  userLanguage,
} from "@sip-and-speak/db/schema/identity";
import { and, eq, inArray, ne, notInArray } from "drizzle-orm";
import type { Queryable } from "../../unit-of-work";

type LanguageRow = typeof userLanguage.$inferSelect;
type InterestRow = typeof userInterest.$inferSelect;

/** A Student's language profile, languages and interests, as Matching uses them. */
export interface MatchingProfile {
  age: number | null;
  bio: string | null;
  interests: InterestRow["interest"][];
  latitude: number | null;
  learningLanguages: string[];
  longitude: number | null;
  onboardingComplete: boolean;
  spokenLanguages: {
    language: string;
    proficiency: LanguageRow["proficiency"];
  }[];
  university: string | null;
  userId: string;
}

/** Spoken and learning language names per user, in stored order. */
export interface UserLanguages {
  learning: string[];
  spoken: string[];
}

function groupByUser<T extends { userId: string }>(
  rows: T[]
): Map<string, T[]> {
  const byUser = new Map<string, T[]>();
  for (const row of rows) {
    const list = byUser.get(row.userId) ?? [];
    list.push(row);
    byUser.set(row.userId, list);
  }
  return byUser;
}

async function assembleProfiles(
  q: Queryable,
  profiles: (typeof languageProfile.$inferSelect)[]
): Promise<MatchingProfile[]> {
  if (profiles.length === 0) {
    return [];
  }
  const userIds = profiles.map((p) => p.userId);
  const [languages, interests] = await Promise.all([
    q.select().from(userLanguage).where(inArray(userLanguage.userId, userIds)),
    q.select().from(userInterest).where(inArray(userInterest.userId, userIds)),
  ]);
  const langByUser = groupByUser(languages);
  const interestByUser = groupByUser(interests);
  return profiles.map((profile) => {
    const langs = langByUser.get(profile.userId) ?? [];
    return {
      userId: profile.userId,
      bio: profile.bio,
      university: profile.university,
      age: profile.age,
      latitude: profile.latitude,
      longitude: profile.longitude,
      onboardingComplete: profile.onboardingComplete,
      spokenLanguages: langs
        .filter((l) => l.type === "spoken")
        .map((l) => ({ language: l.language, proficiency: l.proficiency })),
      learningLanguages: langs
        .filter((l) => l.type === "learning")
        .map((l) => l.language),
      interests: (interestByUser.get(profile.userId) ?? []).map(
        (i) => i.interest
      ),
    };
  });
}

/**
 * The matching profiles of `userIds` that have a language profile. A user
 * without one is absent from the result.
 */
export async function getMatchingProfiles(
  userIds: string[],
  q: Queryable = db
): Promise<MatchingProfile[]> {
  if (userIds.length === 0) {
    return [];
  }
  const profiles = await q
    .select()
    .from(languageProfile)
    .where(inArray(languageProfile.userId, userIds));
  return assembleProfiles(q, profiles);
}

/**
 * Every matching-eligible profile (onboarding complete) other than the
 * viewer's and the excluded users'. The filter runs on Identity's side so
 * discovery does not load the whole pool to drop most of it.
 */
export async function getDiscoverableProfiles(
  viewerId: string,
  excludedUserIds: string[],
  q: Queryable = db
): Promise<MatchingProfile[]> {
  const profiles = await q
    .select()
    .from(languageProfile)
    .where(
      and(
        ne(languageProfile.userId, viewerId),
        eq(languageProfile.onboardingComplete, true),
        excludedUserIds.length > 0
          ? notInArray(languageProfile.userId, excludedUserIds)
          : undefined
      )
    );
  return assembleProfiles(q, profiles);
}

/** Spoken and learning languages of each of `userIds` (empty lists if none). */
export async function getLanguagesForUsers(
  userIds: string[],
  q: Queryable = db
): Promise<Map<string, UserLanguages>> {
  const result = new Map<string, UserLanguages>(
    userIds.map((id) => [id, { spoken: [], learning: [] }])
  );
  if (userIds.length === 0) {
    return result;
  }
  const rows = await q
    .select({
      userId: userLanguage.userId,
      language: userLanguage.language,
      type: userLanguage.type,
    })
    .from(userLanguage)
    .where(inArray(userLanguage.userId, userIds));
  for (const row of rows) {
    const entry = result.get(row.userId);
    if (entry) {
      entry[row.type === "spoken" ? "spoken" : "learning"].push(row.language);
    }
  }
  return result;
}
