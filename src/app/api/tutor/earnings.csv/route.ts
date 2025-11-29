import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

function csv(rows: (string | number)[][]) {
  return rows
    .map((r) =>
      r
        .map((cell) => {
          const s = String(cell);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(",")
    )
    .join("\n");
}

/** Tutor transaction report (CSV) — the tutor's own earnings data. */
export async function GET() {
  const session = await getSession();
  if (!session?.user || session.user.role !== "TUTOR") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const profile = await db.tutorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

  const payments = await db.payment.findMany({
    where: { booking: { tutorId: profile.id } },
    include: {
      booking: {
        select: {
          startAt: true,
          subject: { select: { name: true } },
          student: { select: { name: true } },
          status: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const body = csv([
    ["Date", "Student", "Subject", "Lesson date", "Booking status", "Gross", "Platform fee", "Tutor net", "Payment status"],
    ...payments.map((p) => [
      p.createdAt.toISOString(),
      p.booking.student.name ?? "",
      p.booking.subject.name,
      p.booking.startAt.toISOString(),
      p.booking.status,
      Number(p.amount).toFixed(2),
      Number(p.platformFee).toFixed(2),
      Number(p.tutorNet).toFixed(2),
      p.status,
    ]),
  ]);

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="timely-tutors-earnings.csv"',
    },
  });
}
