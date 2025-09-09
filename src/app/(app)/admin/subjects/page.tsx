import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import {
  AddLevelForm,
  AddSubjectForm,
  DeleteLevelButton,
  DeleteSubjectButton,
} from "@/components/admin/catalogue-forms";
import { SubjectIcon } from "@/components/shared/subject-icon";

export const dynamic = "force-dynamic";

export default async function AdminCataloguePage() {
  await requireRole("ADMIN");

  const [subjects, levels] = await Promise.all([
    db.subject.findMany({
      orderBy: { displayOrder: "asc" },
      include: { _count: { select: { tutorSubjects: true } } },
    }),
    db.educationLevel.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { tutorSubjectLevels: true } } },
    }),
  ]);

  return (
    <div className="space-y-10">
      <PageHeader
        title="Subjects & levels"
        description="Manage the catalogue tutors choose from."
      />

      <section className="space-y-4">
        <AddSubjectForm />
        <div className="grid gap-2 sm:grid-cols-2">
          {subjects.map((s) => (
            <div
              key={s.id}
              className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-soft"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: s.color ? `${s.color}14` : undefined }}
              >
                <SubjectIcon name={s.icon} color={s.color} className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{s.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  /{s.slug} · {s._count.tutorSubjects} tutor{s._count.tutorSubjects === 1 ? "" : "s"}
                </p>
              </div>
              <DeleteSubjectButton id={s.id} name={s.name} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <AddLevelForm />
        <div className="grid gap-2 sm:grid-cols-2">
          {levels.map((l) => (
            <div
              key={l.id}
              className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-soft"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{l.name}</p>
                <p className="text-xs text-muted-foreground">
                  {l._count.tutorSubjectLevels} tutor-level assignments
                </p>
              </div>
              <DeleteLevelButton id={l.id} name={l.name} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
