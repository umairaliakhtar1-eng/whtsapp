import type { FastifyInstance } from "fastify";
import { createChannelSchema } from "@wa/shared";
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

  app.delete("/channels/:id", { preHandler: [app.requireOrg] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const result = await prisma.channel.deleteMany({
      where: { id, orgId: req.user.orgId },
    });
    if (result.count === 0) return reply.code(404).send({ error: "Channel not found" });
    return reply.code(204).send();
  });
}
