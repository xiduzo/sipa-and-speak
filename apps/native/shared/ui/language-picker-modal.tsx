import ISO6391 from "iso-639-1";
import { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

const ALL_LANGUAGES = ISO6391.getAllNames().sort();

interface Props {
  disabledLanguages?: string[];
  onClose: () => void;
  onSelect: (language: string) => void;
  title?: string;
  visible: boolean;
}

export function LanguagePickerModal({
  visible,
  onSelect,
  onClose,
  disabledLanguages = [],
  title = "Select a language",
}: Props) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return ALL_LANGUAGES;
    }
    return ALL_LANGUAGES.filter((name) => name.toLowerCase().includes(q));
  }, [query]);

  function handleClose() {
    setQuery("");
    onClose();
  }

  function handleSelect(lang: string) {
    setQuery("");
    onSelect(lang);
  }

  return (
    <Modal
      animationType="slide"
      onRequestClose={handleClose}
      presentationStyle="pageSheet"
      visible={visible}
    >
      <View className="bg-background flex-1">
        <View className="border-border flex-row items-center justify-between border-b px-4 pt-4 pb-2">
          <Text className="text-foreground text-lg font-bold">{title}</Text>
          <Pressable hitSlop={12} onPress={handleClose}>
            <Text className="text-primary font-medium">Done</Text>
          </Pressable>
        </View>

        <View className="px-4 py-3">
          <TextInput
            autoFocus
            className="border-border text-foreground bg-background rounded-lg border px-3 py-2"
            onChangeText={setQuery}
            placeholder="Search languages..."
            placeholderTextColor="#9ca3af"
            value={query}
          />
        </View>

        <FlatList
          data={filtered}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item) => item}
          renderItem={({ item }) => {
            const disabled = disabledLanguages.includes(item);
            return (
              <Pressable
                className={`border-border border-b px-4 py-3 ${disabled ? "opacity-30" : ""}`}
                onPress={() => !disabled && handleSelect(item)}
              >
                <Text className="text-foreground">{item}</Text>
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}
