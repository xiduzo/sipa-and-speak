import { colors } from "@/shared/colors";

export const WARM_BROWN = "#2C1810";

export const MUTED = "#8A7570";

export const CARD_BG = "#EDE5DC";

export const BORDER = "#D9C9BC";

export const BG = "#F5EFE8";

export function continueButtonColor(
  isDisabled: boolean,
  pressed: boolean
): string {
  if (isDisabled) {
    return colors.mutedText;
  }
  return pressed ? colors.brandForegroundPressed : WARM_BROWN;
}

export const DETAIL_MAX = 450;

export const REASONS = [
  {
    key: "OFFENSIVE_LANGUAGE" as const,
    label: "They didn't show up",
    emoji: "⏰",
  },
  {
    key: "INAPPROPRIATE_BEHAVIOR" as const,
    label: "Behaviour made me uncomfortable",
    emoji: "⚠️",
  },
  { key: "SPAM" as const, label: "Profile seems fake", emoji: "🎭" },
  {
    key: "HARASSMENT" as const,
    label: "Pushed beyond language exchange",
    emoji: "✋",
  },
  { key: "OTHER" as const, label: "Something else", isText: true },
] as const;

export type FlagReason = (typeof REASONS)[number]["key"];
