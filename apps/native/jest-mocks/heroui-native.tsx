/**
 * Minimal heroui-native mock for Jest tests.
 * Renders accessible primitives so testID, onPress, and children work correctly.
 */
import type React from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

type Stringish = string | number | boolean | null | undefined;

function isStringish(node: React.ReactNode): node is Stringish {
  return (
    node === null ||
    node === undefined ||
    typeof node === "string" ||
    typeof node === "number" ||
    typeof node === "boolean"
  );
}

// Mirrors heroui-native's Button: stringifiable children are wrapped in a
// ButtonLabel (<Text>); anything else renders as-is.
function isLabelChildren(children: React.ReactNode): boolean {
  if (Array.isArray(children)) {
    return children.length > 0 && children.every(isStringish);
  }
  return typeof children === "string" || typeof children === "number";
}

function Button({
  children,
  onPress,
  isDisabled,
  testID,
  ...rest
}: {
  children?: React.ReactNode;
  onPress?: () => void;
  isDisabled?: boolean;
  testID?: string;
  [key: string]: unknown;
}) {
  const content = isLabelChildren(children) ? (
    <Text>{children}</Text>
  ) : (
    children
  );
  return (
    <Pressable
      accessibilityState={{ disabled: isDisabled ?? false }}
      onPress={isDisabled ? undefined : onPress}
      testID={testID}
      {...rest}
    >
      {content}
    </Pressable>
  );
}

function ButtonLabel({ children }: { children?: React.ReactNode }) {
  return <Text>{children}</Text>;
}

Button.Label = ButtonLabel;

function Spinner({ testID }: { testID?: string; size?: string }) {
  return <ActivityIndicator testID={testID ?? "spinner"} />;
}

function Card({
  children,
  testID,
}: {
  children?: React.ReactNode;
  testID?: string;
}) {
  return <View testID={testID}>{children}</View>;
}

function useToast() {
  // biome-ignore lint/correctness/noUndeclaredVariables: this file is only loaded by Jest via moduleNameMapper, where `jest` is a global; the jest lint preset just does not cover the jest-mocks folder.
  return { toast: jest.fn() };
}

function cn(...classes: (string | undefined | false | null)[]) {
  return classes.filter(Boolean).join(" ");
}

export { Button, Card, cn, Spinner, useToast };
export default { Button, Card, Spinner, useToast, cn };
