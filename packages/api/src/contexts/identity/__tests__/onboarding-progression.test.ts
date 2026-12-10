import { describe, expect, it } from "bun:test";
import type { OnboardingSnapshot } from "../onboarding-progression";
import {
  OnboardingProgression,
  OnboardingRuleError,
} from "../onboarding-progression";

const INCOMPLETE_RE = /incomplete/u;
const AT_LEAST_ONE_LANGUAGE_IN_RE = /at least one language in this category/u;
const NATIVE_SPOKEN_LANGUAGE_S_AS_RE =
  /native-spoken language\(s\) as learning: en/u;

function snapshot(
  overrides: Partial<OnboardingSnapshot> = {}
): OnboardingSnapshot {
  return {
    identity: { name: "Ada", surname: "Lovelace" },
    languages: [
      { language: "en", proficiency: "native", type: "spoken" },
      { language: "nl", proficiency: "beginner", type: "learning" },
    ],
    interestCount: 1,
    ...overrides,
  };
}

describe("OnboardingProgression.evaluate", () => {
  it("Registering when name/surname missing", () => {
    const s = OnboardingProgression.evaluate(
      snapshot({ identity: { name: null, surname: null } })
    );
    expect(s.phase).toBe("Registering");
    expect(s.identityComplete).toBe(false);
    expect(s.matchingEligible).toBe(false);
    expect(s.missingFields).toContain("name");
    expect(s.missingFields).toContain("surname");
  });

  it("IdentitySet when identity present but profile incomplete (no interest)", () => {
    const s = OnboardingProgression.evaluate(snapshot({ interestCount: 0 }));
    expect(s.phase).toBe("IdentitySet");
    expect(s.identityComplete).toBe(true);
    expect(s.matchingEligible).toBe(false);
    expect(s.missingFields).toEqual(["interest"]);
  });

  it("IdentitySet when no learning language", () => {
    const s = OnboardingProgression.evaluate(
      snapshot({
        languages: [{ language: "en", proficiency: "native", type: "spoken" }],
      })
    );
    expect(s.phase).toBe("IdentitySet");
    expect(s.missingFields).toEqual(["learning"]);
  });

  it("Submitted when identity + spoken + learning + interest all present", () => {
    const s = OnboardingProgression.evaluate(snapshot());
    expect(s.phase).toBe("Submitted");
    expect(s.matchingEligible).toBe(true);
    expect(s.missingFields).toEqual([]);
  });

  it("treats whitespace-only name as missing", () => {
    const s = OnboardingProgression.evaluate(
      snapshot({ identity: { name: "   ", surname: "Lovelace" } })
    );
    expect(s.phase).toBe("Registering");
    expect(s.missingFields).toContain("name");
  });
});

describe("OnboardingProgression.assertCanSubmit", () => {
  it("passes when all three categories are present", () => {
    expect(() =>
      OnboardingProgression.assertCanSubmit(snapshot())
    ).not.toThrow();
  });

  it("throws when no spoken language", () => {
    expect(() =>
      OnboardingProgression.assertCanSubmit(
        snapshot({
          languages: [
            { language: "nl", proficiency: "beginner", type: "learning" },
          ],
        })
      )
    ).toThrow(OnboardingRuleError);
  });

  it("throws when no interest", () => {
    expect(() =>
      OnboardingProgression.assertCanSubmit(snapshot({ interestCount: 0 }))
    ).toThrow(INCOMPLETE_RE);
  });
});

describe("OnboardingProgression.assertCanRemoveLanguage", () => {
  it("throws when removing the last language in a category", () => {
    expect(() =>
      OnboardingProgression.assertCanRemoveLanguage("spoken", 1)
    ).toThrow(OnboardingRuleError);
    expect(() =>
      OnboardingProgression.assertCanRemoveLanguage("learning", 1)
    ).toThrow(AT_LEAST_ONE_LANGUAGE_IN_RE);
  });

  it("throws defensively when the category is already empty", () => {
    expect(() =>
      OnboardingProgression.assertCanRemoveLanguage("spoken", 0)
    ).toThrow(OnboardingRuleError);
  });

  it("passes when more than one language remains", () => {
    expect(() =>
      OnboardingProgression.assertCanRemoveLanguage("spoken", 2)
    ).not.toThrow();
    expect(() =>
      OnboardingProgression.assertCanRemoveLanguage("learning", 5)
    ).not.toThrow();
  });
});

describe("OnboardingProgression.assertNoNativeSpokenLearningConflict", () => {
  it("passes when no overlap", () => {
    expect(() =>
      OnboardingProgression.assertNoNativeSpokenLearningConflict({
        spoken: [{ language: "en", proficiency: "native" }],
        learning: [{ language: "nl" }],
      })
    ).not.toThrow();
  });

  it("throws when a native-spoken language is also being learned", () => {
    expect(() =>
      OnboardingProgression.assertNoNativeSpokenLearningConflict({
        spoken: [{ language: "en", proficiency: "native" }],
        learning: [{ language: "en" }],
      })
    ).toThrow(NATIVE_SPOKEN_LANGUAGE_S_AS_RE);
  });

  it("ignores non-native spoken proficiency", () => {
    expect(() =>
      OnboardingProgression.assertNoNativeSpokenLearningConflict({
        spoken: [{ language: "en", proficiency: "advanced" }],
        learning: [{ language: "en" }],
      })
    ).not.toThrow();
  });
});
