import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { invalidateMatching } from "@/features/matching/keys";
import type { RouterOutputs } from "@/shared/trpc";
import { queryClient, trpc } from "@/shared/trpc";
import { Avatar } from "@/shared/ui/avatar";
import { CARD, GOLD } from "@/shared/ui/tokens";
import { DARK, DIVIDER, MUTED, pressOpacity, SectionLabel } from "./matches-ui";

/** Invitations I sent that wait for a reply; each can be withdrawn. */
export function SentInvitations({
  outgoing,
  openPartner,
}: {
  outgoing: RouterOutputs["matching"]["getOutgoingRequests"];
  openPartner: (partnerId: string) => void;
}) {
  const withdrawMutation = useMutation(
    trpc.matching.withdrawMatchRequest.mutationOptions({
      onSuccess: () => invalidateMatching(queryClient),
    })
  );
  return (
    <View style={{ paddingHorizontal: 24, marginBottom: 28 }}>
      <SectionLabel>INVITATIONS SENT</SectionLabel>
      <View style={{ gap: 12 }}>
        {outgoing.map((req) => {
          const pending =
            withdrawMutation.isPending &&
            withdrawMutation.variables?.matchRequestId === req.matchRequestId;
          return (
            <View
              key={req.matchRequestId}
              style={{
                backgroundColor: CARD,
                borderRadius: 18,
                padding: 16,
              }}
              testID="outgoing-request-card"
            >
              <Pressable
                onPress={() => openPartner(req.receiverId)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Avatar
                  color={DARK}
                  fontSize={20}
                  image={req.receiverPhotoUrl}
                  name={req.receiverName}
                  size={52}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    className="font-jakarta"
                    numberOfLines={1}
                    style={{ fontSize: 17, color: DARK }}
                  >
                    {req.receiverName}
                  </Text>
                  <Text
                    className="font-manrope"
                    numberOfLines={1}
                    style={{ fontSize: 13, color: MUTED, marginTop: 2 }}
                  >
                    Waiting for a reply…
                  </Text>
                </View>
              </Pressable>

              <View className="flex-row" style={{ gap: 10, marginTop: 14 }}>
                <Pressable
                  disabled={pending}
                  onPress={() =>
                    withdrawMutation.mutate({
                      matchRequestId: req.matchRequestId,
                    })
                  }
                  style={({ pressed }) => ({
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    height: 40,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: DIVIDER,
                    opacity: pressOpacity(pending, pressed, 0.7),
                  })}
                  testID="withdraw-match-request"
                >
                  <Text
                    className="font-manrope-semi"
                    style={{ fontSize: 14, color: MUTED }}
                  >
                    {pending ? "Withdrawing…" : "Withdraw"}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Invitations I received; accept or decline each one. */
export function ReceivedInvitations({
  requests,
}: {
  requests: RouterOutputs["matching"]["getIncomingRequests"];
}) {
  const router = useRouter();
  const acceptMutation = useMutation(
    trpc.matching.acceptMatchRequest.mutationOptions({
      onSuccess: () => invalidateMatching(queryClient),
    })
  );
  const declineMutation = useMutation(
    trpc.matching.declineMatchRequest.mutationOptions({
      onSuccess: () => invalidateMatching(queryClient),
    })
  );
  return (
    <View style={{ paddingHorizontal: 24, marginBottom: 28 }}>
      <SectionLabel>INVITATIONS RECEIVED</SectionLabel>
      <View style={{ gap: 12 }}>
        {requests.map((req) => {
          const pending =
            (acceptMutation.isPending &&
              acceptMutation.variables?.matchRequestId ===
                req.matchRequestId) ||
            (declineMutation.isPending &&
              declineMutation.variables?.matchRequestId === req.matchRequestId);
          return (
            <View
              key={req.matchRequestId}
              style={{
                backgroundColor: CARD,
                borderRadius: 18,
                padding: 16,
              }}
              testID="incoming-request-card"
            >
              <Pressable
                onPress={() =>
                  router.push(
                    `/partner/${req.requesterId}?matchRequestId=${req.matchRequestId}` as never
                  )
                }
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Avatar
                  color={DARK}
                  fontSize={20}
                  image={req.requesterPhotoUrl}
                  name={req.requesterName}
                  size={52}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    className="font-jakarta"
                    numberOfLines={1}
                    style={{ fontSize: 17, color: DARK }}
                  >
                    {req.requesterName}
                  </Text>
                  {req.requesterOfferedLanguages.length > 0 && (
                    <Text
                      className="font-manrope"
                      numberOfLines={1}
                      style={{ fontSize: 13, color: MUTED, marginTop: 2 }}
                    >
                      Speaks {req.requesterOfferedLanguages.join(", ")}
                      {req.requesterTargetedLanguages.length > 0
                        ? ` · Learning ${req.requesterTargetedLanguages.join(", ")}`
                        : ""}
                    </Text>
                  )}
                </View>
              </Pressable>

              <View className="flex-row" style={{ gap: 10, marginTop: 14 }}>
                <Pressable
                  disabled={pending}
                  onPress={() =>
                    acceptMutation.mutate({
                      matchRequestId: req.matchRequestId,
                    })
                  }
                  style={({ pressed }) => ({
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: GOLD,
                    opacity: pressOpacity(pending, pressed, 0.85),
                  })}
                  testID="accept-match-request"
                >
                  <Text
                    className="font-manrope-semi"
                    style={{ fontSize: 14, color: DARK }}
                  >
                    Accept
                  </Text>
                </Pressable>
                <Pressable
                  disabled={pending}
                  onPress={() =>
                    declineMutation.mutate({
                      matchRequestId: req.matchRequestId,
                    })
                  }
                  style={({ pressed }) => ({
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    height: 40,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: DIVIDER,
                    opacity: pressOpacity(pending, pressed, 0.7),
                  })}
                  testID="decline-match-request"
                >
                  <Text
                    className="font-manrope-semi"
                    style={{ fontSize: 14, color: MUTED }}
                  >
                    Decline
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
