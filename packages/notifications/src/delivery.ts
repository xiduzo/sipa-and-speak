export interface DeliveryMessage {
  body?: string;
  categoryIdentifier?: string;
  data?: Record<string, unknown>;
  title?: string;
  to: string;
}

export interface DeliveryTicket {
  details?: { error?: string };
  id?: string;
  message?: string;
  status: "ok" | "error";
}

export interface NotificationDelivery {
  send: (messages: DeliveryMessage[]) => Promise<DeliveryTicket[]>;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export class ExpoPushDelivery implements NotificationDelivery {
  private readonly endpoint: string;

  constructor(endpoint: string = EXPO_PUSH_URL) {
    this.endpoint = endpoint;
  }

  async send(messages: DeliveryMessage[]): Promise<DeliveryTicket[]> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
    });
    if (!response.ok) {
      // A non-2xx Expo response previously fell through to `json.data ?? []`,
      // silently swallowing every push failure (and skipping stale-token cleanup).
      const detail = await response.text().catch(() => "");
      throw new Error(
        `Expo push request failed: ${response.status} ${response.statusText} ${detail}`.trim()
      );
    }
    // Untrusted response body: `data` may be missing on a malformed reply.
    const json = (await response.json()) as { data?: DeliveryTicket[] };
    return json.data ?? [];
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
