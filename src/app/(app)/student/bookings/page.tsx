import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { BookingsList, bookingRowData } from "@/components/shared/booking-row";
import { BookingTabs } from "@/components/booking/booking-tabs";
import { FormAlert } from "@/components/shared/form";
import { CheckCircle2 } from "lucide-react";

export const dynamic = "force-dynamic";

const INCLUDE = {
  subject: { select: { name: true } },
  tutor: { select: { id: true, user: { select: { name: true, image: true } } } },
  student: { select: { id: true, name: true, image: true } },
  child: { select: { firstName: true, lastName: true } },
  review: { select: { id: true } },
  lessonNote: { select: { body: true } },
} as const;

export default async function StudentBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole("STUDENT");
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" ? sp.tab : "upcoming";
  const paid = sp.paid === "1";

  const now = new Date();
  const statuses =
    tab === "past"
      ? ["COMPLETED"]
      : tab === "cancelled"
        ? ["CANCELLED", "DECLINED"]
        : ["PENDING", "CONFIRMED"];

  const bookings = await db.booking.findMany({
    where: { studentId: user.id, status: { in: statuses as never } },
    include: INCLUDE,
    orderBy: tab === "past" ? { startAt: "desc" } : { startAt: "asc" },
    take: 100,
  });

  return (
    <div>
      <PageHeader
        title="My lessons"
        description="Upcoming, past and cancelled bookings."
      />

      {paid && (
        <FormAlert variant="success" className="mb-5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Payment received! Your booking is confirmed (or awaiting tutor
            approval).
          </span>
        </FormAlert>
      )}

      <BookingTabs base="/student/bookings" current={tab} />

      <div className="mt-6">
        {tab === "upcoming" && (
          <BookingsList
            viewer="student"
            bookings={bookings.map(bookingRowData)}
            emptyTitle="No lessons here yet"
            emptyDescription="When you book a lesson it'll appear here — find a tutor to get started."
            emptyHref="/tutors"
            emptyLabel="Find a tutor"
          />
        )}
        {tab === "past" && (
          <BookingsList
            viewer="student"
            bookings={bookings.map(bookingRowData)}
            emptyTitle="No past lessons"
            emptyDescription="Completed lessons appear here, ready for your review."
          />
        )}
        {tab === "cancelled" && (
          <BookingsList
            viewer="student"
            bookings={bookings.map(bookingRowData)}
            emptyTitle="No cancelled lessons"
            emptyDescription="Cancelled or declined bookings show up here."
          />
        )}
      </div>
    </div>
  );
}
