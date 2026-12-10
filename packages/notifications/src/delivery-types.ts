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
