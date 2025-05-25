import Stripe from "stripe";
import { db } from "../db";
import { env, stripeConfigured } from "../env";
import { notify } from "./notifications";
import { logAudit } from "./audit";
import { format } from "date-fns";
import type { Payment } from "@prisma/client";

/**
 * Payments.
 *
 * Integration boundary: when STRIPE_SECRET_KEY is configured, bookings are
 * paid via Stripe PaymentIntents (no card data ever touches our database)
 * and settled by the /api/webhooks/stripe handler. Without it, payments run
 * through a clearly-labelled in-app "sandbox" provider so every flow still
 * works end-to-end in local development.
 */

let stripeClient: Stripe | null = null;
export function getStripe(): Stripe | null {
  if (!stripeConfigured) return null;
  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
}

export async function createPaymentIntent(input: {
  bookingIds: string[];
  paymentIds: string[];
  amountPence: number;
  payerEmail: string;
}): Promise<string> {
  const stripe = getStripe();
  if (!stripe) {
    throw new Error(
      "Stripe is not configured — set STRIPE_SECRET_KEY to enable card payments."
    );
  }
  const intent = await stripe.paymentIntents.create({
    amount: input.amountPence,
    currency: "gbp",
    automatic_payment_methods: { enabled: true },
    receipt_email: input.payerEmail,
    metadata: {
      bookingIds: input.bookingIds.join(","),
      paymentIds: input.paymentIds.join(","),
    },
  });

  await db.payment.updateMany({
    where: { id: { in: input.paymentIds } },
    data: { providerRef: intent.id, provider: "stripe" },
  });

  return intent.client_secret!;
}

/** Move bookings past payment: confirm when the tutor doesn't need to approve. */
async function settleBookingsAfterPayment(bookingIds: string[], payerId: string) {
  const bookings = await db.booking.findMany({
    where: { id: { in: bookingIds }, status: "PENDING" },
    include: {
      tutor: { select: { userId: true, requiresApproval: true, user: { select: { name: true } } } },
      student: { select: { name: true } },
    },
  });

  for (const booking of bookings) {
    const requiresApproval = booking.tutor.requiresApproval;
    await db.booking.update({
      where: { id: booking.id },
      data: requiresApproval
        ? { expiresAt: null }
        : { status: "CONFIRMED", expiresAt: null },
    });
    const tutorName = booking.tutor.user.name ?? "Your tutor";
    if (requiresApproval) {
      await notify({
        userId: booking.tutor.userId,
        type: "BOOKING",
        title: "New booking request",
        body: `${booking.student.name ?? "A student"} paid for a lesson on ${format(booking.startAt, "EEE d MMM, HH:mm")}. Approve or decline it.`,
        href: "/tutor/bookings",
      });
    } else {
      await notify([
        {
          userId: payerId,
          type: "BOOKING",
          title: "Booking confirmed",
          body: `Your lesson with ${tutorName} on ${format(booking.startAt, "EEE d MMM, HH:mm")} is confirmed.`,
          href: "/student/bookings",
        },
        {
          userId: booking.tutor.userId,
          type: "BOOKING",
          title: "New lesson booked",
          body: `${booking.student.name ?? "A student"} booked a lesson on ${format(booking.startAt, "EEE d MMM, HH:mm")}.`,
          href: "/tutor/bookings",
        },
      ]);
    }
  }
}

/** Sandbox payment (no Stripe keys): settle immediately. */
export async function markPaymentsPaidSandbox(bookingIds: string[]) {
  const payments = await db.payment.findMany({ where: { bookingId: { in: bookingIds } } });
  await db.payment.updateMany({
    where: { bookingId: { in: bookingIds } },
    data: { status: "PAID", provider: "sandbox", providerRef: "sandbox" },
  });
  const payerId = payments[0]?.payerId;
  if (payerId) await settleBookingsAfterPayment(bookingIds, payerId);
}

/** Called by the Stripe webhook when a PaymentIntent succeeds. */
export async function handlePaymentIntentSucceeded(intentId: string) {
  const payments = await db.payment.findMany({
    where: { providerRef: intentId, status: "PENDING" },
  });
  if (payments.length === 0) return;

  const bookingIds = payments.map((p) => p.bookingId);
  await db.payment.updateMany({
    where: { id: { in: payments.map((p) => p.id) } },
    data: { status: "PAID", provider: "stripe" },
  });
  await settleBookingsAfterPayment(bookingIds, payments[0].payerId);
}

export async function handlePaymentIntentFailed(intentId: string) {
  const payments = await db.payment.findMany({
    where: { providerRef: intentId, status: "PENDING" },
  });
  if (payments.length === 0) return;
  await db.payment.updateMany({
    where: { id: { in: payments.map((p) => p.id) } },
    data: { status: "FAILED" },
  });
  await notify({
    userId: payments[0].payerId,
    type: "PAYMENT",
    title: "Payment failed",
    body: "Your card payment didn't go through. Your booking is on hold — try paying again or choose another slot.",
    href: "/student/bookings",
  });
}

/**
 * Issue a refund for part or all of a payment.
 * Returns the amount actually refunded (pence).
 */
export async function refundPayment(
  payment: Pick<
    Payment,
    "id" | "provider" | "providerRef" | "amount" | "refundedAmount"
  >,
  pence: number,
  reason: string
): Promise<number> {
  const amountPence = Math.round(Number(payment.amount) * 100);
  const alreadyRefunded = Math.round(Number(payment.refundedAmount ?? 0) * 100);
  const toRefund = Math.min(Math.max(0, pence), amountPence - alreadyRefunded);
  if (toRefund <= 0) return 0;

  if (payment.provider === "stripe" && payment.providerRef) {
    const stripe = getStripe();
    if (!stripe) throw new Error("Stripe is not configured.");
    await stripe.refunds.create({
      payment_intent: payment.providerRef,
      amount: toRefund,
      reason: "requested_by_customer",
    });
  }

  const newRefunded = alreadyRefunded + toRefund;
  await db.payment.update({
    where: { id: payment.id },
    data: {
      refundedAmount: newRefunded / 100,
      refundedAt: new Date(),
      refundReason: reason,
      status: newRefunded >= amountPence ? "REFUNDED" : "PAID",
    },
  });

  await logAudit({
    action: "payment.refund",
    entity: "Payment",
    entityId: payment.id,
    metadata: { pence: toRefund, reason },
  });

  return toRefund;
}

/** Verify a Stripe webhook signature. */
export function verifyStripeWebhook(
  rawBody: string | Buffer,
  signature: string
): Stripe.Event {
  const stripe = getStripe();
  if (!stripe || !env.STRIPE_WEBHOOK_SECRET) {
    throw new Error("Stripe webhook is not configured.");
  }
  return stripe.webhooks.constructEvent(
    rawBody,
    signature,
    env.STRIPE_WEBHOOK_SECRET
  );
}
