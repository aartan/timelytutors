import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, money } from "@/lib/format";
import { PayoutDecisionButtons } from "@/components/admin/payout-decisions";
import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

const PAYMENT_TONE: Record<string, "success" | "warning" | "muted" | "destructive" | "secondary"> = {
  PAID: "success",
  PENDING: "warning",
  REFUNDED: "muted",
  FAILED: "destructive",
};

const PAYOUT_TONE: Record<string, "success" | "warning" | "muted" | "destructive" | "secondary"> = {
  PAID: "success",
  PENDING: "warning",
  PROCESSING: "warning",
  REJECTED: "destructive",
};

export default async function AdminPaymentsPage() {
  await requireRole("ADMIN");

  const [payments, payouts, gross, commission] = await Promise.all([
    db.payment.findMany({
      include: {
        payer: { select: { name: true, email: true } },
        booking: {
          select: {
            tutor: { select: { user: { select: { name: true } } } },
            subject: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.payout.findMany({
      include: { tutor: { include: { user: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.payment.aggregate({
      where: { status: { in: ["PAID", "REFUNDED"] } },
      _sum: { amount: true, platformFee: true },
    }),
    db.payment.aggregate({
      where: { status: "PAID" },
      _sum: { platformFee: true },
    }),
  ]);

  const pendingPayouts = payouts.filter((p) => p.status === "PENDING");

  return (
    <div>
      <PageHeader
        title="Payments & payouts"
        description={`Gross processed: ${money(gross._sum.amount ?? 0)} · Platform commission: ${money(commission._sum.platformFee ?? 0)}`}
        actions={
          <Button asChild variant="outline">
            <Link href="/api/admin/revenue.csv">
              <Download className="h-4 w-4" /> Export CSV
            </Link>
          </Button>
        }
      />

      <Tabs defaultValue="transactions">
        <TabsList>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="payouts">
            Payouts{pendingPayouts.length > 0 ? ` (${pendingPayouts.length})` : ""}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="transactions">
          <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Payer</TableHead>
                  <TableHead>Lesson</TableHead>
                  <TableHead>Gross</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Tutor net</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(p.createdAt)}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{p.payer.name}</p>
                      <p className="text-xs text-muted-foreground">{p.payer.email}</p>
                    </TableCell>
                    <TableCell className="text-sm">
                      {p.booking.subject.name} · {p.booking.tutor.user.name}
                    </TableCell>
                    <TableCell className="tabular-nums">{money(p.amount)}</TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {money(p.platformFee)}
                    </TableCell>
                    <TableCell className="tabular-nums">{money(p.tutorNet)}</TableCell>
                    <TableCell>
                      <Badge variant={PAYMENT_TONE[p.status] ?? "secondary"}>
                        {p.status.toLowerCase()}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="payouts">
          <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Requested</TableHead>
                  <TableHead>Tutor</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payouts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(p.createdAt)}
                    </TableCell>
                    <TableCell className="font-medium">{p.tutor.user.name}</TableCell>
                    <TableCell className="tabular-nums">{money(p.amount)}</TableCell>
                    <TableCell>
                      <Badge variant={PAYOUT_TONE[p.status] ?? "secondary"}>
                        {p.status.toLowerCase()}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-56 text-sm text-muted-foreground">
                      {p.note ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {p.status === "PENDING" && <PayoutDecisionButtons payoutId={p.id} />}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
