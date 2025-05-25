import { db } from "../db";
import { notify } from "./notifications";

/**
 * Messaging.
 *
 * Safeguarding note: conversation participants are always account holders
 * (students, parents, tutors). Child profiles never hold accounts, so a
 * child's contact details are never exposed to a tutor — tutors always talk
 * to the parent/guardian account.
 */

export async function listConversations(userId: string) {
  const conversations = await db.conversation.findMany({
    where: { participants: { some: { userId } } },
    include: {
      participants: {
        include: { user: { select: { id: true, name: true, image: true, role: true } } },
      },
      booking: {
        select: { subject: { select: { name: true } } },
      },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, createdAt: true, senderId: true },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return conversations.map((c) => {
    const me = c.participants.find((p) => p.userId === userId);
    const other = c.participants.find((p) => p.userId !== userId);
    return {
      id: c.id,
      title: c.title,
      bookingSubject: c.booking?.subject.name,
      otherUser: other?.user ?? null,
      lastMessage: c.messages[0] ?? null,
      updatedAt: c.updatedAt,
      hasUnread: c.messages.some((m) => m.senderId !== userId && (!me || !me.readAt || me.readAt < m.createdAt)),
    };
  });
}

export async function getConversation(userId: string, conversationId: string) {
  const conversation = await db.conversation.findFirst({
    where: { id: conversationId, participants: { some: { userId } } },
    include: {
      participants: {
        include: { user: { select: { id: true, name: true, image: true, role: true } } },
      },
      booking: {
        select: {
          id: true,
          startAt: true,
          subject: { select: { name: true } },
          child: { select: { firstName: true, lastName: true } },
        },
      },
      messages: {
        orderBy: { createdAt: "asc" },
        take: 200,
        include: { sender: { select: { id: true, name: true, image: true } } },
      },
    },
  });
  if (!conversation) return null;

  await db.conversationParticipant.updateMany({
    where: { conversationId, userId },
    data: { readAt: new Date() },
  });

  const other = conversation.participants.find((p) => p.userId !== userId);
  return { ...conversation, otherUser: other?.user ?? null };
}

export async function sendMessage(input: {
  senderId: string;
  conversationId: string;
  body: string;
  attachmentUrl?: string;
  attachmentName?: string;
}) {
  const { senderId, conversationId, body, attachmentUrl, attachmentName } = input;

  const participant = await db.conversationParticipant.findFirst({
    where: { conversationId, userId: senderId },
  });
  if (!participant) throw new Error("You're not part of this conversation.");

  const message = await db.message.create({
    data: {
      conversationId,
      senderId,
      body,
      attachmentUrl: attachmentUrl ?? null,
      attachmentName: attachmentName ?? null,
    },
  });
  await db.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  });

  const others = await db.conversationParticipant.findMany({
    where: { conversationId, userId: { not: senderId } },
    select: { userId: true },
  });

  const sender = await db.user.findUnique({
    where: { id: senderId },
    select: { name: true },
  });

  await notify(
    others.map((o) => ({
      userId: o.userId,
      type: "MESSAGE" as const,
      title: `New message from ${sender?.name ?? "your contact"}`,
      body: body.slice(0, 120) + (body.length > 120 ? "…" : ""),
      href: "/messages",
    }))
  );

  return message;
}
