import { Image, Pressable, Text, TextInput, View } from "react-native";
import type { ProfileEditor } from "@/features/profile/use-profile-editor";
import { colors } from "@/shared/colors";
import { BORDER, GOLD, SectionLabel } from "./profile-ui";

/** Photo, first name, surname and email. Saves as you type. */
export function AboutYouSection({ editor }: { editor: ProfileEditor }) {
  const {
    handlePickPicture,
    identity,
    imageUri,
    nameFocusedRef,
    nameInput,
    saveIdentity,
    scheduleIdentitySave,
    setNameInput,
    setSurnameInput,
    surnameFocusedRef,
    surnameInput,
  } = editor;
  return (
    <View>
      <SectionLabel>About you</SectionLabel>
      <Pressable className="mb-5 self-start" onPress={handlePickPicture}>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={{
              width: 80,
              height: 80,
              borderRadius: 40,
              borderWidth: 2.5,
              borderColor: GOLD,
            }}
          />
        ) : (
          <View
            style={{
              width: 80,
              height: 80,
              borderRadius: 40,
              borderWidth: 2.5,
              borderColor: GOLD,
              backgroundColor: colors.brandInput,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 28, color: BORDER }}>+</Text>
          </View>
        )}
      </Pressable>
      <View className="gap-3">
        <View className="gap-1.5">
          <Text
            className="font-manrope-semi text-[11px] tracking-[1.8px] uppercase"
            style={{ color: colors.mutedText }}
          >
            First name
          </Text>
          <TextInput
            autoCapitalize="words"
            className="font-manrope-md text-foreground bg-brand-input rounded-xl px-4 py-3.5 text-[16px]"
            onBlur={() => {
              nameFocusedRef.current = false;
              saveIdentity(nameInput, surnameInput, imageUri);
            }}
            onChangeText={(v) => {
              setNameInput(v);
              scheduleIdentitySave(v, surnameInput);
            }}
            onFocus={() => {
              nameFocusedRef.current = true;
            }}
            placeholder="Anna"
            placeholderTextColor={BORDER}
            style={{ borderWidth: 1.5, borderColor: BORDER }}
            value={nameInput}
          />
        </View>
        <View className="gap-1.5">
          <Text
            className="font-manrope-semi text-[11px] tracking-[1.8px] uppercase"
            style={{ color: colors.mutedText }}
          >
            Surname
          </Text>
          <TextInput
            autoCapitalize="words"
            className="font-manrope-md text-foreground bg-brand-input rounded-xl px-4 py-3.5 text-[16px]"
            onBlur={() => {
              surnameFocusedRef.current = false;
              saveIdentity(nameInput, surnameInput, imageUri);
            }}
            onChangeText={(v) => {
              setSurnameInput(v);
              scheduleIdentitySave(nameInput, v);
            }}
            onFocus={() => {
              surnameFocusedRef.current = true;
            }}
            placeholder="de Vries"
            placeholderTextColor={BORDER}
            style={{ borderWidth: 1.5, borderColor: BORDER }}
            value={surnameInput}
          />
        </View>
        {identity?.email ? (
          <Text
            className="font-manrope text-[13px]"
            style={{ color: colors.mutedText }}
          >
            {identity.email}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
