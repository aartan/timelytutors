import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function absoluteUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Friendly message for upload errors, including transport-level 413s. */
export function uploadErrorMessage(err: unknown): string {
  const e = err as { statusCode?: number; digest?: string; message?: string };
  if (e?.statusCode === 413 || /Body exceeded/i.test(e?.message ?? "")) {
    return "File is too large — maximum size is 5MB.";
  }
  return "Upload failed. Please try again.";
}
