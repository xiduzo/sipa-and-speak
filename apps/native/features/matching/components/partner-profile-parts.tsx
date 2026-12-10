import { Text, View } from "react-native";
import type { ProfileSections } from "@/features/profile";
import { colors } from "@/shared/colors";
import type { RouterOutputs } from "@/shared/trpc";

export const GOLD = "#F2C94C";

export const BORDER = "#D9C9BC";

export const WARM_BROWN = "#2C1810";

export const MUTED = "#8A7570";

export const CARD_BG = "#EDE5DC";

export type PartnerComment = Pick<
  RouterOutputs["profile"]["getCandidateComments"][number],
  "authorName" | "content" | "createdAt"
>;

export function PartnerComments({ comments }: { comments: PartnerComment[] }) {
  return (
    <View className="mb-6" testID="comments-section">
      <Text
        className="font-manrope-semi mb-3 text-[11px] tracking-[2px] uppercase"
        style={{ color: MUTED }}
      >
        What others say
      </Text>
      {comments.length === 0 ? (
        <Text
          className="font-manrope text-sm"
          style={{ color: MUTED }}
          testID="comments-empty"
        >
          No reviews yet.
        </Text>
      ) : (
        comments.map((comment) => (
          <View
            className="mb-2 rounded-2xl p-3"
            key={`${comment.createdAt}-${comment.authorName}`}
            style={{
              backgroundColor: CARD_BG,
              borderWidth: 1,
              borderColor: BORDER,
            }}
            testID="comment-item"
          >
            <Text
              className="font-manrope-semi mb-1 text-sm"
              style={{ color: WARM_BROWN }}
            >
              {comment.authorName}
            </Text>
            <Text className="font-manrope text-sm" style={{ color: MUTED }}>
              {comment.content}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

/** Bio, spoken and learning languages, and interests. */
export function PartnerProfileSections({
  bio,
  sections,
}: {
  bio: string | null | undefined;
  sections: ProfileSections;
}) {
  return (
    <>
      {bio ? (
        <View
          className="mb-5 rounded-2xl p-4"
          style={{
            backgroundColor: CARD_BG,
            borderWidth: 1.5,
            borderColor: BORDER,
          }}
        >
          <Text
            className="font-manrope"
            style={{
              color: WARM_BROWN,
              fontSize: 15,
              fontStyle: "italic",
              lineHeight: 22,
            }}
          >
            "{bio}"
          </Text>
        </View>
      ) : null}

      {/* Spoken languages */}
      {sections.speaks.items.length > 0 && (
        <View className="mb-4">
          <Text
            className="font-manrope-semi mb-2 text-[11px] tracking-[2px] uppercase"
            style={{ color: MUTED }}
          >
            {sections.speaks.title}
          </Text>
          <View
            className="flex-row flex-wrap gap-2"
            testID="profile-offered-languages"
          >
            {sections.speaks.items.map((item) => (
              <View
                className="rounded-full px-3 py-1"
                key={item.value}
                style={{
                  borderWidth: 1.5,
                  borderColor: GOLD,
                  backgroundColor: colors.highlightBg,
                }}
              >
                <Text
                  className="font-manrope-semi text-xs"
                  style={{ color: WARM_BROWN }}
                >
                  {item.flag} {item.label}
                  {item.detail ? ` · ${item.detail}` : ""}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Learning languages */}
      {sections.learning.items.length > 0 && (
        <View className="mb-4">
          <Text
            className="font-manrope-semi mb-2 text-[11px] tracking-[2px] uppercase"
            style={{ color: MUTED }}
          >
            {sections.learning.title}
          </Text>
          <View
            className="flex-row flex-wrap gap-2"
            testID="profile-targeted-languages"
          >
            {sections.learning.items.map((item) => (
              <View
                className="rounded-full px-3 py-1"
                key={item.value}
                style={{
                  borderWidth: 1.5,
                  borderColor: BORDER,
                  backgroundColor: colors.brandInput,
                }}
              >
                <Text
                  className="font-manrope-semi text-xs"
                  style={{ color: MUTED }}
                >
                  {item.flag} {item.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Interests */}
      {sections.topics.items.length > 0 && (
        <View className="mb-5">
          <Text
            className="font-manrope-semi mb-2 text-[11px] tracking-[2px] uppercase"
            style={{ color: MUTED }}
          >
            {sections.topics.title}
          </Text>
          <View className="flex-row flex-wrap gap-2" testID="profile-topics">
            {sections.topics.items.map((item) => (
              <View
                className="rounded-full px-3 py-1.5"
                key={item.value}
                style={{
                  borderWidth: 1.5,
                  borderColor: BORDER,
                  backgroundColor: colors.brandInput,
                }}
              >
                <Text
                  className="font-manrope text-sm"
                  style={{ color: WARM_BROWN }}
                >
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </>
  );
}
