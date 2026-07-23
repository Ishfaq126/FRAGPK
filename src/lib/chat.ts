import "server-only";
import { prisma } from "@/lib/prisma";
import { broadcastServer, chatTopic } from "@/lib/realtime/channels";

export class ChatActionError extends Error {}

export async function getOrCreateGlobalChannel() {
  const existing = await prisma.chatChannel.findFirst({ where: { type: "GLOBAL" } });
  if (existing) return existing;
  return prisma.chatChannel.create({ data: { type: "GLOBAL" } });
}

export async function getOrCreateMatchChannel(matchId: string) {
  const existing = await prisma.chatChannel.findFirst({ where: { type: "MATCH", matchId } });
  if (existing) return existing;
  return prisma.chatChannel.create({ data: { type: "MATCH", matchId } });
}

/** GLOBAL is open to any authenticated user; MATCH channels are restricted to registered players, the assigned freelancer, and admins. */
export async function assertChannelAccess(channelId: string, user: { id: string; role: string }) {
  const channel = await prisma.chatChannel.findUniqueOrThrow({ where: { id: channelId } });
  if (channel.type === "GLOBAL") return channel;
  if (user.role === "ADMIN") return channel;

  if (channel.type === "MATCH" && channel.matchId) {
    const match = await prisma.match.findUniqueOrThrow({ where: { id: channel.matchId } });
    if (match.freelancerId === user.id) return channel;
    const registration = await prisma.matchRegistration.findUnique({
      where: { matchId_playerId: { matchId: channel.matchId, playerId: user.id } },
    });
    if (registration) return channel;
  }

  throw new ChatActionError("You don't have access to this chat");
}

/**
 * Flattens each row to `{authorIgn, authorRole}` (matching the shape the
 * realtime broadcast in sendMessage() below already sends) instead of
 * leaving them nested under `.author` — the client's ChatMessage type reads
 * these as top-level fields, so leaving them nested silently dropped the
 * sender's name for every message loaded from history (not just live ones).
 */
export async function listMessages(channelId: string, take = 50) {
  const messages = await prisma.chatMessage.findMany({
    where: { channelId },
    orderBy: { createdAt: "desc" },
    take,
    include: { author: { select: { pubgIgn: true, role: true } } },
  });
  return messages.reverse().map((m) => ({
    id: m.id,
    body: m.body,
    authorIgn: m.author.pubgIgn,
    authorRole: m.author.role,
    createdAt: m.createdAt.toISOString(),
    isSystem: m.isSystem,
  }));
}

export async function sendMessage(params: { channelId: string; authorId: string; body: string }) {
  const message = await prisma.chatMessage.create({
    data: { channelId: params.channelId, authorId: params.authorId, body: params.body },
    include: { author: { select: { pubgIgn: true, role: true } } },
  });

  await broadcastServer(chatTopic(params.channelId), "new_message", {
    id: message.id,
    body: message.body,
    authorIgn: message.author.pubgIgn,
    authorRole: message.author.role,
    createdAt: message.createdAt.toISOString(),
  });

  return message;
}

/** Attributed to the acting freelancer/admin but rendered as a centered system notice (see ChatMessageBubble). Used for things like disqualification announcements. */
export async function sendSystemMessage(params: { channelId: string; actorId: string; body: string }) {
  const message = await prisma.chatMessage.create({
    data: { channelId: params.channelId, authorId: params.actorId, body: params.body, isSystem: true },
    include: { author: { select: { pubgIgn: true, role: true } } },
  });

  await broadcastServer(chatTopic(params.channelId), "new_message", {
    id: message.id,
    body: message.body,
    authorIgn: message.author.pubgIgn,
    authorRole: message.author.role,
    createdAt: message.createdAt.toISOString(),
    isSystem: true,
  });

  return message;
}
