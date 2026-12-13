import type { Channel } from "@prisma/client";
import type { ChannelProvider, SendPayload, SendResult } from "./types.js";

/**
 * Unofficial WhatsApp Web provider (Baileys).
 * Implemented in milestone M2: QR login, session persistence, throttled send.
 *
 * WARNING: unofficial automation violates WhatsApp ToS and can get numbers banned.
 */
export class BaileysProvider implements ChannelProvider {
  readonly type = "baileys" as const;

  constructor(private readonly channel: Channel) {}

  async connect(): Promise<void> {
    throw new Error("BaileysProvider.connect: implemented in milestone M2");
  }

  async sendMessage(_payload: SendPayload): Promise<SendResult> {
    throw new Error("BaileysProvider.sendMessage: implemented in milestone M2");
  }

  async getStatus(): Promise<string> {
    return this.channel.status;
  }

  async disconnect(): Promise<void> {
    throw new Error("BaileysProvider.disconnect: implemented in milestone M2");
  }
}
