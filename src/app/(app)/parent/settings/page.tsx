import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { ParentSettingsForm } from "@/components/settings/parent-settings-form";

export const dynamic = "force-dynamic";

export default async function ParentSettingsPage() {
  const user = await requireRole("PARENT");
  const profile = await db.parentProfile.findUnique({ where: { userId: user.id } });
  return (
    <ParentSettingsForm
      user={{ name: user.name ?? "", email: user.email }}
      emailUpdates={profile?.emailUpdates ?? true}
    />
  );
}
