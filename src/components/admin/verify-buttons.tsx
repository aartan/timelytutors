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
import { verifyTutorAction } from "@/lib/actions/admin-actions";

export function VerifyButtons({ tutorId }: { tutorId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  function run(approve: boolean) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("tutorId", tutorId);
      fd.set("approve", String(approve));
      fd.set("reason", reason);
      const result = await verifyTutorAction(fd);
      if (result.ok) {
        toast.success(approve ? "Tutor approved" : "Application rejected");
        setOpen(false);
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't update.");
      }
    });
  }

  return (
    <>
      <Button onClick={() => run(true)} loading={pending}>
        <CheckCircle2 className="h-4 w-4" /> Approve & verify
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline">
            <XCircle className="h-4 w-4" /> Reject
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject this application?</DialogTitle>
            <DialogDescription>
              The tutor sees your reason and can update their profile to resubmit.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="reject-reason">Reason</Label>
            <Textarea
              id="reject-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="e.g. Please upload a clearer photo ID."
              required
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => run(false)} loading={pending}>
              Reject application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
