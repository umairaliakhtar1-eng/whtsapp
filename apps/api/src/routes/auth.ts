import type { FastifyInstance } from "fastify";
import { loginSchema, registerSchema, switchOrgSchema } from "@wa/shared";
import { signToken } from "../auth.js";
import { prisma } from "../db.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { uniqueSlug } from "../lib/slug.js";

function userDto(user: { id: string; name: string; email: string }) {
  return { id: user.id, name: user.name, email: user.email };
}

export async function authRoutes(app: FastifyInstance) {
  app.post("/auth/register", async (req, reply) => {
    const body = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      return reply.code(409).send({ error: "Email already registered" });
    }

    const passwordHash = await hashPassword(body.password);

    const { user, org } = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name: body.name, email: body.email, passwordHash },
      });
      const org = await tx.organization.create({
        data: { name: body.orgName, slug: uniqueSlug(body.orgName) },
      });
      await tx.membership.create({
        data: { userId: user.id, orgId: org.id, role: "owner" },
      });
      return { user, org };
    });

    const token = signToken(app, user.id, org.id);
    return {
      token,
      user: userDto(user),
      orgs: [{ id: org.id, name: org.name, slug: org.slug, role: "owner" }],
      activeOrgId: org.id,
    };
  });

  app.post("/auth/login", async (req, reply) => {
    const body = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: body.email },
      include: { memberships: { include: { org: true } } },
    });
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      return reply.code(401).send({ error: "Invalid email or password" });
    }
    if (user.memberships.length === 0) {
      return reply.code(403).send({ error: "No organization for this user" });
    }

    const orgs = user.memberships.map((m) => ({
      id: m.org.id,
      name: m.org.name,
      slug: m.org.slug,
      role: m.role,
    }));
    const activeOrgId = orgs[0]!.id;
    const token = signToken(app, user.id, activeOrgId);

    return { token, user: userDto(user), orgs, activeOrgId };
  });

  app.get(
    "/auth/me",
    { preHandler: [app.authenticate] },
    async (req, reply) => {
      const user = await prisma.user.findUnique({
        where: { id: req.user.sub },
        include: { memberships: { include: { org: true } } },
      });
      if (!user) return reply.code(401).send({ error: "User not found" });

      const orgs = user.memberships.map((m) => ({
        id: m.org.id,
        name: m.org.name,
        slug: m.org.slug,
        role: m.role,
      }));
      return { user: userDto(user), orgs, activeOrgId: req.user.orgId };
    },
  );

  app.post(
    "/auth/switch-org",
    { preHandler: [app.authenticate] },
    async (req, reply) => {
      const body = switchOrgSchema.parse(req.body);
      const membership = await prisma.membership.findUnique({
        where: { userId_orgId: { userId: req.user.sub, orgId: body.orgId } },
      });
      if (!membership) {
        return reply.code(403).send({ error: "No access to this organization" });
      }

      const token = signToken(app, req.user.sub, body.orgId);
      return { token, activeOrgId: body.orgId };
    },
  );
}
