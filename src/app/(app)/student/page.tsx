import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Heart,
  MessageSquare,
  Search,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { BookingStatus } from "@/components/shared/booking-status";
import { StarRating } from "@/components/shared/star-rating";
import { formatDateTime, formatTime, initials, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function StudentDashboard() {
  const user = await requireRole("STUDENT");

  const now = new Date();
  const [
    upcoming,
    completedCount,
    favouritesCount,
    conversations,
    recentNotifications,
    recommended,
    progress,
    subjects,
  ] = await Promise.all([
    db.booking.findMany({
      where: { studentId: user.id, status: "CONFIRMED", startAt: { gte: now } },
      include: {
        tutor: { include: { user: { select: { name: true, image: true } } } },
        subject: true,
      },
      orderBy: { startAt: "asc" },
      take: 4,
    }),
    db.booking.count({ where: { studentId: user.id, status: "COMPLETED" } }),
    db.favourite.count({ where: { userId: user.id } }),
    db.conversation.findMany({
      where: { participants: { some: { userId: user.id } } },
      include: {
        participants: { where: { userId: user.id }, select: { readAt: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { senderId: true, createdAt: true },
        },
      },
    }),
    db.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    db.tutorProfile.findMany({
      where: {
        verificationStatus: "VERIFIED",
        bookings: { none: { studentId: user.id } },
        reviews: { some: {} },
      },
      include: {
        user: { select: { name: true, image: true } },
        subjects: { include: { subject: true } },
        reviews: { select: { rating: true } },
      },
      orderBy: { verifiedAt: "desc" },
      take: 3,
    }),
    db.progressRecord.findMany({
      where: { studentId: user.id },
      include: { subject: true, tutor: { include: { user: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    db.subject.findMany({
      orderBy: { displayOrder: "asc" },
      take: 8,
    }),
  ]);

  const firstName = (user.name ?? "there").split(" ")[0];
  const unreadMessages = conversations.filter((c) => {
    const last = c.messages[0];
    if (!last || last.senderId === user.id) return false;
    const readAt = c.participants[0]?.readAt;
    return !readAt || readAt < last.createdAt;
  }).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome back, ${firstName} 👋`}
        description="Here's what's coming up in your learning."
        actions={
          <Button asChild>
            <Link href="/tutors">
              <Search className="h-4 w-4" /> Find a tutor
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Upcoming lessons"
          value={upcoming.length}
          icon={CalendarDays}
          hint="In the next few weeks"
        />
        <StatCard
          label="Lessons completed"
          value={completedCount}
          icon={CheckCircle2}
        />
        <StatCard
          label="Saved tutors"
          value={favouritesCount}
          icon={Heart}
        />
        <StatCard
          label="Unread messages"
          value={unreadMessages}
          icon={MessageSquare}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        {/* Upcoming lessons */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Upcoming lessons</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/student/bookings">
                View all <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No upcoming lessons"
                description="Book your first lesson and it'll show up here."
                action={
                  <Button asChild size="sm">
                    <Link href="/tutors">Browse tutors</Link>
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y">
                {upcoming.map((b) => (
                  <li key={b.id} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={b.tutor.user.image ?? undefined} />
                      <AvatarFallback>{initials(b.tutor.user.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/student/bookings/${b.id}`}
                        className="font-medium hover:text-primary"
                      >
                        {b.subject.name} with {b.tutor.user.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(b.startAt)} · {formatTime(b.endAt)} end
                      </p>
                    </div>
                    <BookingStatus status={b.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Right rail */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quick book</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {subjects.map((s) => (
                  <Link key={s.id} href={`/tutors?subject=${s.slug}`}>
                    <Badge variant="secondary" className="hover:bg-secondary/60">
                      {s.name}
                    </Badge>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>

          {progress.length > 0 && (
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">Latest progress</CardTitle>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/student/progress">All</Link>
                </Button>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {progress.map((p) => (
                    <li key={p.id}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">{p.title}</p>
                        {p.rating != null && <StarRating value={p.rating} size="sm" showValue={false} />}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {p.notes} · {p.subject.name} · {p.tutor.user.name}
                      </p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {recentNotifications.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent activity</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {recentNotifications.map((n) => (
                    <li key={n.id}>
                      <p className="text-sm font-medium leading-snug">{n.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{timeAgo(n.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Recommended */}
      {recommended.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Recommended for you</h2>
              <p className="text-sm text-muted-foreground">
                Highly-rated tutors you haven&apos;t booked with yet.
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/tutors">See more <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {recommended.map((t) => {
              const rating = t.reviews.length
                ? Math.round((t.reviews.reduce((s, r) => s + r.rating, 0) / t.reviews.length) * 10) / 10
                : 0;
              return (
                <Link
                  key={t.id}
                  href={`/tutors/${t.slug}`}
                  className="group rounded-xl border bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-card"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-11 w-11">
                      <AvatarImage src={t.user.image ?? undefined} />
                      <AvatarFallback>{initials(t.user.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-semibold group-hover:text-primary">
                        {t.user.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {t.subjects.map((s) => s.subject.name).join(" · ")}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <StarRating value={rating} size="sm" />
                    <span className="text-xs text-muted-foreground">
                      <BookOpen className="mr-1 inline h-3 w-3" />
                      £{Number(t.hourlyRate).toFixed(0)}/hr
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
