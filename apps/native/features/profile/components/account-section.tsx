import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { Alert, Pressable, Text, View } from "react-native";
import type { ProfileEditor } from "@/features/profile/use-profile-editor";
import { authClient } from "@/shared/auth-client";
import { colors } from "@/shared/colors";
import { queryClient } from "@/shared/trpc";
import { BORDER, GOLD } from "./profile-ui";

/** " (123)" from the iOS build number or Android version code, if any. */
export function buildNumberSuffix(): string | null {
  const config = Constants.expoConfig;
  if (config?.ios?.buildNumber) {
    return ` (${config.ios.buildNumber})`;
  }
  if (config?.android?.versionCode) {
    return ` (${config.android.versionCode})`;
  }
  return null;
}

/** App version, build, OTA update id, and the restart-to-update button. */
export function AppVersionFooter({ editor }: { editor: ProfileEditor }) {
  const { handleUpdate, isUpdating, updateAvailable } = editor;
  return (
    <View className="items-center gap-1 px-6 pt-8">
      {updateAvailable ? (
        <Pressable
          disabled={isUpdating}
          onPress={handleUpdate}
          style={{
            backgroundColor: GOLD,
            paddingHorizontal: 20,
            paddingVertical: 10,
            borderRadius: 12,
            marginBottom: 8,
            opacity: isUpdating ? 0.6 : 1,
          }}
        >
          <Text className="font-manrope-bold text-brand-foreground text-[14px]">
            {isUpdating ? "Updating…" : "Update available — tap to restart"}
          </Text>
        </Pressable>
      ) : null}
      <Text className="font-manrope text-[12px]" style={{ color: BORDER }}>
        v{Constants.expoConfig?.version}
        {buildNumberSuffix()}
      </Text>
      {Updates.updateId ? (
        <Text
          className="font-manrope text-[11px]"
          numberOfLines={1}
          style={{ color: BORDER }}
        >
          {Updates.updateId}
        </Text>
      ) : null}
    </View>
  );
}

/** Sign out and delete account. */
export function AccountActions({
  editor,
  onDismiss,
}: {
  editor: ProfileEditor;
  onDismiss: () => void;
}) {
  const { deleteAccountMutation } = editor;
  return (
    <View className="mt-4 px-6 pb-4">
      <Pressable
        onPress={() =>
          Alert.alert("Sign out", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Sign out",
              style: "destructive",
              onPress: async () => {
                queryClient.clear();
                await authClient.signOut();
                onDismiss();
              },
            },
          ])
        }
        style={{
          paddingVertical: 14,
          borderRadius: 14,
          alignItems: "center",
          borderWidth: 1.5,
          borderColor: colors.errorSoft,
        }}
      >
        <Text
          className="font-manrope-semi text-[15px]"
          style={{ color: colors.errorSoft }}
        >
          Sign out
        </Text>
      </Pressable>

      <Pressable
        className="items-center"
        disabled={deleteAccountMutation.isPending}
        onPress={() =>
          Alert.alert(
            "Delete account",
            "This permanently deletes your profile, matches, chats and meet-ups. This cannot be undone.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Delete account",
                style: "destructive",
                onPress: () => deleteAccountMutation.mutate(),
              },
            ]
          )
        }
        style={{
          paddingVertical: 12,
          marginTop: 4,
          opacity: deleteAccountMutation.isPending ? 0.5 : 1,
        }}
      >
        <Text
          className="font-manrope text-[13px]"
          style={{
            color: colors.destructiveLink,
            textDecorationLine: "underline",
          }}
        >
          {deleteAccountMutation.isPending ? "Deleting…" : "Delete account"}
        </Text>
      </Pressable>
    </View>
  );
}
