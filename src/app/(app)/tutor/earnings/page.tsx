import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { Wallet } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, money } from "@/lib/format";
import { earningsBalance, monthlyEarnings } from "@/lib/services/payouts";
import { MonthlyBars } from "@/components/tutor/monthly-bars";
import { PayoutRequestButton } from "@/components/tutor/payout-button";
import Link from "next/link";
import { Download } from "lucide-react";

export const dynamic = "force-dynamic";

const PAYOUT_TONE: Record<string, "success" | "warning" | "muted" | "destructive" | "secondary"> = {
  PAID: "success",
  PENDING: "warning",
  PROCESSING: "warning",
  REJECTED: "destructive",
};

export default async function TutorEarningsPage() {
  const user = await requireRole("TUTOR");
  const profile = await db.tutorProfile.findUnique({ where: { userId: user.id } });

  if (!profile) {
    return <EmptyState icon={Wallet} title="Set up your profile first" description="Earnings appear once you start teaching." />;
  }

  const [balance, months, payouts, lifetime] = await Promise.all([
    earningsBalance(profile.id),
    monthlyEarnings(profile.id, 6),
    db.payout.findMany({
      where: { tutorId: profile.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.payment.aggregate({
      where: {
        booking: { tutorId: profile.id, status: { in: ["CONFIRMED", "COMPLETED"] } },
        status: { in: ["PAID", "REFUNDED"] },
      },
      _sum: { tutorNet: true },
    }),
  ]);

  const refundedAgg = await db.payment.aggregate({
    where: { booking: { tutorId: profile.id }, status: "REFUNDED" },
    _sum: { tutorNet: true },
  });

  const lifetimeNet = Number(lifetime._sum.tutorNet ?? 0) - Number(refundedAgg._sum.tutorNet ?? 0);

  const hasPending = payouts.some((p) => ["PENDING", "PROCESSING"].includes(p.status));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Earnings"
        description="Transparent, itemised and ready to pay out."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/api/tutor/earnings.csv">
                <Download className="h-4 w-4" /> Export report
              </Link>
            </Button>
            <PayoutRequestButton
              balance={balance}
              disabled={hasPending || balance < 10}
            />
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Available balance" value={money(balance)} icon={Wallet} />
        <StatCard label="Lifetime net earnings" value={money(lifetimeNet)} />
        <StatCard label="Pending payouts" value={hasPending ? "In review" : "None"} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Monthly earnings (net of commission)</CardTitle>
        </CardHeader>
        <CardContent>
          {months.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Earnings appear as lessons complete.
            </p>
          ) : (
            <MonthlyBars data={months.map((m) => ({ month: m.month, net: m.net }))} />
          )}
        </CardContent>
      </Card>

      <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
        <div className="border-b px-5 py-4">
          <h2 className="text-sm font-semibold">Payout history</h2>
        </div>
        {payouts.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">
            No payouts yet — request one when your balance reaches £10.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Requested</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Note</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payouts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{formatDate(p.createdAt)}</TableCell>
                  <TableCell className="font-medium tabular-nums">{money(p.amount)}</TableCell>
                  <TableCell>
                    <Badge variant={PAYOUT_TONE[p.status] ?? "secondary"}>
                      {p.status.toLowerCase()}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-60 text-sm text-muted-foreground">
                    {p.note ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
