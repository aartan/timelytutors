"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addLevelAction,
  addSubjectAction,
  deleteLevelAction,
  deleteSubjectAction,
} from "@/lib/actions/admin-actions";

export function AddSubjectForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function submit(fd: FormData) {
    startTransition(async () => {
      const result = await addSubjectAction(fd);
      if (result.ok) {
        toast.success("Subject added");
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't add.");
      }
    });
  }

  return (
    <form action={submit} className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-5 shadow-soft">
      <div className="min-w-44 space-y-1.5">
        <label className="text-sm font-medium" htmlFor="s-name">Name</label>
        <Input id="s-name" name="name" placeholder="e.g. Latin" required />
      </div>
      <div className="w-36 space-y-1.5">
        <label className="text-sm font-medium" htmlFor="s-icon">Icon (lucide name)</label>
        <Input id="s-icon" name="icon" defaultValue="GraduationCap" placeholder="GraduationCap" />
      </div>
      <div className="w-28 space-y-1.5">
        <label className="text-sm font-medium" htmlFor="s-color">Colour</label>
        <Input id="s-color" name="color" defaultValue="#4f46e5" placeholder="#4f46e5" />
      </div>
      <div className="min-w-44 flex-1 space-y-1.5">
        <label className="text-sm font-medium" htmlFor="s-desc">Description</label>
        <Input id="s-desc" name="description" placeholder="Optional" />
      </div>
      <Button type="submit" loading={pending}>
        <Plus className="h-4 w-4" /> Add subject
      </Button>
    </form>
  );
}

export function DeleteSubjectButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function remove() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("subjectId", id);
      const result = await deleteSubjectAction(fd);
      if (result.ok) {
        toast.success(`${name} removed`);
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't remove.");
      }
    });
  }
  return (
    <Button variant="ghost" size="icon-sm" onClick={remove} loading={pending} aria-label={`Delete ${name}`}>
      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
    </Button>
  );
}

export function AddLevelForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function submit(fd: FormData) {
    startTransition(async () => {
      const result = await addLevelAction(fd);
      if (result.ok) {
        toast.success("Level added");
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't add.");
      }
    });
  }
  return (
    <form action={submit} className="flex items-end gap-3">
      <div className="min-w-44 space-y-1.5">
        <label className="text-sm font-medium" htmlFor="l-name">Name</label>
        <Input id="l-name" name="name" placeholder="e.g. IB" required />
      </div>
      <Button type="submit" loading={pending}>
        <Plus className="h-4 w-4" /> Add level
      </Button>
    </form>
  );
}

export function DeleteLevelButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function remove() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("levelId", id);
      const result = await deleteLevelAction(fd);
      if (result.ok) {
        toast.success(`${name} removed`);
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't remove.");
      }
    });
  }
  return (
    <Button variant="ghost" size="icon-sm" onClick={remove} loading={pending} aria-label={`Delete ${name}`}>
      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
    </Button>
  );
}
