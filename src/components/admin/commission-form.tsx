"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setCommissionAction } from "@/lib/actions/admin-actions";

export function CommissionForm({ rate }: { rate: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function submit(fd: FormData) {
    startTransition(async () => {
      const result = await setCommissionAction(fd);
      if (result.ok) {
        toast.success("Commission rate updated");
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't save.");
      }
    });
  }

  return (
    <form action={submit} className="flex items-end gap-3">
      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="commission">
          Platform commission (%)
        </label>
        <Input
          id="commission"
          name="rate"
          type="number"
          min={0}
          max={99}
          step={0.5}
          defaultValue={Math.round(rate * 1000) / 10}
          className="w-32"
        />
      </div>
      <Button type="submit" loading={pending}>
        Save rate
      </Button>
    </form>
  );
}
