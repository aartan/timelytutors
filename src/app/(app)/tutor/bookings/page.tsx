import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { BookingsList, bookingRowData } from "@/components/shared/booking-row";
import { BookingTabs } from "@/components/booking/booking-tabs";

export const dynamic = "force-dynamic";

const INCLUDE = {
  subject: { select: { name: true } },
  tutor: { select: { id: true, user: { select: { name: true, image: true } } } },
  student: { select: { id: true, name: true, image: true } },
  child: { select: { firstName: true, lastName: true } },
  review: { select: { id: true } },
  lessonNote: { select: { body: true } },
} as const;

export default async function TutorBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole("TUTOR");
  const profile = await db.tutorProfile.findUnique({ where: { userId: user.id } });
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" ? sp.tab : "requests";

  const now = new Date();
  const where =
    tab === "requests"
      ? { tutorId: profile?.id, status: { in: ["PENDING"] as never }, startAt: { gte: now } }
      : tab === "upcoming"
        ? { tutorId: profile?.id, status: { in: ["CONFIRMED"] as never }, startAt: { gte: now } }
        : tab === "past"
          ? { tutorId: profile?.id, status: { in: ["COMPLETED"] as never } }
          : { tutorId: profile?.id, status: { in: ["CANCELLED", "DECLINED"] as never } };

  const [bookings, pendingCount] = await Promise.all([
    db.booking.findMany({
      where,
      include: INCLUDE,
      orderBy: tab === "past" ? { startAt: "desc" } : { startAt: "asc" },
      take: 100,
    }),
    db.booking.count({
      where: { tutorId: profile?.id, status: "PENDING", startAt: { gte: now } },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Bookings"
        description="Manage requests, upcoming lessons and history."
      />
      <BookingTabs
        base="/tutor/bookings"
        current={tab}
        tabs={[
          { value: "requests", label: `Requests${pendingCount > 0 ? ` (${pendingCount})` : ""}` },
          { value: "upcoming", label: "Upcoming" },
          { value: "past", label: "Past" },
          { value: "cancelled", label: "Cancelled" },
        ]}
      />
      <div className="mt-6">
        <BookingsList
          viewer="tutor"
          bookings={bookings.map(bookingRowData)}
          emptyTitle={
            tab === "requests"
              ? "No pending requests"
              : tab === "upcoming"
                ? "No upcoming lessons"
                : "Nothing here"
          }
          emptyDescription={
            tab === "requests"
              ? "New booking requests appear here for you to approve."
              : tab === "upcoming"
                ? "Confirmed lessons appear here."
                : "This list is empty."
          }
        />
      </div>
    </div>
  );
}
