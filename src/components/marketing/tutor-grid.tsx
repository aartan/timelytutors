"use client";

import { useState } from "react";
import Link from "next/link";
import { Scale, X } from "lucide-react";
import { TutorCard, type TutorCardData } from "@/components/shared/tutor-card";
import type { TutorCompareData } from "@/lib/queries/tutors";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StarRating } from "@/components/shared/star-rating";
import { money, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export function TutorGrid({
  cards,
  compare,
}: {
  cards: TutorCardData[];
  compare: TutorCompareData[];
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  }

  const compareRows = compare.filter((t) => selected.includes(t.id));

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((tutor) => {
          const isSelected = selected.includes(tutor.id);
          return (
            <div key={tutor.id} className="relative">
              <TutorCard tutor={tutor} />
              <button
                onClick={() => toggle(tutor.id)}
                aria-pressed={isSelected}
                className={cn(
                  "absolute left-3 top-3 z-10 flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-soft backdrop-blur transition-all",
                  isSelected
                    ? "bg-primary text-primary-foreground"
                    : "bg-background/90 text-muted-foreground hover:text-foreground"
                )}
              >
                <Scale className="h-3 w-3" />
                {isSelected ? "Comparing" : "Compare"}
              </button>
            </div>
          );
        })}
      </div>

      {/* Floating compare bar */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-6 z-40 mx-auto flex w-fit max-w-[92vw] items-center gap-4 rounded-2xl border bg-card px-5 py-3.5 shadow-pop transition-all duration-300",
          selected.length === 0
            ? "pointer-events-none translate-y-24 opacity-0"
            : "translate-y-0 opacity-100"
        )}
      >
        <p className="text-sm font-medium">
          {selected.length} tutor{selected.length === 1 ? "" : "s"} selected
        </p>
        <Button
          size="sm"
          disabled={selected.length < 2}
          onClick={() => setOpen(true)}
        >
          Compare now
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
          Clear
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl overflow-hidden p-0">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle>Compare tutors</DialogTitle>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b bg-secondary/50">
                  <th className="w-40 px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Tutor
                  </th>
                  {compareRows.map((t) => (
                    <th key={t.id} className="px-4 py-3 text-left">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={t.image ?? undefined} />
                          <AvatarFallback>{initials(t.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <Link
                            href={`/tutors/${t.slug}`}
                            className="block truncate font-semibold hover:text-primary"
                          >
                            {t.name}
                          </Link>
                          <button
                            onClick={() => toggle(t.id)}
                            className="flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground hover:text-destructive"
                          >
                            <X className="h-3 w-3" /> Remove
                          </button>
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    label: "Rating",
                    render: (t: TutorCompareData) => (
                      <span className="flex items-center gap-1.5">
                        <StarRating value={t.rating} showValue />
                        <span className="text-xs text-muted-foreground">
                          ({t.reviewCount})
                        </span>
                      </span>
                    ),
                  },
                  {
                    label: "Rate",
                    render: (t: TutorCompareData) => (
                      <span className="font-semibold tabular-nums">
                        {money(t.rate)}
                        <span className="text-xs font-normal text-muted-foreground">/hr</span>
                      </span>
                    ),
                  },
                  {
                    label: "Experience",
                    render: (t: TutorCompareData) => `${t.experienceYears} years`,
                  },
                  {
                    label: "Teaches",
                    render: (t: TutorCompareData) => (
                      <span className="flex gap-1.5">
                        {t.modes.online && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary-soft-foreground">Online</span>}
                        {t.modes.inPerson && <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium">In person · {t.city}</span>}
                      </span>
                    ),
                  },
                  {
                    label: "Subjects",
                    render: (t: TutorCompareData) => (
                      <span className="line-clamp-2 text-xs leading-relaxed">{t.subjects.join(", ")}</span>
                    ),
                  },
                  {
                    label: "Levels",
                    render: (t: TutorCompareData) => (
                      <span className="line-clamp-2 text-xs leading-relaxed">{t.levels.join(", ")}</span>
                    ),
                  },
                  {
                    label: "Languages",
                    render: (t: TutorCompareData) => (
                      <span className="text-xs">{t.languages.join(", ")}</span>
                    ),
                  },
                ].map((row) => (
                  <tr key={row.label} className="border-b last:border-0">
                    <td className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {row.label}
                    </td>
                    {compareRows.map((t) => (
                      <td key={t.id} className="px-4 py-3.5 align-top">
                        {row.render(t)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td className="px-6 py-4" />
                  {compareRows.map((t) => (
                    <td key={t.id} className="px-4 py-4">
                      <Button asChild size="sm">
                        <Link href={`/book/${t.id}`}>Book {t.name.split(" ")[0]}</Link>
                      </Button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
