# WA Suite — WhatsApp Bulk Sender (Cloud API + Baileys)

Multi-tenant dashboard jo **official WhatsApp Cloud API** aur **unofficial Baileys**
dono ko ek hi web UI se chalata hai.

> ⚠️ **Baileys = unofficial.** WhatsApp ki Terms of Service violate karta hai aur
> numbers permanently ban ho sakte hain. Compliance/bulk ke liye **Cloud API** use karein.
> App Baileys ke liye rate-limits + safety caps deta hai, magar ban ka risk khatam nahi hota.

## Stack

- **API:** Fastify + TypeScript (`apps/api`)
- **Web:** React + Vite + Tailwind (`apps/web`)
- **Shared:** zod schemas + DTO types (`packages/shared`)
- **DB:** Prisma — local dev **SQLite**, production **PostgreSQL**
- **Queue (M4):** Redis + BullMQ

## Quick start (local)

```bash
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

- API → http://localhost:4000/api  (health: `/api/health`)
- Web → http://localhost:5173

Seed login: **demo@wa.local / demo1234**

Migrations ke baghair schema sync + demo data:

```bash
npm run setup   # install + generate + push
npm run db:seed
```

## Scripts

| Script | Kaam |
|---|---|
| `npm run dev` | API + Web dono |
| `npm run dev:api` / `dev:web` | alag alag |
| `npm run db:generate` | Prisma client |
| `npm run db:push` | schema → DB sync |
| `npm run db:seed` | demo user/org/contacts/channels |
| `npm run build` | web production build |

## Project structure

```
apps/
  api/
    prisma/schema.prisma      # multi-tenant models (enum-free → SQLite + Postgres)
    prisma/seed.ts
    src/
      auth.ts                 # JWT + authenticate / requireOrg guards
      db.ts                   # Prisma client
      env.ts                  # zod-validated env (.env auto-loaded)
      routes/                 # auth, orgs, contacts, channels
      providers/              # ChannelProvider: cloud.ts + baileys.ts (M2/M3)
  web/
    src/lib/api.ts            # fetch wrapper + token
    src/lib/auth.tsx          # session/org context
    src/pages/                # Login, Register, Dashboard, Channels, Contacts
    src/components/           # Layout, AuthShell
packages/shared/              # zod schemas + DTOs
docker-compose.yml            # Postgres + Redis (production parity)
```

## Status

### M1 (done)

- [x] Multi-tenant schema: `Organization`, `Membership`, org-scoped `Channel` / `Contact` / etc.
- [x] Auth: register (user + org + owner), login, `/me`, switch org, create org
- [x] RBAC fields (`owner`/`admin`/`agent`) + `requireOrg` membership guard
- [x] Contacts CRUD (org-scoped, search, tags, opt-in/out flags) + **CSV bulk import**
- [x] Channels create/list/delete with Cloud/Baileys type + limits
- [x] React dashboard shell, org switcher, login/register
- [x] `ChannelProvider` interface + provider stubs

### M2 (done)

- [x] Baileys connection manager (one socket per channel) + auto-reconnect
- [x] QR login — `POST /channels/:id/connect`, poll `GET /channels/:id/status`
- [x] Auth session persisted on disk (`.baileys/<channelId>`) → no re-scan on restart
- [x] Sessions restored automatically on boot
- [x] Single send — `POST /messages/send` + `MessageLog` history
- [x] Channels UI: Connect button + QR modal
- [x] **Send** page: pick sender + contact/number + type message + send, with recent logs

## How to send your first message

1. **Channels** tab → *Add channel* → type **Baileys** → label → Add.
2. Channel card pe **Connect** → QR modal khulega.
3. Phone: WhatsApp → **Settings → Linked devices → Link a device** → QR scan.
4. Status **connected** hote hi modal band ho jayega.
5. **Send** tab → sender select → contact choose ya number type → message likh → **Send message**.

> Session restart ke baad bhi rehti hai (`.baileys/` folder). Disconnect/Logout karne pe
> dobara QR scan karna hoga. Cloud API (official) send **M3** mein aayega.

## Roadmap

- **M2:** Baileys connect (QR) + SessionManager + single send + logs ✅
- **M3:** Cloud API connect + per-channel webhook + templates
- **M4:** Campaigns + Redis/BullMQ throttling + scheduling + pause/resume
- **M5:** Opt-out/suppression + safety guardrails + analytics + per-org quotas
- **M6:** Render deploy + hardening (+ Meta Embedded Signup, billing)

## Production notes (Render / Postgres)

1. `apps/api/prisma/schema.prisma` mein `provider = "sqlite"` → `"postgresql"`.
2. `DATABASE_URL` Render Postgres se set karein.
3. Env: `JWT_SECRET` (strong), `WEB_ORIGIN`, `PORT`.
4. Render services:
   - **Postgres** + **Redis**
   - **Web Service** → API
   - **Background Worker** (always-on) → Baileys sessions + BullMQ *(M2+)*
5. `JWT_SECRET` production mein long random string hona chahiye.

## Security / compliance checklist

- [ ] Har tenant ka data `orgId` se scoped — repository layer enforce karta hai
- [ ] Cloud API creds at-rest encrypt (M3)
- [ ] Baileys session auth DB/Redis mein persist, encrypted (M2)
- [ ] Opt-in tracking + `STOP` suppression (M5)
- [ ] Per-org message quotas + audit logs (M5)
