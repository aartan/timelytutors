import { db } from "../db";
import type { NotificationType, UserRole } from "@prisma/client";
import { emailConfigured } from "../env";

export interface NotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  href?: string;
}

/**
 * Centralised notification service. Every notification lands in-app; email
 * is sent only when the user has opted in to email updates for their role
 * and a mail provider is configured.
 */
export async function notify(input: NotificationInput | NotificationInput[]) {
  const items = Array.isArray(input) ? input : [input];
  if (items.length === 0) return;

  await db.notification.createMany({ data: items });

  if (!emailConfigured) return;

  // Send email digests for opted-in users (best-effort, never blocking).
  const users = await db.user.findMany({
    where: { id: { in: items.map((i) => i.userId) } },
    select: {
      id: true,
      email: true,
      role: true,
      studentProfile: { select: { emailUpdates: true } },
      parentProfile: { select: { emailUpdates: true } },
      tutorProfile: { select: { emailUpdates: true } },
    },
  });

  const wantsEmail = (u: (typeof users)[number]) => {
    switch (u.role as UserRole) {
      case "STUDENT":
        return u.studentProfile?.emailUpdates ?? true;
      case "PARENT":
        return u.parentProfile?.emailUpdates ?? true;
      case "TUTOR":
        return u.tutorProfile?.emailUpdates ?? true;
      default:
        return true;
    }
  };

  for (const u of users) {
    if (!wantsEmail(u)) continue;
    const userItems = items.filter((i) => i.userId === u.id);
    if (userItems.length === 0) continue;
    const { sendEmail, emailShell } = await import("../email");
    for (const item of userItems) {
      await sendEmail({
        to: u.email,
        subject: item.title,
        html: emailShell(
          item.title,
          `<p style="font-size:14px;line-height:1.6;color:#44403c;margin:0">${item.body ?? ""}</p>`
        ),
      });
    }
  }
}

export async function markNotificationsRead(userId: string, ids?: string[]) {
  if (ids && ids.length > 0) {
    await db.notification.updateMany({
      where: { id: { in: ids }, userId, readAt: null },
      data: { readAt: new Date() },
    });
  } else {
    await db.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }
}

export async function unreadCount(userId: string): Promise<number> {
  return db.notification.count({ where: { userId, readAt: null } });
}
