import { TrendingUp } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StarRating } from "@/components/shared/star-rating";
import { formatDate, initials } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ParentProgressPage() {
  const user = await requireRole("PARENT");
  const parent = await db.parentProfile.findUnique({
    where: { userId: user.id },
    include: { children: { select: { id: true } } },
  });
  const childIds = parent?.children.map((c) => c.id) ?? [];

  const records = await db.progressRecord.findMany({
    where: { childId: { in: childIds } },
    include: {
      subject: true,
      child: { select: { firstName: true } },
      tutor: { include: { user: { select: { name: true, image: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Progress"
        description="Updates from tutors across all your children."
      />
      {records.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="No progress updates yet"
          description="After your children's first lessons, tutors share progress notes here."
        />
      ) : (
        <ol className="relative space-y-6 border-l pl-6">
          {records.map((r) => (
            <li key={r.id} className="relative">
              <span className="absolute -left-[31px] top-5 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
              <div className="rounded-xl border bg-card p-5 shadow-soft">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={r.tutor.user.image ?? undefined} />
                      <AvatarFallback>{initials(r.tutor.user.name)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-semibold">
                        {r.title}{" "}
                        <span className="font-normal text-muted-foreground">
                          · {r.child?.firstName ?? "child"}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {r.tutor.user.name} · {r.subject.name} · {formatDate(r.createdAt)}
                      </p>
                    </div>
                  </div>
                  {r.rating != null && <StarRating value={r.rating} size="sm" showValue={false} />}
                </div>
                {r.notes && (
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {r.notes}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
