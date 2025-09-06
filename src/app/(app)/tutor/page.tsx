import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock4,
  Star,
  Users,
  Wallet,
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
import { formatDateTime, formatTime, initials, money } from "@/lib/format";
import { earningsBalance } from "@/lib/services/payouts";

export const dynamic = "force-dynamic";

export default async function TutorDashboard() {
  const user = await requireRole("TUTOR");
  const profile = await db.tutorProfile.findUnique({ where: { userId: user.id } });

  if (!profile) {
    return (
      <div>
        <PageHeader title="Set up your tutor profile" />
        <EmptyState
          icon={BookOpen}
          title="Complete your profile to start teaching"
          description="Add your details, subjects and availability — then submit for verification."
          action={
            <Button asChild>
              <Link href="/tutor/profile">Start setup</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const now = new Date();
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(now);
  dayEnd.setHours(23, 59, 59, 999);

  const [todaysLessons, pendingRequests, upcoming, studentCount, completedCount, balance, reviews, ratingAgg] =
    await Promise.all([
      db.booking.findMany({
        where: { tutorId: profile.id, status: "CONFIRMED", startAt: { gte: dayStart, lte: dayEnd } },
        include: {
          student: { select: { name: true, image: true } },
          subject: true,
        },
        orderBy: { startAt: "asc" },
      }),
      db.booking.count({
        where: { tutorId: profile.id, status: "PENDING", startAt: { gte: now } },
      }),
      db.booking.findMany({
        where: { tutorId: profile.id, status: "CONFIRMED", startAt: { gte: now } },
        include: {
          student: { select: { name: true, image: true } },
          child: { select: { firstName: true } },
          subject: true,
        },
        orderBy: { startAt: "asc" },
        take: 5,
      }),
      db.booking.groupBy({
        by: ["studentId", "childId"],
        where: { tutorId: profile.id },
      }).then((groups) => groups.length),
      db.booking.count({ where: { tutorId: profile.id, status: "COMPLETED" } }),
      earningsBalance(profile.id),
      db.review.findMany({
        where: { tutorId: profile.id },
        include: { author: { select: { name: true, image: true } } },
        orderBy: { createdAt: "desc" },
        take: 3,
      }),
      db.review.aggregate({
        where: { tutorId: profile.id },
        _avg: { rating: true },
        _count: { id: true },
      }),
    ]);

  const rating = ratingAgg._avg.rating
    ? Math.round(ratingAgg._avg.rating * 10) / 10
    : 0;

  const verification =
    profile.verificationStatus === "PENDING"
      ? "Your profile is under review — you can keep editing."
      : profile.verificationStatus === "REJECTED"
        ? "Your application wasn't approved. Update your profile and resubmit."
        : profile.verificationStatus === "UNVERIFIED"
          ? "Submit your profile for verification to start accepting bookings."
          : null;

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Good ${now.getHours() < 12 ? "morning" : now.getHours() < 18 ? "afternoon" : "evening"}, ${(user.name ?? "").split(" ")[0]} 👋`}
        description={verification ?? "Here's your teaching day at a glance."}
        actions={
          <Button asChild variant="outline">
            <Link href={`/tutors/${profile.slug}`}>
              View public profile <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Today's lessons" value={todaysLessons.length} icon={Clock4} />
        <StatCard
          label="Booking requests"
          value={pendingRequests}
          icon={CalendarDays}
          hint={pendingRequests > 0 ? "Awaiting your response" : undefined}
        />
        <StatCard label="Students" value={studentCount} icon={Users} />
        <StatCard label="Available balance" value={money(balance)} icon={Wallet} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Today + upcoming */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Today&apos;s lessons</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/tutor/calendar">Calendar</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {todaysLessons.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Nothing scheduled today.
                </p>
              ) : (
                <ul className="divide-y">
                  {todaysLessons.map((b) => (
                    <li key={b.id} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={b.student.image ?? undefined} />
                        <AvatarFallback>{initials(b.student.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {b.student.name} · {b.subject.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatTime(b.startAt)} – {formatTime(b.endAt)}
                        </p>
                      </div>
                      <Link href={`/messages?booking=${b.id}`}>
                        <Button variant="outline" size="sm">Message</Button>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Upcoming lessons</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/tutor/bookings">All bookings</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {upcoming.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No upcoming lessons.
                </p>
              ) : (
                <ul className="divide-y">
                  {upcoming.map((b) => (
                    <li key={b.id} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={b.student.image ?? undefined} />
                        <AvatarFallback>{initials(b.student.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {b.student.name}
                          {b.child && <span className="text-muted-foreground"> (for {b.child.firstName})</span>}{" "}
                          · {b.subject.name}
                        </p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(b.startAt)}</p>
                      </div>
                      <BookingStatus status={b.status} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right rail */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Performance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Average rating</span>
                <StarRating value={rating} showValue />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Total reviews</span>
                <span className="text-sm font-medium tabular-nums">{ratingAgg._count.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Lessons completed</span>
                <span className="text-sm font-medium tabular-nums">{completedCount}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent reviews</CardTitle>
            </CardHeader>
            <CardContent>
              {reviews.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Reviews appear after completed lessons.
                </p>
              ) : (
                <ul className="space-y-4">
                  {reviews.map((r) => (
                    <li key={r.id}>
                      <div className="flex items-center gap-2.5">
                        <Avatar className="h-7 w-7">
                          <AvatarImage src={r.author.image ?? undefined} />
                          <AvatarFallback>{initials(r.author.name)}</AvatarFallback>
                        </Avatar>
                        <p className="text-sm font-medium">{r.author.name}</p>
                        <StarRating value={r.rating} size="sm" showValue={false} className="ml-auto" />
                      </div>
                      {r.content && (
                        <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                          {r.content}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {pendingRequests > 0 && (
            <div className="flex items-center gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4">
              <CalendarDays className="h-5 w-5 shrink-0 text-warning" />
              <p className="text-sm">
                You have <span className="font-semibold">{pendingRequests}</span> booking
                request{pendingRequests === 1 ? "" : "s"} waiting.
              </p>
              <Button asChild size="sm" className="ml-auto shrink-0">
                <Link href="/tutor/bookings?tab=requests">Review</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
