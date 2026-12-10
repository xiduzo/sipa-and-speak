import type { LearningProficiency } from "@sip-and-speak/contracts";

/**
 * CEFR proficiency blocks rendered under each selected language — on the
 * profile tab and in the onboarding wizard that first builds the profile.
 */
export const LEVEL_BLOCKS: {
  value: LearningProficiency;
  label: string;
  sub: string;
}[] = [
  { value: "beginner", label: "A1–A2", sub: "Beginner" },
  { value: "intermediate", label: "B1–B2", sub: "Intermediate" },
  { value: "advanced", label: "C1–C2", sub: "Advanced" },
];
