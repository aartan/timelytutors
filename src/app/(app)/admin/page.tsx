import Link from "next/link";
import {
  BookOpen,
  CreditCard,
  GraduationCap,
  TrendingUp,
  Users,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { money } from "@/lib/format";
import { AdminRevenueChart } from "@/components/admin/revenue-chart";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  await requireRole("ADMIN");

  const [
    users,
    tutors,
    verifiedTutors,
    students,
    parents,
    bookings,
    completedBookings,
    payments,
    gross,
    commissions,
    subjects,
    reviews,
    pendingVerification,
    pendingPayouts,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { role: "TUTOR" } }),
    db.tutorProfile.count({ where: { verificationStatus: "VERIFIED" } }),
    db.user.count({ where: { role: "STUDENT" } }),
    db.user.count({ where: { role: "PARENT" } }),
    db.booking.count(),
    db.booking.count({ where: { status: "COMPLETED" } }),
    db.payment.count({ where: { status: "PAID" } }),
    db.payment.aggregate({
      where: { status: "PAID" },
      _sum: { amount: true, platformFee: true },
    }),
    db.payment.aggregate({
      where: { status: "PAID" },
      _sum: { platformFee: true },
    }),
    db.subject.count(),
    db.review.count(),
    db.tutorProfile.count({ where: { verificationStatus: "PENDING" } }),
    db.payout.count({ where: { status: "PENDING" } }),
  ]);

  const bookingRate =
    bookings > 0 ? Math.round((completedBookings / bookings) * 100) : 0;
  const grossValue = Number(gross._sum.amount ?? 0);
  const commissionValue = Number(commissions._sum.platformFee ?? 0);

  const popularSubjects = await db.booking.groupBy({
    by: ["subjectId"],
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 6,
  });
  const subjectNames = await db.subject.findMany({
    where: { id: { in: popularSubjects.map((s) => s.subjectId) } },
  });
  const subjectMap = new Map(subjectNames.map((s) => [s.id, s.name]));

  // Revenue by month (last 6)
  const since = new Date();
  since.setDate(1);
  since.setMonth(since.getMonth() - 5);
  const recentPayments = await db.payment.findMany({
    where: { status: "PAID", createdAt: { gte: since } },
    select: { amount: true, createdAt: true },
  });
  const monthly = new Map<string, number>();
  for (const p of recentPayments) {
    const key = p.createdAt.toISOString().slice(0, 7);
    monthly.set(key, (monthly.get(key) ?? 0) + Number(p.amount));
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Platform overview"
        description="Live metrics across students, tutors and bookings."
        actions={
          <>
            {pendingVerification > 0 && (
              <Button asChild size="sm">
                <Link href="/admin/tutors">
                  {pendingVerification} tutor{pendingVerification === 1 ? "" : "s"} to review
                </Link>
              </Button>
            )}
            {pendingPayouts > 0 && (
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/payments">{pendingPayouts} payout request(s)</Link>
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total users" value={users} icon={Users} hint={`${students} students · ${parents} parents · ${tutors} tutors`} />
        <StatCard label="Verified tutors" value={verifiedTutors} icon={GraduationCap} />
        <StatCard label="Total bookings" value={bookings} icon={BookOpen} hint={`${completedBookings} completed (${bookingRate}%)`} />
        <StatCard label="Gross revenue" value={money(grossValue)} icon={CreditCard} hint={`${money(commissionValue)} commission`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Revenue — last 6 months</CardTitle>
          </CardHeader>
          <CardContent>
            <AdminRevenueChart data={[...monthly.entries()].map(([month, gross]) => ({ month, gross }))} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Popular subjects</CardTitle>
          </CardHeader>
          <CardContent>
            {popularSubjects.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No bookings yet.</p>
            ) : (
              <ul className="space-y-3">
                {popularSubjects.map((s, i) => (
                  <li key={s.subjectId} className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary-soft text-xs font-semibold text-primary-soft-foreground">
                      {i + 1}
                    </span>
                    <span className="flex-1 text-sm font-medium">
                      {subjectMap.get(s.subjectId) ?? "Unknown"}
                    </span>
                    <Badge variant="secondary">{s._count.id} lessons</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Subjects offered" value={subjects} icon={BookOpen} />
        <StatCard label="Reviews published" value={reviews} icon={TrendingUp} />
        <StatCard label="Paid transactions" value={payments} icon={CreditCard} />
        <StatCard label="Awaiting verification" value={pendingVerification} icon={Users} />
      </div>
    </div>
  );
}
