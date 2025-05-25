import Link from "next/link";
import { Clock3 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  showWordmark = true,
  href = "/",
}: {
  className?: string;
  showWordmark?: boolean;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5", className)}
      aria-label="Timely Tutors"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-soft">
        <Clock3 className="h-[18px] w-[18px]" strokeWidth={2.25} />
      </span>
      {showWordmark && (
        <span className="font-display text-[17px] font-semibold tracking-tight">
          Timely Tutors
        </span>
      )}
    </Link>
  );
}
