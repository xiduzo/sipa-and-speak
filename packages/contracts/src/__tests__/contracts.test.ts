import { describe, expect, it } from "bun:test";
import { INTEREST_SLUGS, INTERESTS, interestLabel } from "../interests";
import {
  getLanguageCode,
  getLanguageFlag,
  LEARNING_PROFICIENCY_LEVELS,
  PROFICIENCY_LEVELS,
} from "../languages";
import type { PushData, PushType } from "../push";
import { isPushType, PUSH_TYPES } from "../push";

// Compile-time: every PushData variant has a PUSH_TYPES entry (the reverse is
// enforced by `satisfies` in push.ts).
const everyPushDataTypeIsListed: [Exclude<PushData["type"], PushType>] extends [
  never,
]
  ? true
  : false = true;

describe("interests", () => {
  it("INTEREST_SLUGS lists every INTERESTS slug in order", () => {
    expect([...INTEREST_SLUGS]).toEqual(INTERESTS.map((i) => i.value));
  });

  it("slugs are unique", () => {
    expect(new Set(INTEREST_SLUGS).size).toBe(INTEREST_SLUGS.length);
  });

  it("interestLabel returns the label for a known slug", () => {
    expect(interestLabel("cinephile")).toBe("Film");
  });

  it("interestLabel falls back to the slug itself when unknown", () => {
    expect(interestLabel("underwater_basket_weaving")).toBe(
      "underwater_basket_weaving"
    );
  });
});

describe("languages", () => {
  it("learning levels are spoken levels without native", () => {
    expect([...LEARNING_PROFICIENCY_LEVELS]).toEqual(
      PROFICIENCY_LEVELS.filter((l) => l !== "native")
    );
  });

  it("falls back for unknown languages", () => {
    expect(getLanguageFlag("Klingon")).toBe("🏳️");
    expect(getLanguageCode("Klingon")).toBe("KL");
  });
});

describe("push", () => {
  it("PUSH_TYPES are unique", () => {
    expect(everyPushDataTypeIsListed).toBe(true);
    expect(new Set(PUSH_TYPES).size).toBe(PUSH_TYPES.length);
  });

  it("isPushType narrows only known types", () => {
    expect(isPushType("match_accepted")).toBe(true);
    expect(isPushType("nope")).toBe(false);
    expect(isPushType(undefined)).toBe(false);
  });
});
