import { db } from "../db";
import type { User } from "@prisma/client";
import { notify } from "./notifications";
import { logAudit } from "./audit";
import { money } from "../format";

/**
 * Payouts.
 *
 * Tutor earnings accrue from completed, paid lessons (net of commission).
 * Tutors request a payout; admins approve it. Approval marks the payout PAID
 * and records the transfer — in production this step should trigger a real
 * transfer via Stripe Connect (see README "Tutor payouts").
 */

export async function earningsBalance(tutorId: string): Promise<number> {
  const paid = await db.payment.aggregate({
    where: {
      booking: { tutorId, status: { in: ["CONFIRMED", "COMPLETED"] } },
      status: { in: ["PAID", "REFUNDED"] },
    },
    _sum: { tutorNet: true },
  });
  const refunded = await db.payment.aggregate({
    where: {
      booking: { tutorId },
      status: "REFUNDED",
    },
    _sum: { tutorNet: true },
  });
  const paidOut = await db.payout.aggregate({
    where: { tutorId, status: { in: ["PENDING", "PROCESSING", "PAID"] } },
    _sum: { amount: true },
  });
  const gross = Number(paid._sum.tutorNet ?? 0);
  const refunds = Number(refunded._sum.tutorNet ?? 0);
  const out = Number(paidOut._sum.amount ?? 0);
  return Math.max(0, Math.round((gross - refunds - out) * 100) / 100);
}

export async function requestPayout(tutorId: string, userId: string) {
  const balance = await earningsBalance(tutorId);
  if (balance < 10) {
    throw new Error("You need at least £10 of cleared earnings to request a payout.");
  }
  const existing = await db.payout.findFirst({
    where: { tutorId, status: { in: ["PENDING", "PROCESSING"] } },
  });
  if (existing) throw new Error("You already have a payout request in progress.");

  const payout = await db.payout.create({
    data: {
      tutorId,
      amount: balance,
      currency: "GBP",
      periodStart: new Date(0),
      periodEnd: new Date(),
      status: "PENDING",
    },
  });

  await notify({
    userId,
    type: "PAYMENT",
    title: "Payout requested",
    body: `Your payout request for ${money(balance)} is now with the Timely Tutors team for approval.`,
    href: "/tutor/earnings",
  });
  await logAudit({
    actorId: userId,
    action: "payout.request",
    entity: "Payout",
    entityId: payout.id,
    metadata: { amount: balance },
  });
  return payout;
}

export async function processPayout(
  admin: User,
  payoutId: string,
  decision: { approve: boolean; note?: string }
) {
  const payout = await db.payout.findUnique({
    where: { id: payoutId },
    include: { tutor: { select: { userId: true } } },
  });
  if (!payout) throw new Error("Payout not found.");
  if (payout.status !== "PENDING") throw new Error("Payout already processed.");

  await db.payout.update({
    where: { id: payoutId },
    data: {
      status: decision.approve ? "PAID" : "REJECTED",
      processedById: admin.id,
      processedAt: new Date(),
      note: decision.note,
    },
  });

  await notify({
    userId: payout.tutor.userId,
    type: "PAYMENT",
    title: decision.approve ? "Payout approved" : "Payout not approved",
    body: decision.approve
      ? `Your payout of ${money(Number(payout.amount))} has been approved and is on its way.`
      : `Your payout request of ${money(Number(payout.amount))} couldn't be approved. ${decision.note ?? "Please contact support for details."}`,
    href: "/tutor/earnings",
  });

  await logAudit({
    actorId: admin.id,
    action: decision.approve ? "payout.approve" : "payout.reject",
    entity: "Payout",
    entityId: payoutId,
    metadata: { note: decision.note ?? null },
  });
}

export interface MonthlyEarning {
  month: string; // yyyy-MM
  gross: number;
  net: number;
  lessons: number;
}

export async function monthlyEarnings(tutorId: string, months = 6): Promise<MonthlyEarning[]> {
  const since = new Date();
  since.setDate(1);
  since.setMonth(since.getMonth() - (months - 1));
  since.setHours(0, 0, 0, 0);

  const payments = await db.payment.findMany({
    where: {
      booking: { tutorId, status: { in: ["CONFIRMED", "COMPLETED"] } },
      status: { in: ["PAID", "REFUNDED"] },
      createdAt: { gte: since },
    },
    select: {
      amount: true,
      tutorNet: true,
      refundedAmount: true,
      createdAt: true,
    },
  });

  const map = new Map<string, MonthlyEarning>();
  for (const p of payments) {
    const key = p.createdAt.toISOString().slice(0, 7);
    const entry = map.get(key) ?? { month: key, gross: 0, net: 0, lessons: 0 };
    entry.gross += Number(p.amount) - Number(p.refundedAmount ?? 0);
    entry.net += Number(p.tutorNet);
    entry.lessons += 1;
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
}
