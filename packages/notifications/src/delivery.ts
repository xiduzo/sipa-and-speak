import { DeliveryError } from "./delivery-error";
import type {
  DeliveryMessage,
  DeliveryTicket,
  NotificationDelivery,
} from "./delivery-types";

export { DeliveryError } from "./delivery-error";
export type {
  DeliveryMessage,
  DeliveryTicket,
  NotificationDelivery,
} from "./delivery-types";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

/** Expo accepts at most 100 messages per push request. */
export const EXPO_BATCH_SIZE = 100;

function isTransientStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

export class ExpoPushDelivery implements NotificationDelivery {
  private readonly endpoint: string;

  constructor(endpoint: string = EXPO_PUSH_URL) {
    this.endpoint = endpoint;
  }

  /** POST one batch of ≤ EXPO_BATCH_SIZE messages. */
  private async sendBatch(
    messages: DeliveryMessage[]
  ): Promise<DeliveryTicket[]> {
    let response: Response;
    try {
      response = await fetch(this.endpoint, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(messages),
      });
    } catch (err) {
      throw new DeliveryError("Expo push request failed: network error", {
        transient: true,
        cause: err,
      });
    }
    if (!response.ok) {
      // A non-2xx Expo response previously fell through to `json.data ?? []`,
      // silently swallowing every push failure (and skipping stale-token cleanup).
      const detail = await response.text().catch(() => "");
      throw new DeliveryError(
        `Expo push request failed: ${response.status} ${response.statusText} ${detail}`.trim(),
        { transient: isTransientStatus(response.status) }
      );
    }
    // Untrusted response body: `data` may be missing on a malformed reply.
    const json = (await response.json()) as { data?: DeliveryTicket[] };
    return json.data ?? [];
  }

  /**
   * Send in batches of EXPO_BATCH_SIZE, in order. A failing batch throws a
   * `DeliveryError` carrying the tickets of the batches already accepted.
   */
  async send(messages: DeliveryMessage[]): Promise<DeliveryTicket[]> {
    const tickets: DeliveryTicket[] = [];
    for (let i = 0; i < messages.length; i += EXPO_BATCH_SIZE) {
      try {
        // biome-ignore lint/performance/noAwaitInLoops: batches go out in order so a failure leaves a clean prefix sent.
        const batch = await this.sendBatch(
          messages.slice(i, i + EXPO_BATCH_SIZE)
        );
        tickets.push(...batch);
      } catch (err) {
        if (err instanceof DeliveryError) {
          throw new DeliveryError(err.message, {
            transient: err.transient,
            tickets,
            cause: err,
          });
        }
        throw err;
      }
    }
    return tickets;
  }
}

let currentDelivery: NotificationDelivery | undefined;

export function getDelivery(): NotificationDelivery {
  if (!currentDelivery) {
    currentDelivery = new ExpoPushDelivery();
  }
  return currentDelivery;
}

export function setDelivery(delivery: NotificationDelivery): void {
  currentDelivery = delivery;
}
