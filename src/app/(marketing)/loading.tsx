import { Skeleton } from "@/components/ui/skeleton";

export default function MarketingLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="mx-auto mb-14 max-w-2xl space-y-4 text-center">
        <Skeleton className="mx-auto h-5 w-56 rounded-full" />
        <Skeleton className="mx-auto h-12 w-full max-w-xl" />
        <Skeleton className="mx-auto h-5 w-72" />
        <Skeleton className="mx-auto h-14 w-96 rounded-2xl" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border bg-card shadow-soft">
            <Skeleton className="aspect-[4/3] w-full rounded-none" />
            <div className="space-y-2.5 p-4">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-6 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
