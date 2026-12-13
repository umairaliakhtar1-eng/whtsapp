import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import fastifyJwt from "@fastify/jwt";
import type { Membership } from "@prisma/client";
import { prisma } from "./db.js";
import { env } from "./env.js";

export interface JwtUser {
  sub: string;
  orgId: string;
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: JwtUser;
    user: JwtUser;
  }
}

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireOrg: (req: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
  interface FastifyRequest {
    membership?: Membership;
  }
}

/**
 * Registers JWT and two guards:
 *  - authenticate: valid token required.
 *  - requireOrg:  valid token + active membership in token's org required.
 */
export async function registerAuth(app: FastifyInstance) {
  await app.register(fastifyJwt, { secret: env.JWT_SECRET });

  app.decorate("authenticate", async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: "Unauthorized" });
    }
  });

  app.decorate("requireOrg", async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    const membership = await prisma.membership.findUnique({
      where: { userId_orgId: { userId: req.user.sub, orgId: req.user.orgId } },
    });
    if (!membership) {
      return reply.code(403).send({ error: "No access to this organization" });
    }
    req.membership = membership;
  });
}

export function signToken(app: FastifyInstance, userId: string, orgId: string): string {
  return app.jwt.sign({ sub: userId, orgId }, { expiresIn: "7d" });
}
