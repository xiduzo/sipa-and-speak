// Pure profile → view-data shaping shared by every surface that renders a
// person: the Speaks/Learning/Topics sections. Avatar tone + initials live in
// `@/shared/ui/avatar-presentation`. No React — mirrors the extracted-
// projection pattern of `features/home/home-state.ts`.

import { getLanguageFlag, interestLabel } from "@sip-and-speak/contracts";

export interface ProfileSectionItem {
  /** Proficiency for spoken languages; null otherwise. */
  detail: string | null;
  /** Language flag emoji; null for topics. */
  flag: string | null;
  /** Human label — language name or interest label (never a raw slug). */
  label: string;
  /** Stable identity — language name or interest slug. Use as list key. */
  value: string;
}

export interface ProfileSection {
  items: ProfileSectionItem[];
  title: string;
}

export interface ProfileSections {
  learning: ProfileSection;
  speaks: ProfileSection;
  topics: ProfileSection;
}

export interface ProfileSectionsInput {
  interests: string[];
  learningLanguages: string[];
  spokenLanguages: { language: string; proficiency: string | null }[];
}

/**
 * The Speaks/Learning/Topics view data for a partner profile. Screens own
 * chip styling and how much of each item they show ({flag} {label} {detail}
 * vs just {label}); the mapping from raw profile data to human labels lives
 * here, once.
 */
export function profileSections(
  profile: ProfileSectionsInput
): ProfileSections {
  return {
    speaks: {
      title: "Speaks",
      items: profile.spokenLanguages.map((l) => ({
        value: l.language,
        label: l.language,
        flag: getLanguageFlag(l.language),
        detail: l.proficiency,
      })),
    },
    learning: {
      title: "Learning",
      items: profile.learningLanguages.map((language) => ({
        value: language,
        label: language,
        flag: getLanguageFlag(language),
        detail: null,
      })),
    },
    topics: {
      title: "Topics",
      items: profile.interests.map((topic) => ({
        value: topic,
        label: interestLabel(topic),
        flag: null,
        detail: null,
      })),
    },
  };
}
