import type { FastifyInstance } from "fastify";
import { createChannelSchema } from "@wa/shared";
import { sessionManager } from "../baileys/sessionManager.js";
import { prisma } from "../db.js";
import { channelToDto } from "../lib/serialize.js";

export async function channelRoutes(app: FastifyInstance) {
  app.get("/channels", { preHandler: [app.requireOrg] }, async (req) => {
    const channels = await prisma.channel.findMany({
      where: { orgId: req.user.orgId },
      orderBy: { createdAt: "asc" },
    });
    return channels.map(channelToDto);
  });

  app.post("/channels", { preHandler: [app.requireOrg] }, async (req, reply) => {
    const body = createChannelSchema.parse(req.body);

    const channel = await prisma.channel.create({
      data: {
        orgId: req.user.orgId,
        type: body.type,
        label: body.label,
        phoneNumber: body.phoneNumber || null,
        status: "disconnected",
        dailyLimit: body.type === "baileys" ? 500 : 1000,
      },
    });
    return reply.code(201).send(channelToDto(channel));
  });

  app.post("/channels/:id/connect", { preHandler: [app.requireOrg] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const channel = await prisma.channel.findFirst({
      where: { id, orgId: req.user.orgId },
    });
    if (!channel) return reply.code(404).send({ error: "Channel not found" });
    if (channel.type !== "baileys") {
      return reply
        .code(400)
        .send({ error: "Cloud API connect arrives in milestone M3" });
    }

    try {
      await sessionManager.connect(channel.id, channel.orgId);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not start connection";
      return reply.code(502).send({ error: message });
    }
    return sessionManager.getStatus(channel.id);
  });

  app.get("/channels/:id/status", { preHandler: [app.requireOrg] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const channel = await prisma.channel.findFirst({
      where: { id, orgId: req.user.orgId },
    });
    if (!channel) return reply.code(404).send({ error: "Channel not found" });
    return sessionManager.getStatus(channel.id);
  });

  app.post("/channels/:id/disconnect", { preHandler: [app.requireOrg] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const channel = await prisma.channel.findFirst({
      where: { id, orgId: req.user.orgId },
    });
    if (!channel) return reply.code(404).send({ error: "Channel not found" });

    await sessionManager.disconnect(channel.id, true);
    return { status: "disconnected" as const };
  });

  app.delete("/channels/:id", { preHandler: [app.requireOrg] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const channel = await prisma.channel.findFirst({
      where: { id, orgId: req.user.orgId },
    });
    if (!channel) return reply.code(404).send({ error: "Channel not found" });

    if (channel.type === "baileys") {
      await sessionManager.disconnect(channel.id, true).catch(() => undefined);
    }
    await prisma.channel.delete({ where: { id: channel.id } });
    return reply.code(204).send();
  });
}
