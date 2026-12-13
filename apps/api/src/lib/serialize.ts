import type { Contact, Channel } from "@prisma/client";
import type { ChannelDto, ChannelStatus, ChannelType, ContactDto } from "@wa/shared";

function parseTags(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}

export function contactToDto(contact: Contact): ContactDto {
  return {
    id: contact.id,
    phone: contact.phone,
    name: contact.name,
    tags: parseTags(contact.tags),
    optIn: contact.optIn,
    optedOut: contact.optedOut,
    createdAt: contact.createdAt.toISOString(),
  };
}

export function channelToDto(channel: Channel): ChannelDto {
  return {
    id: channel.id,
    type: channel.type as ChannelType,
    label: channel.label,
    status: channel.status as ChannelStatus,
    phoneNumber: channel.phoneNumber,
    dailyLimit: channel.dailyLimit,
    createdAt: channel.createdAt.toISOString(),
  };
}
