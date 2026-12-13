import type { Channel } from "@prisma/client";
import type { ChannelProvider, SendPayload, SendResult } from "./types.js";

/**
 * Official WhatsApp Cloud API (Meta Graph API) provider.
 * Implemented in milestone M3 (send + templates + webhook status).
 */
export class CloudProvider implements ChannelProvider {
  readonly type = "cloud" as const;

  constructor(private readonly channel: Channel) {}

  async connect(): Promise<void> {
    throw new Error("CloudProvider.connect: implemented in milestone M3");
  }

  async sendMessage(_payload: SendPayload): Promise<SendResult> {
    throw new Error("CloudProvider.sendMessage: implemented in milestone M3");
  }

  async getStatus(): Promise<string> {
    return this.channel.status;
  }

  async disconnect(): Promise<void> {
    /* stateless — nothing to tear down */
  }
}
