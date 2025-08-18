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

export default async function ParentBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole("PARENT");
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" ? sp.tab : "upcoming";

  const parent = await db.parentProfile.findUnique({
    where: { userId: user.id },
    include: { children: { select: { id: true } } },
  });
  const childIds = parent?.children.map((c) => c.id) ?? [];

  const statuses =
    tab === "past"
      ? ["COMPLETED"]
      : tab === "cancelled"
        ? ["CANCELLED", "DECLINED"]
        : ["PENDING", "CONFIRMED"];

  const bookings = await db.booking.findMany({
    where: { childId: { in: childIds }, status: { in: statuses as never } },
    include: INCLUDE,
    orderBy: tab === "past" ? { startAt: "desc" } : { startAt: "asc" },
    take: 100,
  });

  return (
    <div>
      <PageHeader
        title="Bookings"
        description="All lessons booked for your children."
      />
      <BookingTabs base="/parent/bookings" current={tab} />
      <div className="mt-6">
        <BookingsList
          viewer="parent"
          bookings={bookings.map(bookingRowData)}
          emptyTitle="No bookings here"
          emptyDescription="Book a lesson for one of your children to get started."
          emptyHref="/tutors"
          emptyLabel="Find a tutor"
        />
      </div>
    </div>
  );
}
