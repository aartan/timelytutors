import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { StudentSettingsForm } from "@/components/settings/student-settings-form";

export const dynamic = "force-dynamic";

export default async function StudentSettingsPage() {
  const user = await requireRole("STUDENT");
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id } });

  return (
    <StudentSettingsForm
      user={{ name: user.name ?? "", email: user.email, image: user.image }}
      profile={{
        headline: profile?.headline ?? null,
        bio: profile?.bio ?? null,
        learningGoals: profile?.learningGoals ?? null,
        city: profile?.city ?? null,
        emailUpdates: profile?.emailUpdates ?? true,
      }}
    />
  );
}
