"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { StarRating } from "@/components/shared/star-rating";
import { cn } from "@/lib/utils";

export interface FilterState {
  subject?: string;
  level?: string;
  mode?: "ONLINE" | "IN_PERSON";
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: string;
}

export function TutorFilters({
  subjects,
  levels,
  current,
}: {
  subjects: { slug: string; name: string; count: number }[];
  levels: { slug: string; name: string }[];
  current: FilterState;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [q, setQ] = useState(current.q ?? "");
  const [priceRange, setPriceRange] = useState<[number, number]>([
    current.minPrice ?? 0,
    current.maxPrice ?? 100,
  ]);
  const [priceCommitted, setPriceCommitted] = useState<[number, number]>([
    current.minPrice ?? 0,
    current.maxPrice ?? 100,
  ]);

  function update(params: Partial<FilterState>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(params)) {
      if (
        value === undefined ||
        value === null ||
        value === "" ||
        (typeof value === "boolean" && value === false)
      ) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    }
    startTransition(() => router.replace(`${pathname}?${next.toString()}`));
  }

  const activeCount = useMemo(
    () =>
      [current.subject, current.level, current.mode, current.q, current.minRating, current.sort].filter(
        (v) => v !== undefined && v !== null && v !== ""
      ).length + (current.minPrice != null || current.maxPrice != null ? 1 : 0),
    [current]
  );

  const body = (
    <div className="space-y-7">
      <div className="space-y-3">
        <p className="text-sm font-semibold">Subject</p>
        <div className="flex flex-wrap gap-1.5">
          {subjects.map((s) => {
            const active = current.subject === s.slug;
            return (
              <button
                key={s.slug}
                onClick={() => update({ subject: active ? undefined : s.slug })}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground"
                )}
              >
                {s.name}
                <span className="ml-1 opacity-60">{s.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold">Level</p>
        <div className="flex flex-wrap gap-1.5">
          {levels.map((l) => {
            const active = current.level === l.slug;
            return (
              <button
                key={l.slug}
                onClick={() => update({ level: active ? undefined : l.slug })}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground"
                )}
              >
                {l.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold">Lesson type</p>
        <RadioGroup
          value={current.mode ?? ""}
          onValueChange={(v) => update({ mode: (v || undefined) as FilterState["mode"] })}
          className="gap-2.5"
        >
          {[
            { value: "", label: "Any" },
            { value: "ONLINE", label: "Online" },
            { value: "IN_PERSON", label: "In person" },
          ].map((opt) => (
            <label key={opt.value} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <RadioGroupItem value={opt.value} />
              {opt.label}
            </label>
          ))}
        </RadioGroup>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Hourly rate</p>
          <p className="text-xs tabular-nums text-muted-foreground">
            £{priceCommitted[0]} – £{priceCommitted[1]}+
          </p>
        </div>
        <Slider
          min={0}
          max={100}
          step={5}
          value={priceRange}
          onValueChange={(v) => setPriceRange(v as [number, number])}
          onValueCommit={(v) => {
            const [lo, hi] = v as [number, number];
            setPriceCommitted([lo, hi]);
            update({
              minPrice: lo > 0 ? lo : undefined,
              maxPrice: hi < 100 ? hi : undefined,
            });
          }}
        />
        <p className="text-[11px] text-muted-foreground">
          Upper limit £100+ covers every tutor.
        </p>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold">Minimum rating</p>
        <div className="flex gap-1.5">
          {[0, 4, 4.5, 4.8].map((r) => {
            const active = (current.minRating ?? 0) === r;
            return (
              <button
                key={r}
                onClick={() => update({ minRating: r === 0 ? undefined : r })}
                className={cn(
                  "flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary-soft text-primary-soft-foreground"
                    : "border-border text-muted-foreground hover:border-input"
                )}
              >
                {r === 0 ? "Any" : <StarRating value={r} showValue={false} />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <Label htmlFor="q" className="text-sm font-semibold">Search</Label>
        <div className="flex gap-2">
          <Input
            id="q"
            placeholder="Name or subject…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                update({ q: q.trim() || undefined });
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => update({ q: q.trim() || undefined })}
          >
            Go
          </Button>
        </div>
      </div>

      {activeCount > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-muted-foreground"
          onClick={() => {
            setQ("");
            setPriceRange([0, 100]);
            setPriceCommitted([0, 100]);
            router.replace(pathname);
          }}
        >
          <X className="h-3.5 w-3.5" /> Clear all filters
        </Button>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">
        <div className="sticky top-24 space-y-7 rounded-xl border bg-card p-5 shadow-soft">
          {body}
        </div>
      </aside>

      {/* Mobile filters */}
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" size="sm" className="lg:hidden">
            <SlidersHorizontal className="h-4 w-4" />
            Filters
            {activeCount > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                {activeCount}
              </span>
            )}
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-80 overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <div className="mt-6">{body}</div>
        </SheetContent>
      </Sheet>
    </>
  );
}
