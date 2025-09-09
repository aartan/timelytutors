"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, XCircle } from "lucide-react";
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
import { processPayoutAction } from "@/lib/actions/admin-actions";

export function PayoutDecisionButtons({ payoutId }: { payoutId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");

  function run(approve: boolean) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("payoutId", payoutId);
      fd.set("approve", String(approve));
      fd.set("note", note);
      const result = await processPayoutAction(fd);
      if (result.ok) {
        toast.success(approve ? "Payout approved" : "Payout rejected");
        setOpen(false);
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't process.");
      }
    });
  }

  return (
    <div className="flex gap-2">
      <Button size="sm" onClick={() => run(true)} loading={pending}>
        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <XCircle className="h-3.5 w-3.5" /> Reject
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject this payout?</DialogTitle>
            <DialogDescription>The tutor is notified with your note.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="payout-note">Note</Label>
            <Textarea
              id="payout-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="e.g. Please complete your tax details first."
            />
          </div>
          <DialogFooter>
            <Button variant="destructive" onClick={() => run(false)} loading={pending}>
              Reject payout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
