import { Spinner } from "heroui-native";
import { Pressable, Text } from "react-native";
import { colors, goldButtonBackground } from "@/shared/colors";

export function GoldButton({
  onPress,
  disabled,
  label,
  loading,
  testID,
}: {
  onPress: () => void;
  disabled?: boolean;
  label: string;
  loading?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: goldButtonBackground(disabled || loading, pressed),
        borderRadius: 50,
        paddingVertical: 18,
        alignItems: "center",
        opacity: disabled || loading ? 0.7 : 1,
        flexDirection: "row",
        justifyContent: "center",
        gap: 8,
      })}
      testID={testID}
    >
      {loading ? <Spinner color="default" size="sm" /> : null}
      <Text
        className="font-manrope-bold text-[17px]"
        style={{
          color:
            disabled || loading ? colors.mutedText : colors.brandForeground,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
