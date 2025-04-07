import { format } from "date-fns";

const gbp = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});

/** Format a decimal value (Prisma Decimal | number | string) as GBP. */
export function money(value: unknown): string {
  const n = Number(value ?? 0);
  return gbp.format(n);
}

export function formatDate(d: Date | string): string {
  return format(new Date(d), "EEE d MMM yyyy");
}

export function formatDateShort(d: Date | string): string {
  return format(new Date(d), "d MMM");
}

export function formatDateTime(d: Date | string): string {
  return format(new Date(d), "EEE d MMM yyyy · HH:mm");
}

export function formatTime(d: Date | string): string {
  return format(new Date(d), "HH:mm");
}

/** "14:30 – 15:30" style range. */
export function formatTimeRange(start: Date | string, end: Date | string): string {
  return `${format(new Date(start), "HH:mm")} – ${format(new Date(end), "HH:mm")}`;
}

export function minutesToLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function timeAgo(d: Date | string): string {
  const seconds = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(d);
}

export function initials(name?: string | null): string {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
