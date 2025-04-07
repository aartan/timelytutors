import type { UserRole } from "@prisma/client";

/** Roles allowed to book lessons (as the account holder / payer). */
export const BOOKER_ROLES: UserRole[] = ["STUDENT", "PARENT"];

export function canBook(role: string): boolean {
  return BOOKER_ROLES.includes(role as UserRole);
}

export function isStaff(role: string): boolean {
  return role === "ADMIN";
}

/** Human-readable role labels. */
export const ROLE_LABELS: Record<UserRole, string> = {
  STUDENT: "Student",
  PARENT: "Parent",
  TUTOR: "Tutor",
  ADMIN: "Administrator",
};

export const VERIFICATION_LABELS: Record<string, { label: string; tone: "success" | "warning" | "muted" | "destructive" }> = {
  VERIFIED: { label: "Verified", tone: "success" },
  PENDING: { label: "In review", tone: "warning" },
  UNVERIFIED: { label: "Unverified", tone: "muted" },
  REJECTED: { label: "Not approved", tone: "destructive" },
};

export const BOOKING_STATUS_META: Record<
  string,
  { label: string; tone: "default" | "soft" | "success" | "warning" | "destructive" | "muted" }
> = {
  PENDING: { label: "Pending", tone: "warning" },
  CONFIRMED: { label: "Confirmed", tone: "soft" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
  DECLINED: { label: "Declined", tone: "destructive" },
};
