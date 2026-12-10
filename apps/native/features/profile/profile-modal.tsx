import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useProfileEditor } from "@/features/profile/use-profile-editor";
import { colors } from "@/shared/colors";
import { LanguagePickerModal } from "@/shared/ui/language-picker-modal";
import { AboutYouSection } from "./components/about-you-section";
import { AccountActions, AppVersionFooter } from "./components/account-section";
import { InterestsSection } from "./components/interests-section";
import { LanguageSection } from "./components/language-section";

interface ProfileModalProps {
  onDismiss: () => void;
  visible: boolean;
}

export function ProfileModal({ visible, onDismiss }: ProfileModalProps) {
  const insets = useSafeAreaInsets();
  const editor = useProfileEditor(onDismiss);
  const {
    addingType,
    allSelectedLanguages,
    setAddingType,
    upsertLangMutation,
  } = editor;

  return (
    <Modal
      animationType="slide"
      onRequestClose={onDismiss}
      presentationStyle="pageSheet"
      visible={visible}
    >
      <View className="bg-background flex-1" style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row items-center justify-between px-6 pt-6 pb-4">
            <Text className="font-caveat text-foreground text-[28px]">
              Profile
            </Text>
            <Pressable onPress={onDismiss}>
              <Text
                className="font-manrope text-[14px]"
                style={{ color: colors.mutedText }}
              >
                Close
              </Text>
            </Pressable>
          </View>

          <View className="gap-8 px-6">
            <AboutYouSection editor={editor} />

            <LanguageSection editor={editor} type="spoken" />

            <LanguageSection editor={editor} type="learning" />

            <InterestsSection editor={editor} />
          </View>

          <AppVersionFooter editor={editor} />

          <AccountActions editor={editor} onDismiss={onDismiss} />
        </ScrollView>
      </View>

      <LanguagePickerModal
        disabledLanguages={allSelectedLanguages}
        onClose={() => setAddingType(null)}
        onSelect={(lang) => {
          if (addingType) {
            upsertLangMutation.mutate({
              language: lang,
              type: addingType,
              proficiency: "beginner",
            });
          }
          setAddingType(null);
        }}
        title={
          addingType === "spoken"
            ? "Add spoken language"
            : "Add learning language"
        }
        visible={addingType !== null}
      />
    </Modal>
  );
}
