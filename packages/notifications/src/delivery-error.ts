import type { DeliveryTicket } from "./delivery-types";

/**
 * A send that failed part-way. `tickets` are those of the messages that WERE
 * accepted before the failure (a prefix of the input), so the caller can prune
 * stale tokens and remember what already went out. `transient` failures
 * (network error, HTTP 5xx, HTTP 429) are worth retrying; others are not.
 */
export class DeliveryError extends Error {
  readonly tickets: DeliveryTicket[];
  readonly transient: boolean;

  constructor(
    message: string,
    options: { transient: boolean; tickets?: DeliveryTicket[]; cause?: unknown }
  ) {
    super(message, { cause: options.cause });
    this.name = "DeliveryError";
    this.transient = options.transient;
    this.tickets = options.tickets ?? [];
  }
}
