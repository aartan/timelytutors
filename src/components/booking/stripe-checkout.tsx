"use client";

import { useState } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/shared/form";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

/**
 * Stripe payment step. Only rendered when Stripe is fully configured;
 * otherwise the booking wizard uses the labelled sandbox provider.
 */
export function StripeCheckout({
  clientSecret,
  onPaid,
  onError,
}: {
  clientSecret: string;
  onPaid: () => void;
  onError: (message: string) => void;
}) {
  const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

  if (!stripePromise) {
    return (
      <FieldError message="Stripe keys are missing — refresh or use the sandbox provider." />
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: {
          variables: {
            colorPrimary: "#4f46e5",
            colorText: "#1c1917",
            colorBackground: "#ffffff",
            borderRadius: "8px",
            fontFamily:
              "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          },
        },
      }}
    >
      <PaymentForm clientSecret={clientSecret} onPaid={onPaid} onError={onError} />
    </Elements>
  );
}

function PaymentForm({
  clientSecret,
  onPaid,
  onError,
}: {
  clientSecret: string;
  onPaid: () => void;
  onError: (message: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePay() {
    if (!stripe || !elements) return;
    setPaying(true);
    setError(null);
    const { error: confirmError } = await stripe.confirmPayment({
      elements,
      clientSecret,
      confirmParams: {
        return_url: `${window.location.origin}/student/bookings?paid=1`,
      },
    });
    if (confirmError) {
      setError(confirmError.message ?? "Payment failed.");
      onError(confirmError.message ?? "Payment failed.");
      setPaying(false);
    } else {
      onPaid();
    }
  }

  return (
    <div className="rounded-xl border bg-card p-5 shadow-soft">
      <p className="mb-4 text-sm font-semibold">Card payment</p>
      <PaymentElement />
      {error && <div className="mt-3"><FieldError message={error} /></div>}
      <Button size="lg" className="mt-5 w-full" onClick={handlePay} loading={paying}>
        Pay securely with Stripe
      </Button>
      <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">
        Payments are processed by Stripe. Your card details never touch our servers.
      </p>
    </div>
  );
}
