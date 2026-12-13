import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import {
  createContactSchema,
  importContactsSchema,
  updateContactSchema,
  type ImportResult,
} from "@wa/shared";
import { prisma } from "../db.js";
import { contactToDto } from "../lib/serialize.js";

function normalizePhone(phone: string): string {
  return phone.replace(/[\s()\-]/g, "");
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 6 && digits.length <= 20;
}

export async function contactRoutes(app: FastifyInstance) {
  app.get("/contacts", { preHandler: [app.requireOrg] }, async (req) => {
    const q = req.query as { search?: string; take?: string; skip?: string };
    const search = q.search?.trim();
    const take = Math.min(Math.max(Number(q.take) || 100, 1), 500);
    const skip = Math.max(Number(q.skip) || 0, 0);

    const where: Prisma.ContactWhereInput = {
      orgId: req.user.orgId,
      ...(search
        ? { OR: [{ phone: { contains: search } }, { name: { contains: search } }] }
        : {}),
    };

    const [items, total] = await prisma.$transaction([
      prisma.contact.findMany({ where, orderBy: { createdAt: "desc" }, take, skip }),
      prisma.contact.count({ where }),
    ]);

    return { items: items.map(contactToDto), total };
  });

  app.post("/contacts", { preHandler: [app.requireOrg] }, async (req, reply) => {
    const body = createContactSchema.parse(req.body);
    const orgId = req.user.orgId;
    const phone = normalizePhone(body.phone);

    const existing = await prisma.contact.findUnique({
      where: { orgId_phone: { orgId, phone } },
    });
    if (existing) {
      return reply.code(409).send({ error: "Contact with this phone already exists" });
    }

    const contact = await prisma.contact.create({
      data: {
        orgId,
        phone,
        name: body.name || null,
        tags: body.tags?.length ? JSON.stringify(body.tags) : null,
        optIn: body.optIn ?? true,
      },
    });
    return reply.code(201).send(contactToDto(contact));
  });

  app.post("/contacts/import", { preHandler: [app.requireOrg] }, async (req) => {
    const body = importContactsSchema.parse(req.body);
    const orgId = req.user.orgId;
    const result: ImportResult = {
      received: body.contacts.length,
      created: 0,
      skipped: 0,
      invalid: 0,
      errors: [],
    };

    const seen = new Map<string, { phone: string; name: string | null; tags: string | null }>();
    for (const row of body.contacts) {
      const phone = normalizePhone(row.phone);
      if (!isValidPhone(phone)) {
        result.invalid += 1;
        if (result.errors.length < 5) result.errors.push(`Invalid phone: ${row.phone}`);
        continue;
      }
      if (seen.has(phone)) {
        result.skipped += 1;
        continue;
      }
      const tags = row.tags?.map((t) => t.trim()).filter(Boolean) ?? [];
      seen.set(phone, {
        phone,
        name: row.name?.trim() || null,
        tags: tags.length ? JSON.stringify(tags) : null,
      });
    }

    const phones = [...seen.keys()];
    if (phones.length > 0) {
      const existing = await prisma.contact.findMany({
        where: { orgId, phone: { in: phones } },
        select: { phone: true },
      });
      const existingSet = new Set(existing.map((c) => c.phone));
      result.skipped += existingSet.size;

      const toCreate = [...seen.values()].filter((c) => !existingSet.has(c.phone));
      if (toCreate.length > 0) {
        await prisma.contact.createMany({
          data: toCreate.map((c) => ({ orgId, ...c })),
        });
        result.created = toCreate.length;
      }
    }

    return result;
  });

  app.patch("/contacts/:id", { preHandler: [app.requireOrg] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = updateContactSchema.parse(req.body);
    const orgId = req.user.orgId;

    const existing = await prisma.contact.findFirst({ where: { id, orgId } });
    if (!existing) return reply.code(404).send({ error: "Contact not found" });

    const contact = await prisma.contact.update({
      where: { id },
      data: {
        ...(body.phone ? { phone: normalizePhone(body.phone) } : {}),
        ...(body.name !== undefined ? { name: body.name || null } : {}),
        ...(body.tags !== undefined
          ? { tags: body.tags.length ? JSON.stringify(body.tags) : null }
          : {}),
        ...(body.optIn !== undefined ? { optIn: body.optIn } : {}),
        ...(body.optedOut !== undefined ? { optedOut: body.optedOut } : {}),
      },
    });
    return contactToDto(contact);
  });

  app.delete("/contacts/:id", { preHandler: [app.requireOrg] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const result = await prisma.contact.deleteMany({ where: { id, orgId: req.user.orgId } });
    if (result.count === 0) return reply.code(404).send({ error: "Contact not found" });
    return reply.code(204).send();
  });
}
