import type { PushData } from "@sip-and-speak/contracts/push";
import { isPushType } from "@sip-and-speak/contracts/push";

export type NotificationData = Record<string, unknown> | null | undefined;

/**
 * Reads a received push payload as `PushData`. The payload is built by
 * notifications/builders.ts against the same type, so only `type` is checked.
 * Match-request pushes sent before `type: "match_request"` existed carry no
 * type; they are recognised by their ids.
 */
export function asPushData(data: NotificationData): PushData | null {
  if (isPushType(data?.type)) {
    return data as PushData;
  }
  if (
    typeof data?.matchRequestId === "string" &&
    typeof data.requesterId === "string"
  ) {
    return {
      type: "match_request",
      matchRequestId: data.matchRequestId,
      requesterId: data.requesterId,
    };
  }
  return null;
}
