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

/** Platform revenue report (CSV) — admin only. */
export async function GET() {
  const session = await getSession();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payments = await db.payment.findMany({
    include: {
      payer: { select: { name: true, email: true } },
      booking: {
        select: {
          tutor: { select: { user: { select: { name: true } } } },
          subject: { select: { name: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });

  const body = csv([
    ["Date", "Payer", "Payer email", "Tutor", "Subject", "Gross", "Platform fee", "Tutor net", "Status"],
    ...payments.map((p) => [
      p.createdAt.toISOString(),
      p.payer.name ?? "",
      p.payer.email,
      p.booking.tutor.user.name ?? "",
      p.booking.subject.name,
      Number(p.amount).toFixed(2),
      Number(p.platformFee).toFixed(2),
      Number(p.tutorNet).toFixed(2),
      p.status,
    ]),
  ]);

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="timely-tutors-revenue.csv"',
    },
  });
}
