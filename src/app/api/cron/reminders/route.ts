import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { notify } from "@/lib/services/notifications";
import { format } from "date-fns";

function authorized(req: Request): boolean {
  // Vercel Cron sends Authorization: Bearer <CRON_SECRET>.
  if (env.CRON_SECRET) {
    return req.headers.get("authorization") === `Bearer ${env.CRON_SECRET}`;
  }
  return process.env.NODE_ENV !== "production";
}

/**
 * Booking reminders: lessons starting in 1–26 hours get one in-app
 * notification per booking (reminderSentAt guards duplicates).
 */
export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const from = new Date(now.getTime() + 60 * 60 * 1000);
  const to = new Date(now.getTime() + 26 * 60 * 60 * 1000);

  const upcoming = await db.booking.findMany({
    where: {
      status: "CONFIRMED",
      reminderSentAt: null,
      startAt: { gte: from, lte: to },
    },
    select: {
      id: true,
      startAt: true,
      endAt: true,
      studentId: true,
      tutor: { select: { userId: true, user: { select: { name: true } } } },
      subject: { select: { name: true } },
    },
  });

  for (const booking of upcoming) {
    const time = format(booking.startAt, "EEE d MMM, HH:mm");
    await notify([
      {
        userId: booking.studentId,
        type: "BOOKING",
        title: "Lesson tomorrow",
        body: `${booking.subject.name} with ${booking.tutor.user.name ?? "your tutor"} starts at ${time}.`,
        href: "/student/bookings",
      },
      {
        userId: booking.tutor.userId,
        type: "BOOKING",
        title: "Lesson tomorrow",
        body: `You're teaching ${booking.subject.name} at ${time}.`,
        href: "/tutor/bookings",
      },
    ]);
    await db.booking.update({
      where: { id: booking.id },
      data: { reminderSentAt: now },
    });
  }

  return NextResponse.json({ reminded: upcoming.length });
}
