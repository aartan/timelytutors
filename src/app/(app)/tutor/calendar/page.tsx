import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { TutorCalendar } from "@/components/tutor/tutor-calendar";
import { getAvailabilitySummary } from "@/lib/services/availability";
import { addDays, startOfDay } from "date-fns";
import { Settings2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function TutorCalendarPage() {
  const user = await requireRole("TUTOR");
  const profile = await db.tutorProfile.findUnique({ where: { userId: user.id } });

  const [rules, overrides] = await Promise.all([
    db.tutorAvailability.findMany({
      where: { tutorId: profile?.id },
      orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
    }),
    db.tutorAvailabilityOverride.findMany({
      where: { tutorId: profile?.id, date: { gte: startOfDay(new Date()) } },
      orderBy: { date: "asc" },
      take: 30,
    }),
  ]);

  const availabilityByDay = profile
    ? await getAvailabilitySummary(
        profile.id,
        startOfDay(new Date()),
        addDays(new Date(), 14)
      )
    : {};

  return (
    <div>
      <PageHeader
        title="Calendar"
        description="Manage your weekly availability, buffer times and blocked days."
        actions={
          <Button asChild variant="outline">
            <Link href="/tutor/profile?tab=settings">
              <Settings2 className="h-4 w-4" /> Booking settings
            </Link>
          </Button>
        }
      />
      <TutorCalendar
        rules={rules.map((r) => ({
          dayOfWeek: r.dayOfWeek,
          startMinute: r.startMinute,
          endMinute: r.endMinute,
        }))}
        overrides={overrides.map((o) => ({
          id: o.id,
          date: o.date.toISOString().slice(0, 10),
          type: o.type,
          note: o.note,
          startMinute: o.startMinute,
          endMinute: o.endMinute,
        }))}
        availabilityByDay={availabilityByDay}
      />
    </div>
  );
}
