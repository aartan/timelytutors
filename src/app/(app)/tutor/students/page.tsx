import Link from "next/link";
import { Users } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TutorStudentsPage() {
  const user = await requireRole("TUTOR");
  const profile = await db.tutorProfile.findUnique({ where: { userId: user.id } });

  const bookings = await db.booking.findMany({
    where: { tutorId: profile?.id },
    include: {
      student: { select: { id: true, name: true, image: true } },
      child: { select: { id: true, firstName: true, lastName: true } },
      subject: { select: { name: true } },
    },
    orderBy: { startAt: "desc" },
  });

  // Group by learner: child if present, else the student account.
  const learners = new Map<
    string,
    {
      key: string;
      name: string;
      avatar: string | null;
      isChild: boolean;
      lessons: number;
      lastLesson: Date;
      subjects: Set<string>;
      statuses: Set<string>;
    }
  >();

  for (const b of bookings) {
    const isChild = Boolean(b.child);
    const key = isChild ? `child-${b.child!.id}` : `user-${b.student.id}`;
    const name = isChild
      ? `${b.child!.firstName} ${b.child!.lastName}`
      : (b.student.name ?? "Student");
    const entry = learners.get(key) ?? {
      key,
      name,
      avatar: isChild ? null : b.student.image,
      isChild,
      lessons: 0,
      lastLesson: b.startAt,
      subjects: new Set<string>(),
      statuses: new Set<string>(),
    };
    entry.lessons += 1;
    entry.subjects.add(b.subject.name);
    entry.statuses.add(b.status);
    if (b.startAt > entry.lastLesson) entry.lastLesson = b.startAt;
    learners.set(key, entry);
  }

  const rows = [...learners.values()].sort(
    (a, b) => b.lastLesson.getTime() - a.lastLesson.getTime()
  );

  return (
    <div>
      <PageHeader
        title="Students"
        description={`${rows.length} learner${rows.length === 1 ? "" : "s"} you've taught or will teach.`}
      />
      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students yet"
          description="Once bookings start, your students appear here."
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((s) => (
            <li key={s.key}>
              <Link
                href={`/tutor/students/${encodeURIComponent(s.key)}`}
                className="group flex h-full flex-col rounded-xl border bg-card p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-card"
              >
                <div className="flex items-center gap-3.5">
                  <Avatar className="h-11 w-11">
                    <AvatarImage src={s.avatar ?? undefined} />
                    <AvatarFallback className="bg-primary-soft text-primary-soft-foreground">
                      {initials(s.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold group-hover:text-primary">
                      {s.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.lessons} lesson{s.lessons === 1 ? "" : "s"}
                      {s.statuses.has("CONFIRMED") && " · active"}
                    </p>
                  </div>
                </div>
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {[...s.subjects].slice(0, 3).map((sub) => (
                    <Badge key={sub} variant="secondary">
                      {sub}
                    </Badge>
                  ))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
