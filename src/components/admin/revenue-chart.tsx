"use client";

export function AdminRevenueChart({
  data,
}: {
  data: { month: string; gross: number }[];
}) {
  const filled = Array.from({ length: 6 }).map((_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (5 - i));
    const key = d.toISOString().slice(0, 7);
    const found = data.find((x) => x.month === key);
    return { month: key, gross: found?.gross ?? 0 };
  });
  const max = Math.max(...filled.map((d) => d.gross), 1);
  const monthLabel = (m: string) =>
    new Date(`${m}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short" });

  return (
    <div className="flex h-44 items-end gap-3">
      {filled.map((d) => (
        <div key={d.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <span className="text-[10px] font-medium tabular-nums text-muted-foreground">
            £{Math.round(d.gross)}
          </span>
          <div
            className="w-full rounded-t-md bg-primary/85 transition-all hover:bg-primary"
            style={{ flexGrow: Math.max(d.gross / max, 0.02), flexBasis: 0 }}
            title={`${monthLabel(d.month)}: £${d.gross.toFixed(2)}`}
          />
          <span className="text-[10px] text-muted-foreground">{monthLabel(d.month)}</span>
        </div>
      ))}
    </div>
  );
}
