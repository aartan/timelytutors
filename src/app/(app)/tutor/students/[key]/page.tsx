import { notFound } from "next/navigation";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BookingsList, bookingRowData } from "@/components/shared/booking-row";
import { AddProgressDialog } from "@/components/booking/booking-actions";
import { StarRating } from "@/components/shared/star-rating";
import { formatDate, initials } from "@/lib/format";

export const dynamic = "force-dynamic";

const INCLUDE = {
  subject: { select: { name: true } },
  tutor: { select: { id: true, user: { select: { name: true, image: true } } } },
  student: { select: { id: true, name: true, image: true } },
  child: { select: { firstName: true, lastName: true } },
  review: { select: { id: true } },
  lessonNote: { select: { body: true } },
} as const;

export default async function TutorStudentDetailPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const user = await requireRole("TUTOR");
  const { key } = await params;
  const profile = await db.tutorProfile.findUnique({ where: { userId: user.id } });

  const isChild = key.startsWith("child:");
  const learnerId = key.slice(key.indexOf(":") + 1);

  const bookings = await db.booking.findMany({
    where: {
      tutorId: profile?.id,
      ...(isChild ? { childId: learnerId } : { studentId: learnerId }),
    },
    include: INCLUDE,
    orderBy: { startAt: "desc" },
    take: 100,
  });

  if (bookings.length === 0) notFound();

  const learner = isChild
    ? bookings[0].child
    : bookings[0].student;
  const learnerName = isChild
    ? `${bookings[0].child?.firstName} ${bookings[0].child?.lastName}`
    : bookings[0].student.name;

  const subjects = [
    ...new Map(
      bookings.map((b) => [b.subject.name, { id: (b as unknown as { subjectId: string }).subjectId, name: b.subject.name }])
    ).values(),
  ];

  const progress = await db.progressRecord.findMany({
    where: {
      tutorId: profile?.id,
      ...(isChild ? { childId: learnerId } : { studentId: learnerId }),
    },
    include: { subject: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const parentName = isChild
    ? await db.childProfile
        .findUnique({ where: { id: learnerId }, include: { parent: { include: { user: true } } } })
        .then((c) => c?.parent.user.name)
    : null;

  const conversation = bookings[0]
    ? await db.conversation.findFirst({
        where: { bookingId: bookings[0].id },
      })
    : null;

  return (
    <div>
      <PageHeader
        title={learnerName ?? "Student"}
        description={
          isChild
            ? `Parent/guardian account: ${parentName ?? "—"}`
            : "Account-holder student"
        }
        actions={
          <>
            {conversation && (
              <Button asChild variant="outline">
                <Link href={`/messages?c=${conversation.id}`}>
                  <MessageSquare className="h-4 w-4" /> Message
                </Link>
              </Button>
            )}
            <AddProgressDialog
              studentId={isChild ? undefined : learnerId}
              childId={isChild ? learnerId : undefined}
              subjects={subjects}
            />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <h2 className="mb-3 text-sm font-semibold">Lesson history</h2>
          <BookingsList
            viewer="tutor"
            bookings={bookings.map(bookingRowData)}
            emptyTitle="No lessons yet"
            emptyDescription="Lessons will appear here."
          />
        </section>

        <aside className="space-y-6">
          <section className="rounded-xl border bg-card p-5 shadow-soft">
            <h2 className="mb-4 text-sm font-semibold">Progress timeline</h2>
            {progress.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No progress updates yet — add one after your next lesson.
              </p>
            ) : (
              <ul className="space-y-4">
                {progress.map((p) => (
                  <li key={p.id}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{p.title}</p>
                      {p.rating != null && (
                        <StarRating value={p.rating} size="sm" showValue={false} />
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {p.subject.name} · {formatDate(p.createdAt)}
                    </p>
                    {p.notes && (
                      <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                        {p.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
