import Fastify from "fastify";
import cors from "@fastify/cors";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { env } from "./env.js";
import { registerAuth } from "./auth.js";
import { sessionManager } from "./baileys/sessionManager.js";
import { prisma } from "./db.js";
import { authRoutes } from "./routes/auth.js";
import { orgRoutes } from "./routes/orgs.js";
import { contactRoutes } from "./routes/contacts.js";
import { channelRoutes } from "./routes/channels.js";
import { messageRoutes } from "./routes/messages.js";

async function main() {
  const app = Fastify({ logger: true });

  await app.register(cors, {
    origin: env.WEB_ORIGIN.split(",").map((value) => value.trim()),
    credentials: true,
  });

  await registerAuth(app);

  app.setErrorHandler((err, req, reply) => {
    // Zod validation errors → 400 with details.
    if (err instanceof ZodError || (err as { name?: string }).name === "ZodError") {
      return reply
        .code(400)
        .send({ error: "Validation failed", issues: (err as ZodError).issues });
    }

    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === "P2002") {
        return reply.code(409).send({ error: "A record with this value already exists" });
      }
      if (err.code === "P2025") {
        return reply.code(404).send({ error: "Record not found" });
      }
    }

    const status = (err as { statusCode?: number }).statusCode ?? 500;
    const message = err instanceof Error ? err.message : "Internal server error";
    if (status >= 500) req.log.error(err);
    return reply
      .code(status)
      .send({ error: status >= 500 ? "Internal server error" : message });
  });

  app.get("/api/health", async () => ({ ok: true, service: "wa-suite-api" }));

  await app.register(authRoutes, { prefix: "/api" });
  await app.register(orgRoutes, { prefix: "/api" });
  await app.register(contactRoutes, { prefix: "/api" });
  await app.register(channelRoutes, { prefix: "/api" });
  await app.register(messageRoutes, { prefix: "/api" });

  const shutdown = async () => {
    try {
      await sessionManager.shutdown();
      await app.close();
    } finally {
      process.exit(0);
    }
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({ port: env.PORT, host: "0.0.0.0" });
  app.log.info(`API ready → http://localhost:${env.PORT}/api`);

  // Restore previously connected Baileys sessions (no re-scan needed).
  void (async () => {
    try {
      const channels = await prisma.channel.findMany({
        where: { type: "baileys", status: { in: ["connected", "connecting", "qr"] } },
      });
      for (const channel of channels) {
        sessionManager.connect(channel.id, channel.orgId).catch(() => undefined);
      }
    } catch {
      /* ignore restore errors */
    }
  })();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
