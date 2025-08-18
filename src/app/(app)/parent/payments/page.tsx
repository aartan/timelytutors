import { CreditCard } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, money } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<string, "success" | "warning" | "muted" | "destructive" | "secondary"> = {
  PAID: "success",
  PENDING: "warning",
  REFUNDED: "muted",
  FAILED: "destructive",
};

export default async function ParentPaymentsPage() {
  const user = await requireRole("PARENT");
  const payments = await db.payment.findMany({
    where: { payerId: user.id },
    include: {
      booking: {
        select: {
          subject: { select: { name: true } },
          tutor: { select: { user: { select: { name: true } } } },
          startAt: true,
          child: { select: { firstName: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const totalSpent = payments
    .filter((p) => p.status === "PAID" || p.status === "REFUNDED")
    .reduce((sum, p) => sum + Number(p.amount) - Number(p.refundedAmount ?? 0), 0);

  return (
    <div>
      <PageHeader title="Payments" description={`Total spent: ${money(totalSpent)}`} />
      {payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payments yet"
          description="Payments for your children's lessons will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lesson</TableHead>
                <TableHead>For</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <p className="font-medium">
                      {p.booking.subject.name} with {p.booking.tutor.user.name}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDate(p.booking.startAt)}</p>
                  </TableCell>
                  <TableCell>{p.booking.child?.firstName ?? "—"}</TableCell>
                  <TableCell>{formatDate(p.createdAt)}</TableCell>
                  <TableCell className="tabular-nums">{money(p.amount)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_TONE[p.status] ?? "secondary"}>
                      {p.status.toLowerCase()}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
