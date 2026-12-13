import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

try {
  process.loadEnvFile();
} catch {
  /* ignore */
}

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("demo1234", 10);

  const user = await prisma.user.upsert({
    where: { email: "demo@wa.local" },
    update: {},
    create: { name: "Demo User", email: "demo@wa.local", passwordHash },
  });

  const org = await prisma.organization.upsert({
    where: { slug: "demo-co" },
    update: {},
    create: { name: "Demo Co", slug: "demo-co" },
  });

  await prisma.membership.upsert({
    where: { userId_orgId: { userId: user.id, orgId: org.id } },
    update: {},
    create: { userId: user.id, orgId: org.id, role: "owner" },
  });

  const contacts = [
    { phone: "+923001234567", name: "Ayesha Khan", tags: ["lead"] },
    { phone: "+923009876543", name: "Bilal Ahmed", tags: ["customer"] },
    { phone: "+923331112223", name: "Sara Ali", tags: ["vip"] },
    { phone: "+923451234000", name: "Usman Tariq", tags: [] },
    { phone: "+923217654321", name: "Hina Rauf", tags: ["lead", "newsletter"] },
  ];

  for (const c of contacts) {
    await prisma.contact.upsert({
      where: { orgId_phone: { orgId: org.id, phone: c.phone } },
      update: {},
      create: {
        orgId: org.id,
        phone: c.phone,
        name: c.name,
        tags: c.tags.length ? JSON.stringify(c.tags) : null,
      },
    });
  }

  const channelCount = await prisma.channel.count({ where: { orgId: org.id } });
  if (channelCount === 0) {
    await prisma.channel.createMany({
      data: [
        {
          orgId: org.id,
          type: "baileys",
          label: "Sales (Baileys)",
          status: "disconnected",
          dailyLimit: 500,
        },
        {
          orgId: org.id,
          type: "cloud",
          label: "Support (Cloud API)",
          status: "disconnected",
          dailyLimit: 1000,
        },
      ],
    });
  }

  console.log("Seed complete.");
  console.log("Login with  demo@wa.local  /  demo1234");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
