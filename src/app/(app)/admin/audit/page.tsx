import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { ScrollText } from "lucide-react";

export const dynamic = "force-dynamic";

const ACTION_TONES: Record<string, "success" | "warning" | "destructive" | "secondary" | "soft"> = {
  "user.suspend": "destructive",
  "user.unsuspend": "success",
  "tutor.verify": "success",
  "tutor.reject": "destructive",
  "booking.cancel": "warning",
  "booking.accept": "success",
  "booking.decline": "destructive",
  "booking.reschedule": "soft",
  "payment.refund": "warning",
  "payout.request": "soft",
  "payout.approve": "success",
  "payout.reject": "destructive",
  "settings.commission": "soft",
  "subject.create": "success",
  "subject.delete": "destructive",
};

export default async function AdminAuditPage() {
  await requireRole("ADMIN");

  const logs = await db.auditLog.findMany({
    include: { actor: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Sensitive actions across the platform, newest first."
      />
      {logs.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed bg-card/50 px-6 py-14 text-center">
          <ScrollText className="mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No audited actions yet. Cancellations, refunds, verification
            decisions and admin changes will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {formatDateTime(l.createdAt)}
                  </TableCell>
                  <TableCell>
                    <p className="text-sm font-medium">{l.actor?.name ?? "System"}</p>
                    {l.actor && (
                      <p className="text-xs text-muted-foreground">{l.actor.email}</p>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={ACTION_TONES[l.action] ?? "secondary"}>{l.action}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {l.entity}
                    {l.entityId ? ` · ${l.entityId.slice(0, 8)}…` : ""}
                  </TableCell>
                  <TableCell className="max-w-64 truncate text-xs text-muted-foreground">
                    {l.metadata ? JSON.stringify(l.metadata) : "—"}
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
