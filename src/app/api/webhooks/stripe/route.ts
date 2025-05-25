import { NextResponse } from "next/server";
import {
  verifyStripeWebhook,
  handlePaymentIntentSucceeded,
  handlePaymentIntentFailed,
} from "@/lib/services/payments";
import { stripeConfigured } from "@/lib/env";

/**
 * Stripe webhook. Verifies the signature before touching any data.
 * Local development: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`
 */
export async function POST(req: Request) {
  if (!stripeConfigured) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 404 });
  }

  const body = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  try {
    const event = verifyStripeWebhook(body, signature);

    switch (event.type) {
      case "payment_intent.succeeded":
        await handlePaymentIntentSucceeded(event.data.object.id);
        break;
      case "payment_intent.payment_failed":
        await handlePaymentIntentFailed(event.data.object.id);
        break;
      default:
        // Handled events are acknowledged; everything else is ignored.
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[stripe] webhook error:", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 400 });
  }
}
