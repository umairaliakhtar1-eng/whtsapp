import type { FastifyInstance } from "fastify";
import { createOrgSchema } from "@wa/shared";
import { signToken } from "../auth.js";
import { prisma } from "../db.js";
import { uniqueSlug } from "../lib/slug.js";

export async function orgRoutes(app: FastifyInstance) {
  app.get("/orgs", { preHandler: [app.authenticate] }, async (req) => {
    const memberships = await prisma.membership.findMany({
      where: { userId: req.user.sub },
      include: { org: true },
      orderBy: { createdAt: "asc" },
    });
    return memberships.map((m) => ({
      id: m.org.id,
      name: m.org.name,
      slug: m.org.slug,
      role: m.role,
    }));
  });

  app.post("/orgs", { preHandler: [app.authenticate] }, async (req) => {
    const body = createOrgSchema.parse(req.body);

    const { org, membership } = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: { name: body.name, slug: uniqueSlug(body.name) },
      });
      const membership = await tx.membership.create({
        data: { userId: req.user.sub, orgId: org.id, role: "owner" },
      });
      return { org, membership };
    });

    // Switch the caller into the freshly created org.
    const token = signToken(app, req.user.sub, org.id);
    return {
      token,
      activeOrgId: org.id,
      org: { id: org.id, name: org.name, slug: org.slug, role: membership.role },
    };
  });
}
