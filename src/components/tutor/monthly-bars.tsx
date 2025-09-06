"use client";

export function MonthlyBars({
  data,
}: {
  data: { month: string; net: number }[];
}) {
  const max = Math.max(...data.map((d) => d.net), 1);
  const monthLabel = (m: string) =>
    new Date(`${m}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short" });

  return (
    <div className="flex h-40 items-end gap-3">
      {data.map((d) => (
        <div key={d.month} className="flex flex-1 flex-col items-center gap-1.5">
          <span className="text-[10px] font-medium tabular-nums text-muted-foreground">
            £{d.net.toFixed(0)}
          </span>
          <div
            className="w-full rounded-t-md bg-primary/85 transition-all hover:bg-primary"
            style={{ height: `${Math.max((d.net / max) * 100, 3)}%` }}
            title={`${monthLabel(d.month)}: £${d.net.toFixed(2)}`}
          />
          <span className="text-[10px] text-muted-foreground">{monthLabel(d.month)}</span>
        </div>
      ))}
    </div>
  );
}
