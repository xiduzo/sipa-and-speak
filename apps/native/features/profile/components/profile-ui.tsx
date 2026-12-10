import { Text } from "react-native";

import { colors } from "@/shared/colors";

export const GOLD = "#F2C94C";
export const BORDER = "#D9C9BC";
export const MIN_INTERESTS = 3;
export const MAX_INTERESTS = 7;

export function SectionLabel({ children }: { children: string }) {
  return (
    <Text
      className="font-manrope-semi mb-3 text-[11px] tracking-[2px] uppercase"
      style={{ color: colors.mutedText }}
    >
      {children}
    </Text>
  );
}
