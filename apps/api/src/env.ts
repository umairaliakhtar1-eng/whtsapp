import { z } from "zod";

// Load .env for the API process (Node 20.12+ built-in).
try {
  process.loadEnvFile();
} catch {
  /* .env optional in production (env vars injected by platform) */
}

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(8, "JWT_SECRET must be at least 8 chars"),
  PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.string().default("http://localhost:5173"),
  NODE_ENV: z.string().default("development"),
});

export const env = envSchema.parse(process.env);
