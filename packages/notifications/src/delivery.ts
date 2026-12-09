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
  send(messages: DeliveryMessage[]): Promise<DeliveryTicket[]>;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export class ExpoPushDelivery implements NotificationDelivery {
  async send(messages: DeliveryMessage[]): Promise<DeliveryTicket[]> {
    const response = await fetch(EXPO_PUSH_URL, {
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
    const json = (await response.json()) as { data: DeliveryTicket[] };
    return json.data ?? [];
  }
}

export class InMemoryDelivery implements NotificationDelivery {
  readonly sent: DeliveryMessage[][] = [];
  private nextTickets: DeliveryTicket[] | null = null;

  async send(messages: DeliveryMessage[]): Promise<DeliveryTicket[]> {
    this.sent.push(messages);
    if (this.nextTickets) {
      const tickets = this.nextTickets;
      this.nextTickets = null;
      return tickets;
    }
    return messages.map((_, i) => ({
      status: "ok" as const,
      id: `inmem-${i}`,
    }));
  }

  setNextTickets(tickets: DeliveryTicket[]): void {
    this.nextTickets = tickets;
  }

  reset(): void {
    this.sent.length = 0;
    this.nextTickets = null;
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
