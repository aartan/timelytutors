"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { adminCancelBookingAction } from "@/lib/actions/admin-actions";

export function AdminCancelButton({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  function run() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("bookingId", bookingId);
      fd.set("reason", reason);
      const result = await adminCancelBookingAction(fd);
      if (result.ok) {
        toast.success("Booking cancelled with full refund");
        setOpen(false);
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't cancel.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <ShieldAlert className="h-3.5 w-3.5" /> Cancel & refund
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel and refund</DialogTitle>
          <DialogDescription>
            This cancels the booking for both parties and refunds any payment in
            full. The reason is visible to both users.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="admin-reason">Reason</Label>
          <Textarea
            id="admin-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="e.g. Dispute resolved in the student's favour."
            required
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Never mind
          </Button>
          <Button variant="destructive" onClick={run} loading={pending}>
            Cancel & refund
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
