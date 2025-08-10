"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

export function BookingTabs({
  base,
  current,
  tabs,
}: {
  base: string;
  current: string;
  tabs?: { value: string; label: string }[];
}) {
  const items = tabs ?? [
    { value: "upcoming", label: "Upcoming" },
    { value: "past", label: "Past" },
    { value: "cancelled", label: "Cancelled" },
  ];
  return (
    <div className="inline-flex rounded-lg bg-secondary p-1">
      {items.map((t) => (
        <Link
          key={t.value}
          href={`${base}?tab=${t.value}`}
          className={cn(
            "rounded-md px-3.5 py-1.5 text-sm font-medium transition-all",
            current === t.value
              ? "bg-card text-foreground shadow-soft"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
