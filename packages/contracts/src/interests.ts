/**
 * Interest vocabulary. The slug is what the server stores (the
 * `user_interest.interest` column) and validates (`interestEnum` in api); the
 * label is what clients show.
 */
export const INTERESTS = [
  { value: "modern_art", label: "Art" },
  { value: "tech_coding", label: "Tech" },
  { value: "jazz_music", label: "Music" },
  { value: "culinary_arts", label: "Cooking" },
  { value: "sustainability", label: "Sustainability" },
  { value: "cinephile", label: "Film" },
  { value: "cosmology", label: "Science" },
  { value: "photography", label: "Photography" },
  { value: "board_games", label: "Board games" },
  { value: "hiking_outdoors", label: "Hiking" },
  { value: "yoga_wellness", label: "Yoga" },
  { value: "literature", label: "Books" },
  { value: "entrepreneurship", label: "Startups" },
  { value: "design_architecture", label: "Design" },
  { value: "travel", label: "Travel" },
  { value: "gaming", label: "Gaming" },
  { value: "fitness_sports", label: "Fitness" },
  { value: "philosophy", label: "Philosophy" },
  { value: "theatre", label: "Theatre" },
  { value: "grocery_shopping", label: "Grocery shopping" },
  { value: "family_conversations", label: "Family" },
  { value: "pronunciation_practice", label: "Pronunciation" },
] as const;

/** A server interest slug. */
export type InterestSlug = (typeof INTERESTS)[number]["value"];

/**
 * Every interest slug, in `INTERESTS` order, typed as a non-empty tuple so it
 * feeds `z.enum` and drizzle text enums directly.
 */
export const INTEREST_SLUGS = INTERESTS.map(
  (i) => i.value
) as unknown as readonly [InterestSlug, ...InterestSlug[]];

const INTEREST_LABELS: ReadonlyMap<string, string> = new Map(
  INTERESTS.map((i) => [i.value, i.label])
);

/** The human label for an interest slug; unknown slugs are returned as-is. */
export function interestLabel(slug: string): string {
  return INTEREST_LABELS.get(slug) ?? slug;
}
