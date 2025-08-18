"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldError } from "@/components/shared/form";
import { deleteChildAction, upsertChildAction } from "@/lib/actions/child-actions";

export function ChildForm({
  child,
  subjects,
  levels,
  onSaved,
}: {
  child: {
    id: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string | null;
    educationLevelId: string | null;
    notes: string | null;
    photoConsent: boolean;
    messagingEnabled: boolean;
    subjectIds: string[];
  } | null;
  subjects: { id: string; name: string }[];
  levels: { id: string; name: string }[];
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await upsertChildAction(formData);
      if (result.ok) {
        toast.success(child ? "Profile updated" : "Child added");
        router.refresh();
        onSaved?.();
      } else {
        setError(result.error ?? "Couldn't save.");
      }
    });
  }

  const dob = child?.dateOfBirth ? child.dateOfBirth.slice(0, 10) : "";

  return (
    <form action={submit} className="space-y-5">
      {child && <input type="hidden" name="childId" value={child.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="firstName">First name</Label>
          <Input id="firstName" name="firstName" defaultValue={child?.firstName} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="lastName">Last name</Label>
          <Input id="lastName" name="lastName" defaultValue={child?.lastName} required />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="dateOfBirth">Date of birth</Label>
          <Input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={dob} />
          <p className="text-xs text-muted-foreground">
            Used for safeguarding and to recommend the right level.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="educationLevelId">Current level</Label>
          <Select id="educationLevelId" name="educationLevelId" defaultValue={child?.educationLevelId ?? ""}>
            <option value="">Not sure yet</option>
            {levels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Subjects they&apos;re learning</Label>
        <div className="flex flex-wrap gap-2">
          {subjects.map((s) => {
            const checked = child?.subjectIds.includes(s.id) ?? false;
            return (
              <label
                key={s.id}
                className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm"
              >
                <Checkbox name="subjectIds" value={s.id} defaultChecked={checked} />
                {s.name}
              </label>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Subjects help us match you with the right tutors.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes for tutors</Label>
        <Textarea
          id="notes"
          name="notes"
          defaultValue={child?.notes ?? ""}
          rows={2}
          placeholder="e.g. Sophie is shy at first; gentle encouragement works best."
        />
      </div>

      <div className="space-y-3 rounded-xl border bg-secondary/30 p-4">
        <p className="text-sm font-semibold">Safeguarding & consent</p>
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            Allow {child?.firstName || "your child"}&apos;s first name to appear on bookings
          </span>
          <Switch name="photoConsent" defaultChecked={child?.photoConsent ?? false} />
        </label>
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            Allow tutors to discuss {child?.firstName || "your child"} in booking messages
          </span>
          <Switch name="messagingEnabled" defaultChecked={child?.messagingEnabled ?? false} />
        </label>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          You always book, pay and message on your child&apos;s behalf. These toggles
          control what details tutors see — children never get their own accounts.
        </p>
      </div>

      {error && <FieldError message={error} />}
      <Button type="submit" loading={pending}>
        {child ? "Save changes" : "Add child"}
      </Button>
    </form>
  );
}

export function DeleteChildButton({ childId, name }: { childId: string; name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function remove() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("childId", childId);
      const result = await deleteChildAction(fd);
      if (result.ok) {
        toast.success("Child profile removed");
        setOpen(false);
        router.push("/parent/children");
        router.refresh();
      } else {
        setError(result.error ?? "Couldn't remove.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Trash2 className="h-3.5 w-3.5" /> Remove profile
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Remove {name}&apos;s profile?</DialogTitle>
          <DialogDescription>
            Their lesson history and progress notes will be deleted. This can&apos;t be
            undone.
          </DialogDescription>
        </DialogHeader>
        {error && <FieldError message={error} />}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Keep profile
          </Button>
          <Button variant="destructive" onClick={remove} loading={pending}>
            Remove {name}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
