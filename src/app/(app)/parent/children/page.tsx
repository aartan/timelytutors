import Link from "next/link";
import { ArrowRight, Plus, Users } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ChildForm } from "@/components/parent/child-form";
import { initials } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ChildrenPage() {
  const user = await requireRole("PARENT");
  const [parent, subjects, levels] = await Promise.all([
    db.parentProfile.findUnique({
      where: { userId: user.id },
      include: {
        children: {
          include: {
            educationLevel: true,
            subjects: { include: { subject: true } },
            _count: { select: { bookings: true } },
          },
          orderBy: { firstName: "asc" },
        },
      },
    }),
    db.subject.findMany({ orderBy: { displayOrder: "asc" } }),
    db.educationLevel.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const children = parent?.children ?? [];

  return (
    <div>
      <PageHeader
        title="Your children"
        description="Manage learner profiles, consent and safeguarding settings."
        actions={
          <Dialog>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" /> Add child
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle>Add a child</DialogTitle>
              </DialogHeader>
              <ChildForm
                child={null}
                subjects={subjects.map((s) => ({ id: s.id, name: s.name }))}
                levels={levels.map((l) => ({ id: l.id, name: l.name }))}
              />
            </DialogContent>
          </Dialog>
        }
      />

      {children.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No children yet"
          description="Add your first child to start booking lessons on their behalf."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {children.map((c) => (
            <Link
              key={c.id}
              href={`/parent/children/${c.id}`}
              className="group rounded-xl border bg-card p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <div className="flex items-center gap-3.5">
                <Avatar className="h-12 w-12">
                  <AvatarFallback className="bg-primary-soft text-base text-primary-soft-foreground">
                    {initials(`${c.firstName} ${c.lastName}`)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold group-hover:text-primary">
                    {c.firstName} {c.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.educationLevel?.name ?? "Level not set"} · {c._count.bookings} lesson
                    {c._count.bookings === 1 ? "" : "s"}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {c.subjects.slice(0, 3).map((s) => (
                  <Badge key={s.subjectId} variant="secondary">
                    {s.subject.name}
                  </Badge>
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
