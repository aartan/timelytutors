import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { listConversations, getConversation } from "@/lib/services/messages";
import { MessagesClient } from "@/components/messaging/messages-client";

export const dynamic = "force-dynamic";

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const sp = await searchParams;

  // Deep link from a booking: resolve its conversation.
  const bookingId = typeof sp.booking === "string" ? sp.booking : null;
  if (bookingId) {
    const conversation = await db.conversation.findFirst({
      where: { bookingId, participants: { some: { userId: user.id } } },
    });
    if (conversation) redirect(`/messages?c=${conversation.id}`);
  }

  const [conversations, selectedId] = await Promise.all([
    listConversations(user.id),
    (typeof sp.c === "string" ? Promise.resolve(sp.c) : null) as Promise<string | null>,
  ]);

  const activeConversation = selectedId
    ? await getConversation(user.id, selectedId)
    : null;

  return (
    <MessagesClient
      me={{ id: user.id, name: user.name ?? "You", image: user.image }}
      conversations={conversations.map((c) => ({
        id: c.id,
        title: c.title ?? "Conversation",
        bookingSubject: c.bookingSubject ?? null,
        otherUser: c.otherUser
          ? {
              id: c.otherUser.id,
              name: c.otherUser.name ?? "User",
              image: c.otherUser.image,
            }
          : null,
        lastMessage: c.lastMessage
          ? { body: c.lastMessage.body, createdAt: c.lastMessage.createdAt.toISOString(), senderId: c.lastMessage.senderId }
          : null,
        updatedAt: c.updatedAt.toISOString(),
        hasUnread: c.hasUnread,
      }))}
      active={
        activeConversation
          ? {
              id: activeConversation.id,
              title: activeConversation.title,
              otherUser: activeConversation.otherUser
                ? {
                    id: activeConversation.otherUser.id,
                    name: activeConversation.otherUser.name ?? "User",
                    image: activeConversation.otherUser.image,
                  }
                : null,
              booking: activeConversation.booking
                ? {
                    startAt: activeConversation.booking.startAt.toISOString(),
                    subjectName: activeConversation.booking.subject.name,
                    childName: activeConversation.booking.child
                      ? `${activeConversation.booking.child.firstName} ${activeConversation.booking.child.lastName}`
                      : null,
                  }
                : null,
              messages: activeConversation.messages.map((m) => ({
                id: m.id,
                body: m.body,
                attachmentUrl: m.attachmentUrl,
                attachmentName: m.attachmentName,
                createdAt: m.createdAt.toISOString(),
                sender: { id: m.sender.id, name: m.sender.name ?? "User", image: m.sender.image },
              })),
            }
          : null
      }
    />
  );
}
