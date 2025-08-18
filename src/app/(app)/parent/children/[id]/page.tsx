import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChildForm, DeleteChildButton } from "@/components/parent/child-form";
import { BookingsList, bookingRowData } from "@/components/shared/booking-row";
import { StarRating } from "@/components/shared/star-rating";
import { formatDate, initials } from "@/lib/format";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const dynamic = "force-dynamic";

const INCLUDE = {
  subject: { select: { name: true } },
  tutor: { select: { id: true, user: { select: { name: true, image: true } } } },
  student: { select: { id: true, name: true, image: true } },
  child: { select: { firstName: true, lastName: true } },
  review: { select: { id: true } },
  lessonNote: { select: { body: true } },
} as const;

export default async function ChildDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("PARENT");
  const { id } = await params;

  const parent = await db.parentProfile.findUnique({ where: { userId: user.id } });
  const child = await db.childProfile.findFirst({
    where: { id, parentId: parent?.id },
    include: {
      educationLevel: true,
      subjects: { include: { subject: true } },
    },
  });
  if (!child) notFound();

  const [bookings, progress, subjects, levels] = await Promise.all([
    db.booking.findMany({
      where: { childId: child.id },
      include: INCLUDE,
      orderBy: { startAt: "desc" },
      take: 100,
    }),
    db.progressRecord.findMany({
      where: { childId: child.id },
      include: {
        subject: true,
        tutor: { include: { user: { select: { name: true, image: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.subject.findMany({ orderBy: { displayOrder: "asc" } }),
    db.educationLevel.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <div>
      <PageHeader
        title={`${child.firstName} ${child.lastName}`}
        description={
          child.educationLevel
            ? `${child.educationLevel.name} · profile managed by you`
            : "Profile managed by you"
        }
        actions={
          <>
            <DeleteChildButton childId={child.id} name={child.firstName} />
            <Button asChild>
              <Link href={`/tutors`}>Book a lesson</Link>
            </Button>
          </>
        }
      />

      <Tabs defaultValue="lessons">
        <TabsList>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="progress">Progress</TabsTrigger>
          <TabsTrigger value="profile">Profile & consent</TabsTrigger>
        </TabsList>

        <TabsContent value="lessons">
          <BookingsList
            viewer="parent"
            bookings={bookings.map(bookingRowData)}
            emptyTitle={`No lessons for ${child.firstName} yet`}
            emptyDescription="Book a lesson and it'll show up here."
            emptyHref="/tutors"
            emptyLabel="Find a tutor"
          />
        </TabsContent>

        <TabsContent value="progress">
          {progress.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Tutors share progress updates here after lessons.
            </p>
          ) : (
            <ol className="relative max-w-3xl space-y-6 border-l pl-6">
              {progress.map((r) => (
                <li key={r.id} className="relative">
                  <span className="absolute -left-[31px] top-5 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
                  <div className="rounded-xl border bg-card p-5 shadow-soft">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={r.tutor.user.image ?? undefined} />
                          <AvatarFallback>{initials(r.tutor.user.name)}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-semibold">{r.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {r.tutor.user.name} · {r.subject.name} · {formatDate(r.createdAt)}
                          </p>
                        </div>
                      </div>
                      {r.rating != null && (
                        <StarRating value={r.rating} size="sm" showValue={false} />
                      )}
                    </div>
                    {r.notes && (
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                        {r.notes}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </TabsContent>

        <TabsContent value="profile">
          <div className="max-w-xl">
            <ChildForm
              child={{
                id: child.id,
                firstName: child.firstName,
                lastName: child.lastName,
                dateOfBirth: child.dateOfBirth ? child.dateOfBirth.toISOString() : null,
                educationLevelId: child.educationLevelId,
                notes: child.notes,
                photoConsent: child.photoConsent,
                messagingEnabled: child.messagingEnabled,
                subjectIds: child.subjects.map((s) => s.subjectId),
              }}
              subjects={subjects.map((s) => ({ id: s.id, name: s.name }))}
              levels={levels.map((l) => ({ id: l.id, name: l.name }))}
            />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
