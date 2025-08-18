"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shared/page-header";
import { updateNameAction, updateNotificationPrefsAction } from "@/lib/actions/profile-actions";

export function ParentSettingsForm({
  user,
  emailUpdates,
}: {
  user: { name: string; email: string };
  emailUpdates: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    startTransition(async () => {
      const result = await updateNameAction(formData);
      if (result.ok) {
        toast.success("Saved");
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't save");
      }
    });
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="Settings" description="Account details and notifications." />
      <div className="space-y-6">
        <form action={submit} className="space-y-4 rounded-xl border bg-card p-6 shadow-soft">
          <h2 className="text-sm font-semibold">Personal information</h2>
          <div className="space-y-1.5">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" name="name" defaultValue={user.name} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email (login)</Label>
            <Input id="email" value={user.email} disabled />
          </div>
          <Button type="submit" loading={pending}>
            Save changes
          </Button>
        </form>

        <form
          action={async (fd) => {
            await updateNotificationPrefsAction(fd);
            toast.success("Preferences saved");
            router.refresh();
          }}
          className="space-y-4 rounded-xl border bg-card p-6 shadow-soft"
        >
          <h2 className="text-sm font-semibold">Notifications</h2>
          <label className="flex items-center justify-between gap-3">
            <span className="text-sm">
              Email me booking confirmations, reminders and messages
            </span>
            <Switch name="emailUpdates" defaultChecked={emailUpdates} />
          </label>
          <Button type="submit" variant="outline" size="sm">
            Save preferences
          </Button>
        </form>
      </div>
    </div>
  );
}
