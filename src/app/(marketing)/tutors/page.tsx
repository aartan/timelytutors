import type { Metadata } from "next";
import { db } from "@/lib/db";
import { searchTutors, type TutorFilters } from "@/lib/queries/tutors";
import { nextAvailableLabel } from "@/lib/services/availability";
import { TutorFilters as FiltersPanel, type FilterState } from "@/components/marketing/tutor-filters";
import { TutorGrid } from "@/components/marketing/tutor-grid";
import { SortSelect } from "@/components/marketing/sort-select";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchX } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Find tutors",
  description: "Search verified tutors by subject, level, price and availability.",
};

export const dynamic = "force-dynamic";

function param(sp: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const v = sp[key];
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

export default async function TutorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;

  const filters: TutorFilters = {
    subject: param(sp, "subject"),
    level: param(sp, "level"),
    mode: param(sp, "mode") === "ONLINE" || param(sp, "mode") === "IN_PERSON" ? (param(sp, "mode") as "ONLINE" | "IN_PERSON") : undefined,
    q: param(sp, "q"),
    minPrice: param(sp, "min") ? Number(param(sp, "min")) : undefined,
    maxPrice: param(sp, "max") ? Number(param(sp, "max")) : undefined,
    minRating: param(sp, "rating") ? Number(param(sp, "rating")) : undefined,
    sort: (param(sp, "sort") as TutorFilters["sort"]) ?? "relevance",
  };

  const [result, subjects, levels] = await Promise.all([
    searchTutors(filters),
    db.subject.findMany({
      orderBy: { displayOrder: "asc" },
      include: {
        _count: {
          select: { tutorSubjects: { where: { tutor: { verificationStatus: "VERIFIED" } } } },
        },
      },
    }),
    db.educationLevel.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const cards = await Promise.all(
    result.cards.map(async (card) => ({
      ...card,
      nextAvailable: await nextAvailableLabel(card.id),
    }))
  );

  const current: FilterState = {
    subject: filters.subject,
    level: filters.level,
    mode: filters.mode,
    q: filters.q,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    minRating: filters.minRating,
    sort: filters.sort,
  };

  const subjectName = subjects.find((s) => s.slug === filters.subject)?.name;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">
          {subjectName ? `${subjectName} tutors` : "Find your tutor"}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {result.total} verified tutor{result.total === 1 ? "" : "s"}
          {subjectName ? ` for ${subjectName}` : ""} — compare, filter and book in minutes.
        </p>
        {/* Sort */}
        <div className="mt-4 flex items-center gap-2">
          <label htmlFor="sort" className="text-sm text-muted-foreground">
            Sort by
          </label>
          <SortSelect current={filters.sort} />
        </div>
      </div>

      <div className="flex gap-8">
        <FiltersPanel
          subjects={subjects.map((s) => ({ slug: s.slug, name: s.name, count: s._count.tutorSubjects }))}
          levels={levels.map((l) => ({ slug: l.slug, name: l.name }))}
          current={current}
        />
        <div className="min-w-0 flex-1">
          {cards.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No tutors match those filters"
              description="Try widening your price range or clearing a subject filter."
              action={
                <Button asChild variant="outline">
                  <Link href="/tutors">Clear all filters</Link>
                </Button>
              }
            />
          ) : (
            <TutorGrid cards={cards} compare={result.compare} />
          )}
        </div>
      </div>
    </div>
  );
}
