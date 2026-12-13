import { z } from "zod";

/* ----------------------------- shared constants ---------------------------- */

export const ROLES = ["owner", "admin", "agent"] as const;
export type Role = (typeof ROLES)[number];

export const CHANNEL_TYPES = ["cloud", "baileys"] as const;
export type ChannelType = (typeof CHANNEL_TYPES)[number];

export const CHANNEL_STATUS = [
  "disconnected",
  "connecting",
  "qr",
  "connected",
  "banned",
] as const;
export type ChannelStatus = (typeof CHANNEL_STATUS)[number];

/* --------------------------------- auth ---------------------------------- */

export const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  orgName: z.string().min(2).max(80),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const switchOrgSchema = z.object({
  orgId: z.string().min(1),
});
export type SwitchOrgInput = z.infer<typeof switchOrgSchema>;

export const createOrgSchema = z.object({
  name: z.string().min(2).max(80),
});
export type CreateOrgInput = z.infer<typeof createOrgSchema>;

/* -------------------------------- contacts ------------------------------- */

export const createContactSchema = z.object({
  phone: z
    .string()
    .min(6)
    .max(20)
    .regex(/^[0-9+()\-\s]+$/, "Invalid phone number"),
  name: z.string().max(120).optional().or(z.literal("")),
  tags: z.array(z.string().max(40)).max(20).optional(),
  optIn: z.boolean().optional(),
});
export type CreateContactInput = z.infer<typeof createContactSchema>;

export const updateContactSchema = createContactSchema.partial().extend({
  optedOut: z.boolean().optional(),
});
export type UpdateContactInput = z.infer<typeof updateContactSchema>;

/* ----------------------------- bulk import ------------------------------- */

export const importContactRowSchema = z.object({
  phone: z.string().min(1).max(40),
  name: z.string().max(120).optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
});
export type ImportContactRow = z.infer<typeof importContactRowSchema>;

export const importContactsSchema = z.object({
  contacts: z.array(importContactRowSchema).min(1).max(5000),
});
export type ImportContactsInput = z.infer<typeof importContactsSchema>;

export interface ImportResult {
  received: number;
  created: number;
  skipped: number;
  invalid: number;
  errors: string[];
}

/* -------------------------------- channels ------------------------------- */

export const createChannelSchema = z.object({
  type: z.enum(CHANNEL_TYPES),
  label: z.string().min(2).max(80),
  phoneNumber: z.string().max(30).optional().or(z.literal("")),
});
export type CreateChannelInput = z.infer<typeof createChannelSchema>;

/* -------------------------------- messages ------------------------------- */

export const sendMessageSchema = z.object({
  channelId: z.string().min(1),
  to: z.string().min(6).max(30),
  text: z.string().min(1).max(4096),
});
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export interface ChannelRuntimeStatus {
  status: ChannelStatus;
  qr: string | null;
}

export interface MessageLogDto {
  id: string;
  channelId: string;
  toPhone: string;
  waMessageId: string | null;
  status: string;
  error: string | null;
  createdAt: string;
}

/* --------------------------------- models -------------------------------- */

export interface UserDto {
  id: string;
  name: string;
  email: string;
}

export interface OrgSummary {
  id: string;
  name: string;
  slug: string;
  role: Role;
}

export interface ChannelDto {
  id: string;
  type: ChannelType;
  label: string;
  status: ChannelStatus;
  phoneNumber: string | null;
  dailyLimit: number;
  createdAt: string;
}

export interface ContactDto {
  id: string;
  phone: string;
  name: string | null;
  tags: string[];
  optIn: boolean;
  optedOut: boolean;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  user: UserDto;
  orgs: OrgSummary[];
  activeOrgId: string;
}
