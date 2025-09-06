"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { requestPayoutAction } from "@/lib/actions/payout-actions";

export function PayoutRequestButton({
  balance,
  disabled,
}: {
  balance: number;
  disabled: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function request() {
    startTransition(async () => {
      const result = await requestPayoutAction();
      if (result.ok) {
        toast.success("Payout requested — we'll review it shortly.");
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't request payout.");
      }
    });
  }

  return (
    <Button onClick={request} loading={pending} disabled={disabled}>
      Request payout
      {balance >= 10 && !disabled && (
        <span className="ml-1 font-normal opacity-80">(£{balance.toFixed(2)})</span>
      )}
    </Button>
  );
}
