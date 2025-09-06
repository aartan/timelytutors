import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { TutorSettingsForm } from "@/components/settings/tutor-settings-form";

export const dynamic = "force-dynamic";

export default async function TutorSettingsPage() {
  const user = await requireRole("TUTOR");
  const profile = await db.tutorProfile.findUnique({ where: { userId: user.id } });
  return (
    <TutorSettingsForm
      user={{ name: user.name ?? "", email: user.email }}
      emailUpdates={profile?.emailUpdates ?? true}
    />
  );
}
