import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function StarRating({
  value,
  size = "sm",
  className,
  showValue = true,
}: {
  value: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  showValue?: boolean;
}) {
  const icon = {
    sm: "h-3.5 w-3.5",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  }[size];
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span className="relative inline-flex" aria-hidden>
        <span className="flex gap-0.5 text-border">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} className={cn(icon, "fill-current")} />
          ))}
        </span>
        <span
          className="absolute inset-0 flex gap-0.5 overflow-hidden text-accent"
          style={{ width: `${Math.min(100, (value / 5) * 100)}%` }}
        >
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} className={cn(icon, "shrink-0 fill-current")} />
          ))}
        </span>
      </span>
      {showValue && (
        <span className="text-sm font-medium tabular-nums">
          {value.toFixed(1)}
        </span>
      )}
    </span>
  );
}

export function RatingInput({
  value,
  onChange,
  size = "lg",
}: {
  value: number;
  onChange: (v: number) => void;
  size?: "sm" | "md" | "lg";
}) {
  const icon = {
    sm: "h-4 w-4",
    md: "h-5 w-5",
    lg: "h-7 w-7",
  }[size];
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} star${i > 1 ? "s" : ""}`}
          onClick={() => onChange(i)}
          className={cn(
            "cursor-pointer rounded-md transition-transform hover:scale-110 focus-visible:outline-none",
            i <= value ? "text-accent" : "text-border"
          )}
        >
          <Star className={cn(icon, "fill-current")} />
        </button>
      ))}
    </div>
  );
}
