import type {
  DeliveryMessage,
  DeliveryTicket,
  NotificationDelivery,
} from "./delivery";

/**
 * In-memory delivery for tests: records every batch in `sent`; queue canned
 * tickets for the next send with `setNextTickets()`.
 */
export class InMemoryDelivery implements NotificationDelivery {
  readonly sent: DeliveryMessage[][] = [];
  private nextTickets: DeliveryTicket[] | null = null;

  send(messages: DeliveryMessage[]): Promise<DeliveryTicket[]> {
    this.sent.push(messages);
    if (this.nextTickets) {
      const tickets = this.nextTickets;
      this.nextTickets = null;
      return Promise.resolve(tickets);
    }
    return Promise.resolve(
      messages.map((_, i) => ({
        status: "ok" as const,
        id: `inmem-${i}`,
      }))
    );
  }

  setNextTickets(tickets: DeliveryTicket[]): void {
    this.nextTickets = tickets;
  }

  reset(): void {
    this.sent.length = 0;
    this.nextTickets = null;
  }
}
