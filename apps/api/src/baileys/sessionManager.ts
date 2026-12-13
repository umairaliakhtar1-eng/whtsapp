import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState,
  type WASocket,
} from "@whiskeysockets/baileys";
import pino from "pino";
import QRCode from "qrcode";
import { prisma } from "../db.js";

/**
 * Owns one Baileys socket per channel. QR scan → creds saved to disk under
 * `.baileys/<channelId>` so restarts don't require re-pairing.
 *
 * WARNING: unofficial automation — numbers can be banned by WhatsApp.
 */

const AUTH_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.baileys");
const logger = pino({ level: process.env.BAILEYS_LOG_LEVEL ?? "silent" });

type RuntimeStatus = "disconnected" | "connecting" | "qr" | "connected" | "banned";

interface SessionState {
  channelId: string;
  orgId: string;
  status: RuntimeStatus;
  qr: string | null;
  sock?: WASocket;
  starting: boolean;
  manual: boolean;
  reconnectTimer?: NodeJS.Timeout;
}

export interface PublicStatus {
  status: RuntimeStatus;
  qr: string | null;
}

function toJid(input: string): string {
  const trimmed = input.trim();
  if (trimmed.includes("@")) return trimmed;
  const digits = trimmed.replace(/\D/g, "");
  return `${digits}@s.whatsapp.net`;
}

class SessionManager {
  private readonly states = new Map<string, SessionState>();

  private authDir(channelId: string): string {
    return path.join(AUTH_ROOT, channelId);
  }

  private async persistStatus(channelId: string, status: string): Promise<void> {
    try {
      await prisma.channel.update({ where: { id: channelId }, data: { status } });
    } catch {
      /* channel may have been deleted; ignore */
    }
  }

  getStatus(channelId: string): PublicStatus {
    const state = this.states.get(channelId);
    return { status: state?.status ?? "disconnected", qr: state?.qr ?? null };
  }

  async connect(channelId: string, orgId: string): Promise<PublicStatus> {
    const existing = this.states.get(channelId);
    if (existing?.starting) return this.getStatus(channelId);
    if (existing?.sock && existing.status !== "disconnected") {
      return this.getStatus(channelId);
    }

    const state: SessionState =
      existing ??
      ({
        channelId,
        orgId,
        status: "connecting",
        qr: null,
        starting: false,
        manual: false,
      } satisfies SessionState);

    state.orgId = orgId;
    state.starting = true;
    state.manual = false;
    state.status = "connecting";
    state.qr = null;
    this.states.set(channelId, state);
    await this.persistStatus(channelId, "connecting");

    try {
      const dir = this.authDir(channelId);
      await fs.mkdir(dir, { recursive: true });

      const { state: authState, saveCreds } = await useMultiFileAuthState(dir);

      let version: [number, number, number] | undefined;
      try {
        const latest = await fetchLatestBaileysVersion();
        version = latest.version as [number, number, number];
      } catch {
        /* offline — let Baileys use its default */
      }

      const sock = makeWASocket({
        ...(version ? { version } : {}),
        auth: {
          creds: authState.creds,
          keys: makeCacheableSignalKeyStore(authState.keys, logger as never),
        },
        logger: logger as never,
        browser: ["WA Suite", "Chrome", "1.0.0"],
        syncFullHistory: false,
        markOnlineOnConnect: true,
      });

      state.sock = sock;
      state.starting = false;

      sock.ev.on("creds.update", saveCreds);
      sock.ev.on("connection.update", (update) => {
        void this.onConnectionUpdate(channelId, update as Update);
      });
    } catch (err) {
      state.starting = false;
      state.status = "disconnected";
      this.states.delete(channelId);
      await this.persistStatus(channelId, "disconnected");
      throw err;
    }

    return this.getStatus(channelId);
  }

  private async onConnectionUpdate(channelId: string, update: Update): Promise<void> {
    const state = this.states.get(channelId);
    if (!state) return;

    if (update.qr) {
      try {
        state.qr = await QRCode.toDataURL(update.qr, { margin: 1, width: 300 });
      } catch {
        state.qr = null;
      }
      state.status = "qr";
      await this.persistStatus(channelId, "qr");
    }

    if (update.connection === "open") {
      state.status = "connected";
      state.qr = null;
      state.manual = false;

      const rawJid = state.sock?.user?.id;
      const phone = rawJid?.split("@")[0]?.split(":")[0];
      try {
        await prisma.channel.update({
          where: { id: channelId },
          data: { status: "connected", ...(phone ? { phoneNumber: `+${phone}` } : {}) },
        });
      } catch {
        /* ignore */
      }
    }

    if (update.connection === "close") {
      const statusCode = (update.lastDisconnect?.error as { output?: { statusCode?: number } })
        ?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;

      state.sock = undefined;
      state.qr = null;

      if (loggedOut) {
        state.status = "disconnected";
        state.manual = true;
        this.states.delete(channelId);
        await this.persistStatus(channelId, "disconnected");
        await this.clearAuth(channelId);
      } else if (state.manual) {
        state.status = "disconnected";
        await this.persistStatus(channelId, "disconnected");
      } else {
        state.status = "connecting";
        await this.persistStatus(channelId, "connecting");
        this.scheduleReconnect(channelId, state.orgId);
      }
    }
  }

  private scheduleReconnect(channelId: string, orgId: string): void {
    const state = this.states.get(channelId);
    if (!state || state.manual || state.reconnectTimer) return;
    state.reconnectTimer = setTimeout(() => {
      const current = this.states.get(channelId);
      if (!current || current.manual) return;
      current.reconnectTimer = undefined;
      current.sock = undefined;
      void this.connect(channelId, orgId).catch(() => {
        /* next close event will reschedule */
      });
    }, 3000);
  }

  async send(channelId: string, to: string, text: string): Promise<string | undefined> {
    const state = this.states.get(channelId);
    if (!state?.sock || state.status !== "connected") {
      throw new Error("Channel is not connected. Connect it and scan the QR first.");
    }
    const result = await state.sock.sendMessage(toJid(to), { text });
    return result?.key?.id ?? undefined;
  }

  async disconnect(channelId: string, logout = true): Promise<void> {
    const state = this.states.get(channelId);
    if (state) {
      state.manual = true;
      if (state.reconnectTimer) clearTimeout(state.reconnectTimer);
      try {
        if (state.sock) {
          if (logout) await state.sock.logout().catch(() => undefined);
          else state.sock.end(undefined);
        }
      } finally {
        this.states.delete(channelId);
      }
    }
    if (logout) await this.clearAuth(channelId);
    await this.persistStatus(channelId, "disconnected");
  }

  private async clearAuth(channelId: string): Promise<void> {
    try {
      await fs.rm(this.authDir(channelId), { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }

  async shutdown(): Promise<void> {
    for (const [channelId, state] of this.states) {
      try {
        if (state.reconnectTimer) clearTimeout(state.reconnectTimer);
        state.sock?.end(undefined);
      } catch {
        /* ignore */
      }
      this.states.delete(channelId);
    }
  }
}

interface Update {
  qr?: string;
  connection?: "connecting" | "open" | "close";
  lastDisconnect?: { error?: unknown };
}

export const sessionManager = new SessionManager();
