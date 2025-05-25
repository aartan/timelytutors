import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { notify } from "@/lib/services/notifications";
import { format } from "date-fns";

function authorized(req: Request): boolean {
  if (env.CRON_SECRET) {
    return req.headers.get("authorization") === `Bearer ${env.CRON_SECRET}`;
  }
  return process.env.NODE_ENV !== "production";
}

/**
 * Housekeeping:
 *  - release unpaid (expired) bookings so slots free up
 *  - auto-complete lessons that finished more than 30 minutes ago
 */
export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();

  const expired = await db.booking.findMany({
    where: {
      status: "PENDING",
      expiresAt: { lt: now },
      payment: { status: "PENDING" },
    },
    select: { id: true, studentId: true },
  });
  if (expired.length > 0) {
    await db.booking.updateMany({
      where: { id: { in: expired.map((b) => b.id) } },
      data: { status: "CANCELLED", cancelledAt: now, cancelledReason: "Payment not completed" },
    });
    await notify(
      expired.map((b) => ({
        userId: b.studentId,
        type: "BOOKING" as const,
        title: "Booking released",
        body: "An unpaid booking was released so the slot could be offered to others.",
        href: "/student/bookings",
      }))
    );
  }

  const finished = await db.booking.findMany({
    where: {
      status: "CONFIRMED",
      endAt: { lt: new Date(now.getTime() - 30 * 60 * 1000) },
    },
    select: { id: true, startAt: true, studentId: true },
  });
  if (finished.length > 0) {
    await db.booking.updateMany({
      where: { id: { in: finished.map((b) => b.id) } },
      data: { status: "COMPLETED" },
    });
    await notify(
      finished.map((b) => ({
        userId: b.studentId,
        type: "BOOKING" as const,
        title: "Lesson completed",
        body: `Your lesson on ${format(b.startAt, "EEE d MMM")} is marked complete. How did it go?`,
        href: "/student/bookings",
      }))
    );
  }

  return NextResponse.json({ released: expired.length, completed: finished.length });
}
