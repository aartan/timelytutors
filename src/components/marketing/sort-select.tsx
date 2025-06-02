"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTransition } from "react";

export function SortSelect({ current }: { current?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  function onSort(value: string) {
    const next = new URLSearchParams(searchParams.toString());
    if (value === "relevance") next.delete("sort");
    else next.set("sort", value);
    startTransition(() => router.replace(`${pathname}?${next.toString()}`));
  }

  return (
    <select
      id="sort"
      name="sort"
      defaultValue={current ?? "relevance"}
      onChange={(e) => onSort(e.target.value)}
      className="cursor-pointer rounded-lg border border-input bg-card px-2.5 py-1.5 text-sm shadow-soft"
    >
      <option value="relevance">Recommended</option>
      <option value="rating">Highest rated</option>
      <option value="price-asc">Price: low to high</option>
      <option value="price-desc">Price: high to low</option>
      <option value="experience">Most experienced</option>
    </select>
  );
}
