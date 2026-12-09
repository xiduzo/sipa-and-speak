import { useMutation } from "@tanstack/react-query";
import { Alert, Image, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getLanguageCode, getLanguageFlag } from "@/utils/language-flags";
import { firstInitial, profileSections } from "@/utils/profile-presentation";
import { trpc } from "@/utils/trpc";

const GOLD = "#F2C94C";
const CHIP = "#C8E0E0";
const ROSE = "#C99A8A";
const CREAM = "#FBEFE4";

interface SpokenLanguage {
  language: string;
  proficiency: string | null;
}

export interface MatchCardCandidate {
  age: number | null;
  compatibleLanguages?: string[];
  image: string | null;
  interests: string[];
  learningLanguages: string[];
  name: string;
  score: number;
  spokenLanguages: SpokenLanguage[];
  university: string | null;
  userId: string;
}

interface MatchCardProps {
  candidate: MatchCardCandidate;
  onAccept: () => void;
  onBack?: () => void;
  onDecline: () => void;
}

export function MatchCard({
  candidate,
  onAccept,
  onDecline,
  onBack,
}: MatchCardProps) {
  const insets = useSafeAreaInsets();
  const sendRequestMutation = useMutation({
    ...trpc.matching.sendMatchRequest.mutationOptions(),
  });

  const matchPct = Math.round(candidate.score * 100);
  const initial = firstInitial(candidate.name ?? "");
  const compatible = new Set(candidate.compatibleLanguages ?? []);
  const sections = profileSections(candidate);
  const partnerLabel = (candidate.name ?? "They").toUpperCase();

  function handleAccept() {
    sendRequestMutation.mutate(
      { receiverId: candidate.userId },
      {
        onSuccess: () => {
          Alert.alert(
            "Invitation sent!",
            "Your match request is on its way. Sit tight — we'll let you know when they respond.",
            [{ text: "Got it", onPress: onAccept }]
          );
        },
        onError: () => onAccept(),
      }
    );
  }

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: CREAM }}
      testID="match-card"
    >
      {/* Top — partner */}
      <View
        className="px-6 pb-5"
        style={{ backgroundColor: ROSE, flex: 6, paddingTop: insets.top + 24 }}
        testID="match-card-partner"
      >
        <View className="mb-4 flex-row items-center gap-3">
          {candidate.image ? (
            <Image
              source={{ uri: candidate.image }}
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                borderWidth: 2,
                borderColor: "rgba(255,255,255,0.85)",
              }}
              testID="match-card-photo"
            />
          ) : (
            <View
              className="items-center justify-center"
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                borderWidth: 2,
                borderColor: "rgba(255,255,255,0.85)",
                backgroundColor: "rgba(255,255,255,0.12)",
              }}
              testID="match-card-photo-placeholder"
            >
              <Text
                className="font-jakarta text-white"
                style={{ fontSize: 26 }}
              >
                {initial}
              </Text>
            </View>
          )}
          <View className="flex-1">
            <Text
              className="font-jakarta text-white"
              style={{ fontSize: 26, lineHeight: 30 }}
            >
              {candidate.name}
              {candidate.age == null ? "" : `, ${candidate.age}`}
            </Text>
            {candidate.university && (
              <Text
                className="font-manrope text-white"
                style={{ fontSize: 13, opacity: 0.85, marginTop: 2 }}
              >
                {candidate.university}
              </Text>
            )}
          </View>
        </View>

        <Text
          className="font-manrope-semi tracking-widest text-white"
          style={{ fontSize: 11, opacity: 0.9 }}
          testID="partner-speaks-label"
        >
          {partnerLabel} SPEAKS
        </Text>
        <View
          className="mt-2 flex-row flex-wrap"
          style={{ gap: 6 }}
          testID="partner-spoken-languages"
        >
          {sections.speaks.items.length === 0 ? (
            <Text className="font-manrope text-white" style={{ opacity: 0.8 }}>
              —
            </Text>
          ) : (
            sections.speaks.items.map((item) => {
              const isMatch = compatible.has(item.value);
              return (
                <View
                  className="rounded-full px-3 py-1"
                  key={item.value}
                  style={{
                    backgroundColor: isMatch ? GOLD : "rgba(255,255,255,0.18)",
                  }}
                  testID={
                    isMatch
                      ? "partner-spoken-match-chip"
                      : "partner-spoken-chip"
                  }
                >
                  <Text
                    className="font-manrope-semi"
                    style={{
                      fontSize: 13,
                      color: isMatch ? "#2C1810" : "#FFFFFF",
                    }}
                  >
                    {item.flag} {item.label}
                    {item.detail ? ` · ${item.detail}` : ""}
                  </Text>
                </View>
              );
            })
          )}
        </View>

        {sections.learning.items.length > 0 && (
          <>
            <Text
              className="font-manrope-semi mt-3 tracking-widest text-white"
              style={{ fontSize: 11, opacity: 0.9 }}
              testID="partner-learning-label"
            >
              {partnerLabel} IS LEARNING
            </Text>
            <View
              className="mt-2 flex-row flex-wrap"
              style={{ gap: 6 }}
              testID="partner-learning-languages"
            >
              {sections.learning.items.map((item) => {
                const isMatch = compatible.has(item.value);
                return (
                  <View
                    className="rounded-full px-3 py-1"
                    key={item.value}
                    style={{
                      backgroundColor: isMatch ? GOLD : "transparent",
                      borderWidth: 1.5,
                      borderColor: isMatch ? GOLD : "rgba(255,255,255,0.55)",
                      borderStyle: isMatch ? "solid" : "dashed",
                    }}
                    testID={
                      isMatch
                        ? "partner-learning-match-chip"
                        : "partner-learning-chip"
                    }
                  >
                    <Text
                      className="font-manrope-semi"
                      style={{
                        fontSize: 13,
                        color: isMatch ? "#2C1810" : "#FFFFFF",
                      }}
                    >
                      {item.flag} {item.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </View>

      {/* Swap band — matching languages */}
      <View
        className="px-4 py-3"
        style={{ backgroundColor: "#FFFFFF" }}
        testID="match-overlap-band"
      >
        <View className="flex-row items-center justify-between">
          <Text
            className="font-manrope-semi text-brand-muted-foreground tracking-widest"
            style={{ fontSize: 11 }}
          >
            MATCHING IN
          </Text>
          <View
            className="rounded-full px-3 py-0.5"
            style={{ backgroundColor: GOLD }}
            testID="match-percent"
          >
            <Text className="font-manrope-bold" style={{ fontSize: 12 }}>
              {matchPct}%
            </Text>
          </View>
        </View>
        <View
          className="mt-2 flex-row flex-wrap"
          style={{ gap: 6 }}
          testID="match-overlap-languages"
        >
          {compatible.size === 0 ? (
            <Text
              className="font-manrope text-brand-muted-foreground"
              style={{ fontSize: 13 }}
            >
              No overlapping languages — review carefully.
            </Text>
          ) : (
            Array.from(compatible).map((lang) => (
              <View
                className="flex-row items-center rounded-full px-3 py-1"
                key={lang}
                style={{ backgroundColor: GOLD, gap: 4 }}
              >
                <Text className="font-manrope-bold" style={{ fontSize: 13 }}>
                  {getLanguageFlag(lang)} {getLanguageCode(lang)}
                </Text>
              </View>
            ))
          )}
        </View>
      </View>

      {/* Bottom — partner */}
      <View
        className="px-6 pt-6 pb-2"
        style={{ backgroundColor: CREAM, flex: 5 }}
      >
        {sections.topics.items.length > 0 ? (
          <>
            <Text
              className="text-brand-muted-foreground font-manrope-semi tracking-widest"
              style={{ fontSize: 12 }}
              testID="partner-interests-label"
            >
              {partnerLabel} IS INTO
            </Text>
            <View className="mt-3 flex-row flex-wrap gap-2">
              {sections.topics.items.slice(0, 6).map((item) => (
                <View
                  className="rounded-full px-4 py-2"
                  key={item.value}
                  style={{ backgroundColor: CHIP }}
                  testID="interest-chip"
                >
                  <Text
                    className="font-manrope-semi text-brand-foreground"
                    style={{ fontSize: 16 }}
                  >
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : (
          <>
            <Text
              className="text-brand-muted-foreground font-manrope-semi tracking-widest"
              style={{ fontSize: 12 }}
              testID="partner-interests-empty-label"
            >
              ABOUT {partnerLabel}
            </Text>
            <Text
              className="text-brand-foreground font-jakarta"
              style={{ fontSize: 24, lineHeight: 30, marginTop: 8 }}
              testID="partner-interests-empty"
            >
              {candidate.university
                ? `Studies at ${candidate.university}.`
                : `Hasn't shared interests yet — say hoi to find out more.`}
            </Text>
          </>
        )}
      </View>

      {/* Action row */}
      <View
        className="flex-row items-center gap-3 px-6 pt-2"
        style={{ backgroundColor: CREAM, paddingBottom: insets.bottom + 16 }}
      >
        {onBack && (
          <Pressable
            className="items-center justify-center"
            onPress={onBack}
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: "#F0E5DA",
            }}
            testID="back-button"
          >
            <Text
              className="font-manrope-bold text-brand-muted-foreground"
              style={{ fontSize: 22 }}
            >
              ←
            </Text>
          </Pressable>
        )}
        <Pressable
          className="items-center justify-center"
          onPress={onDecline}
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: "#F0E5DA",
          }}
          testID="decline-button"
        >
          <Text
            className="font-manrope-bold text-brand-muted-foreground"
            style={{ fontSize: 22 }}
          >
            ×
          </Text>
        </Pressable>
        <Pressable
          className="flex-1 items-center justify-center rounded-full"
          disabled={sendRequestMutation.isPending}
          onPress={handleAccept}
          style={{
            height: 56,
            backgroundColor: GOLD,
            opacity: sendRequestMutation.isPending ? 0.6 : 1,
          }}
          testID="accept-button"
        >
          <Text className="font-manrope-bold" style={{ fontSize: 17 }}>
            {sendRequestMutation.isPending ? "Sending…" : "Say hoi  →"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
