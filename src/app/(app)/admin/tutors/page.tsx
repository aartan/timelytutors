import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, initials, money } from "@/lib/format";
import { VERIFICATION_LABELS } from "@/lib/permissions";
import { ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminTutorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole("ADMIN");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status ? sp.status : "PENDING";

  const tutors = await db.tutorProfile.findMany({
    where: status === "ALL" ? {} : { verificationStatus: status as never },
    include: {
      user: { select: { name: true, email: true, image: true } },
      _count: { select: { documents: true, subjects: true } },
    },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  const counts = await db.tutorProfile.groupBy({
    by: ["verificationStatus"],
    _count: { id: true },
  });
  const countMap = new Map(counts.map((c) => [c.verificationStatus, c._count.id]));

  return (
    <div>
      <PageHeader
        title="Tutor verification"
        description="Review applications, documents and approval status."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {["PENDING", "VERIFIED", "REJECTED", "UNVERIFIED", "ALL"].map((s) => (
          <a
            key={s}
            href={`/admin/tutors?status=${s}`}
            className={
              "rounded-full border px-3 py-1.5 text-xs font-medium " +
              (status === s
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:border-input")
            }
          >
            {s === "ALL" ? "All" : VERIFICATION_LABELS[s]?.label ?? s}{" "}
            ({s === "ALL" ? counts.reduce((a, c) => a + c._count.id, 0) : countMap.get(s as never) ?? 0})
          </a>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tutor</TableHead>
              <TableHead>Rate</TableHead>
              <TableHead>Subjects</TableHead>
              <TableHead>Documents</TableHead>
              <TableHead>Applied</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Review</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tutors.map((t) => {
              const meta = VERIFICATION_LABELS[t.verificationStatus] ?? VERIFICATION_LABELS.UNVERIFIED;
              return (
                <TableRow key={t.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={t.user.image ?? undefined} />
                        <AvatarFallback>{initials(t.user.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{t.user.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{t.user.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums">{money(t.hourlyRate)}</TableCell>
                  <TableCell>{t._count.subjects}</TableCell>
                  <TableCell>{t._count.documents}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(t.createdAt)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={meta.tone}>{meta.label}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant={t.verificationStatus === "PENDING" ? "primary" : "outline"} size="sm">
                      <Link href={`/admin/tutors/${t.id}`}>
                        {t.verificationStatus === "PENDING" && <ShieldCheck className="h-3.5 w-3.5" />}
                        {t.verificationStatus === "PENDING" ? "Review" : "View"}
                      </Link>
                    </Button>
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
