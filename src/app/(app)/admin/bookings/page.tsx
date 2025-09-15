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
import { formatDate, formatTime, money } from "@/lib/format";
import { BOOKING_STATUS_META } from "@/lib/permissions";
import { AdminCancelButton } from "@/components/admin/admin-cancel-button";

export const dynamic = "force-dynamic";

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole("ADMIN");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status ? sp.status : undefined;

  const bookings = await db.booking.findMany({
    where: status ? { status: status as never } : {},
    include: {
      tutor: { select: { user: { select: { name: true } } } },
      student: { select: { name: true } },
      child: { select: { firstName: true } },
      subject: { select: { name: true } },
      payment: { select: { status: true } },
    },
    orderBy: { startAt: "desc" },
    take: 100,
  });

  const counts = await db.booking.groupBy({ by: ["status"], _count: { id: true } });
  const countMap = new Map<string, number>(counts.map((c) => [c.status, c._count.id]));

  return (
    <div>
      <PageHeader title="Bookings" description="Every booking on the platform, newest first." />
      <div className="mb-4 flex flex-wrap gap-2">
        <a
          href="/admin/bookings"
          className={
            "rounded-full border px-3 py-1.5 text-xs font-medium " +
            (!status ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-input")
          }
        >
          All ({bookings.length})
        </a>
        {Object.entries(BOOKING_STATUS_META).map(([value, meta]) => (
          <a
            key={value}
            href={`/admin/bookings?status=${value}`}
            className={
              "rounded-full border px-3 py-1.5 text-xs font-medium " +
              (status === value ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-input")
            }
          >
            {meta.label} ({countMap.get(value) ?? 0})
          </a>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lesson</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>When</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bookings.map((b) => {
              const meta = BOOKING_STATUS_META[b.status] ?? BOOKING_STATUS_META["PENDING"];
              return (
                <TableRow key={b.id}>
                  <TableCell>
                    <p className="font-medium">
                      {b.subject.name} with {b.tutor.user.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {b.mode === "ONLINE" ? "Online" : "In person"}
                    </p>
                  </TableCell>
                  <TableCell>
                    {b.student.name}
                    {b.child && (
                      <span className="text-xs text-muted-foreground"> (for {b.child.firstName})</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <p className="text-sm">{formatDate(b.startAt)}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">{formatTime(b.startAt)}</p>
                  </TableCell>
                  <TableCell className="tabular-nums">{money(b.price)}</TableCell>
                  <TableCell>
                    <Badge variant={b.payment?.status === "PAID" ? "success" : b.payment ? "muted" : "secondary"}>
                      {b.payment ? b.payment.status.toLowerCase() : "—"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={meta.tone}>{meta.label}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {["PENDING", "CONFIRMED"].includes(b.status) && (
                      <AdminCancelButton bookingId={b.id} />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
