"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setUserSuspendedAction } from "@/lib/actions/admin-actions";

export function SuspendButton({ userId, suspended, name }: { userId: string; suspended: boolean; name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("userId", userId);
      fd.set("suspend", String(!suspended));
      const result = await setUserSuspendedAction(fd);
      if (result.ok) {
        toast.success(suspended ? `${name} unsuspended` : `${name} suspended`);
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't update.");
      }
    });
  }

  return (
    <Button
      variant={suspended ? "soft" : "outline"}
      size="sm"
      onClick={toggle}
      loading={pending}
    >
      {suspended ? "Unsuspend" : "Suspend"}
    </Button>
  );
}
