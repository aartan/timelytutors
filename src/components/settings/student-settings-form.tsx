"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";
import { initials } from "@/lib/format";
import { uploadErrorMessage } from "@/lib/utils";
import {
  updateAvatarAction,
  updateNotificationPrefsAction,
  updateStudentProfileAction,
} from "@/lib/actions/profile-actions";

export function StudentSettingsForm({
  user,
  profile,
}: {
  user: { name: string; email: string; image: string | null };
  profile: {
    headline: string | null;
    bio: string | null;
    learningGoals: string | null;
    city: string | null;
    emailUpdates: boolean;
  };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    startTransition(async () => {
      const result = await updateStudentProfileAction(formData);
      if (result.ok) {
        toast.success("Profile saved");
        router.refresh();
      } else {
        toast.error(result.error ?? "Couldn't save");
      }
    });
  }

  return (
    <div>
      <PageHeader title="Settings" description="Manage your account and preferences." />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <form action={submit} className="space-y-6">
          <section className="rounded-xl border bg-card p-6 shadow-soft">
            <h2 className="mb-4 text-sm font-semibold">Personal information</h2>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" name="name" defaultValue={user.name} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email (login)</Label>
                <Input id="email" value={user.email} disabled />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="headline">Headline</Label>
                <Input
                  id="headline"
                  name="headline"
                  defaultValue={profile.headline ?? ""}
                  placeholder="e.g. A-Level student aiming for A* in Maths"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="city">City (for in-person lessons)</Label>
                <Input id="city" name="city" defaultValue={profile.city ?? ""} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goals">Learning goals</Label>
                <Textarea
                  id="goals"
                  name="learningGoals"
                  defaultValue={profile.learningGoals ?? ""}
                  rows={3}
                  placeholder="What are you working towards?"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bio">About you</Label>
                <Textarea
                  id="bio"
                  name="bio"
                  defaultValue={profile.bio ?? ""}
                  rows={3}
                  placeholder="Tutors see this when you book."
                />
              </div>
            </div>
            <Button type="submit" className="mt-5" loading={pending}>
              Save changes
            </Button>
          </section>
        </form>

        <div className="space-y-6">
          <section className="rounded-xl border bg-card p-6 shadow-soft">
            <h2 className="mb-4 text-sm font-semibold">Profile photo</h2>
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarImage src={user.image ?? undefined} />
                <AvatarFallback className="text-xl">{initials(user.name)}</AvatarFallback>
              </Avatar>
              <form
                action={async (fd) => {
                  try {
                    const result = await updateAvatarAction(fd);
                    if (result.ok) {
                      toast.success("Photo updated");
                      router.refresh();
                    } else {
                      toast.error(result.error ?? "Upload failed");
                    }
                  } catch (err) {
                    toast.error(uploadErrorMessage(err));
                  }
                }}
              >
                <label className="cursor-pointer">
                  <span className="inline-flex h-9 items-center rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-soft transition-colors hover:bg-secondary">
                    Upload photo
                  </span>
                  <input
                    type="file"
                    name="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f && f.size > 5 * 1024 * 1024) {
                        toast.error("Image must be under 5MB");
                        e.target.value = "";
                        return;
                      }
                      if (f) e.currentTarget.form?.requestSubmit();
                    }}
                  />
                </label>
              </form>
            </div>
          </section>

          <section className="rounded-xl border bg-card p-6 shadow-soft">
            <h2 className="mb-1 text-sm font-semibold">Notifications</h2>
            <p className="mb-4 text-xs text-muted-foreground">
              In-app notifications always arrive. Choose what also lands in your inbox.
            </p>
            <form
              action={async (fd) => {
                const result = await updateNotificationPrefsAction(fd);
                toast.success(result.ok ? "Preferences saved" : "Couldn't save");
                router.refresh();
              }}
              className="space-y-4"
            >
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm">
                  Email me booking confirmations, reminders and messages
                </span>
                <Switch
                  name="emailUpdates"
                  defaultChecked={profile.emailUpdates}
                />
              </label>
              <Button type="submit" variant="outline" size="sm">
                Save preferences
              </Button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
