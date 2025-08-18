import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Plus,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { BookingStatus } from "@/components/shared/booking-status";
import { StarRating } from "@/components/shared/star-rating";
import { formatDateTime, initials, money } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ParentDashboard() {
  const user = await requireRole("PARENT");
  const now = new Date();

  const parent = await db.parentProfile.findUnique({
    where: { userId: user.id },
    include: {
      children: {
        include: {
          educationLevel: true,
          subjects: { include: { subject: true } },
        },
        orderBy: { firstName: "asc" },
      },
    },
  });

  const children = parent?.children ?? [];
  const childIds = children.map((c) => c.id);

  const [upcoming, progress, totals] = await Promise.all([
    db.booking.findMany({
      where: {
        childId: { in: childIds },
        status: { in: ["PENDING", "CONFIRMED"] },
        startAt: { gte: now },
      },
      include: {
        tutor: { include: { user: { select: { name: true, image: true } } } },
        subject: true,
        child: { select: { firstName: true } },
      },
      orderBy: { startAt: "asc" },
      take: 5,
    }),
    db.progressRecord.findMany({
      where: { childId: { in: childIds } },
      include: {
        subject: true,
        child: { select: { firstName: true } },
        tutor: { include: { user: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    db.booking.groupBy({
      by: ["status"],
      where: { childId: { in: childIds } },
      _count: { id: true },
    }),
  ]);

  const completedCount =
    totals.find((t) => t.status === "COMPLETED")?._count.id ?? 0;
  const upcomingCount =
    totals.filter((t) => ["PENDING", "CONFIRMED"].includes(t.status)).reduce(
      (s, t) => s + t._count.id,
      0
    );

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Family dashboard`}
        description={`Welcome back, ${(user.name ?? "").split(" ")[0]}. Here's how your children's learning is going.`}
        actions={
          <Button asChild>
            <Link href="/tutors">
              Book a lesson <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      {children.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Add your first child"
          description="Create a child profile to book lessons and track progress on their behalf."
          action={
            <Button asChild>
              <Link href="/parent/children">
                <Plus className="h-4 w-4" /> Add child
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Children" value={children.length} icon={Users} />
            <StatCard label="Upcoming lessons" value={upcomingCount} icon={CalendarDays} />
            <StatCard label="Lessons completed" value={completedCount} icon={ShieldCheck} />
          </div>

          {/* Child cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {children.map((c) => (
              <Link
                key={c.id}
                href={`/parent/children/${c.id}`}
                className="group rounded-xl border bg-card p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-card"
              >
                <div className="flex items-center gap-3.5">
                  <Avatar className="h-12 w-12">
                    <AvatarFallback className="bg-primary-soft text-base text-primary-soft-foreground">
                      {initials(`${c.firstName} ${c.lastName}`)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold group-hover:text-primary">
                      {c.firstName} {c.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.educationLevel?.name ?? "Level not set"}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </div>
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {c.subjects.slice(0, 3).map((s) => (
                    <Badge key={s.subjectId} variant="secondary">
                      {s.subject.name}
                    </Badge>
                  ))}
                  {c.subjects.length > 3 && (
                    <Badge variant="muted">+{c.subjects.length - 3}</Badge>
                  )}
                </div>
                <p className="mt-3 text-[11px] text-muted-foreground">
                  {c.messagingEnabled
                    ? "Messaging enabled with tutors"
                    : "Messaging restricted"}
                  {" · "}
                  {c.photoConsent ? "Name visible to tutors" : "Name kept private"}
                </p>
              </Link>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">Upcoming lessons</CardTitle>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/parent/bookings">View all</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {upcoming.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No lessons booked yet.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {upcoming.map((b) => (
                      <li key={b.id} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={b.tutor.user.image ?? undefined} />
                          <AvatarFallback>{initials(b.tutor.user.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">
                            {b.subject.name} with {b.tutor.user.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            for {b.child?.firstName ?? "your child"} · {formatDateTime(b.startAt)}
                          </p>
                        </div>
                        <BookingStatus status={b.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Latest progress</CardTitle>
              </CardHeader>
              <CardContent>
                {progress.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    Progress updates appear after lessons.
                  </p>
                ) : (
                  <ul className="space-y-4">
                    {progress.map((p) => (
                      <li key={p.id}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium">
                            {p.title} <span className="text-muted-foreground">· {p.child?.firstName ?? "child"}</span>
                          </p>
                          {p.rating != null && (
                            <StarRating value={p.rating} size="sm" showValue={false} />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {p.subject.name} with {p.tutor.user.name}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
