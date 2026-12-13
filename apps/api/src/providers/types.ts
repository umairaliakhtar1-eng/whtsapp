import type { ChannelType } from "@wa/shared";

export interface SendPayload {
  to: string;
  text?: string;
  mediaUrl?: string;
  templateName?: string;
  language?: string;
  components?: unknown[];
}

export interface SendResult {
  waMessageId?: string;
  status: "sent" | "failed";
  error?: string;
}

/**
 * Common contract for both delivery backends. Campaigns/queue only ever talk to
 * this interface, so official Cloud API and unofficial Baileys are interchangeable.
 */
export interface ChannelProvider {
  readonly type: ChannelType;
  connect(): Promise<void>;
  sendMessage(payload: SendPayload): Promise<SendResult>;
  getStatus(): Promise<string>;
  disconnect(): Promise<void>;
}
