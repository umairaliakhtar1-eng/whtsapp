import type { FastifyInstance } from "fastify";
import type { MessageLog } from "@prisma/client";
import { sendMessageSchema, type MessageLogDto } from "@wa/shared";
import { sessionManager } from "../baileys/sessionManager.js";
import { prisma } from "../db.js";

function logToDto(log: MessageLog): MessageLogDto {
  return {
    id: log.id,
    channelId: log.channelId,
    toPhone: log.toPhone,
    waMessageId: log.waMessageId,
    status: log.status,
    error: log.error,
    createdAt: log.createdAt.toISOString(),
  };
}

export async function messageRoutes(app: FastifyInstance) {
  app.get("/messages", { preHandler: [app.requireOrg] }, async (req) => {
    const q = req.query as { take?: string };
    const take = Math.min(Math.max(Number(q.take) || 20, 1), 100);
    const logs = await prisma.messageLog.findMany({
      where: { orgId: req.user.orgId },
      orderBy: { createdAt: "desc" },
      take,
    });
    return logs.map(logToDto);
  });

  app.post("/messages/send", { preHandler: [app.requireOrg] }, async (req, reply) => {
    const body = sendMessageSchema.parse(req.body);
    const orgId = req.user.orgId;

    const channel = await prisma.channel.findFirst({
      where: { id: body.channelId, orgId },
    });
    if (!channel) return reply.code(404).send({ error: "Channel not found" });
    if (channel.type !== "baileys") {
      return reply.code(400).send({ error: "Cloud API send arrives in milestone M3" });
    }

    const log = await prisma.messageLog.create({
      data: { orgId, channelId: channel.id, toPhone: body.to, status: "queued" },
    });

    try {
      const waMessageId = await sessionManager.send(channel.id, body.to, body.text);
      const updated = await prisma.messageLog.update({
        where: { id: log.id },
        data: { status: "sent", waMessageId: waMessageId ?? null },
      });
      return reply.code(201).send(logToDto(updated));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Send failed";
      const updated = await prisma.messageLog.update({
        where: { id: log.id },
        data: { status: "failed", error: message },
      });
      return reply.code(502).send({ error: message, log: logToDto(updated) });
    }
  });
}
