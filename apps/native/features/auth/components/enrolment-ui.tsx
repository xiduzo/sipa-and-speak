import { Pressable, Text } from "react-native";
import { colors, goldButtonBackground } from "@/shared/colors";

export const BORDER = "#D9C9BC";

export function GoldButton({
  onPress,
  disabled,
  label,
}: {
  onPress: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: goldButtonBackground(disabled, pressed),
        borderRadius: 50,
        paddingVertical: 18,
        alignItems: "center",
        opacity: disabled ? 0.7 : 1,
      })}
    >
      <Text
        className="font-manrope-bold text-[17px] tracking-[0.3px]"
        style={{ color: disabled ? colors.mutedText : colors.brandForeground }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function GhostButton({
  onPress,
  disabled,
  label,
}: {
  onPress: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <Pressable
      className="items-center py-2.5"
      disabled={disabled}
      onPress={onPress}
    >
      <Text
        className="font-manrope-md text-sm underline"
        style={{ color: disabled ? BORDER : colors.mutedText }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function FieldLabel({ children }: { children: string }) {
  return (
    <Text className="font-manrope-semi text-brand-muted-foreground mb-2 text-[11px] tracking-[1.8px] uppercase">
      {children}
    </Text>
  );
}

export function InlineError({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <Text className="font-manrope text-destructive mt-1.5 text-[13px]">
      {message}
    </Text>
  );
}
