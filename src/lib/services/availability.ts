import {
  addDays,
  addMinutes,
  differenceInCalendarDays,
  format,
  isSameDay,
  startOfDay,
} from "date-fns";
import { db } from "../db";
import type { BookingStatus } from "@prisma/client";

/**
 * Availability engine.
 *
 * Slots are generated from a tutor's weekly rules and date overrides, then
 * filtered against existing bookings (with buffer time) and the tutor's
 * booking notice period. Bookings reserve their window for all
 * non-terminal statuses, which — combined with the transactional lock in
 * bookings.ts — prevents double bookings.
 */

export interface Slot {
  startAt: Date;
  endAt: Date;
  durationMinutes: number;
}

const BLOCKING_STATUSES: BookingStatus[] = ["PENDING", "CONFIRMED"];

export const MAX_SLOT_LOOKAHEAD_DAYS = 62;

function toMinutes(day: Date, minuteOfDay: number): Date {
  return addMinutes(startOfDay(day), minuteOfDay);
}

export async function getTutorAvailabilityContext(tutorId: string) {
  const [tutor, rules, overrides, bookings] = await Promise.all([
    db.tutorProfile.findUnique({
      where: { id: tutorId },
      select: {
        lessonDurations: true,
        bufferMinutes: true,
        noticeHours: true,
        maxAdvanceDays: true,
      },
    }),
    db.tutorAvailability.findMany({ where: { tutorId } }),
    db.tutorAvailabilityOverride.findMany({
      where: { tutorId, date: { gte: startOfDay(new Date()) } },
    }),
    db.booking.findMany({
      where: {
        tutorId,
        status: { in: BLOCKING_STATUSES },
        startAt: { lt: addDays(new Date(), MAX_SLOT_LOOKAHEAD_DAYS) },
        endAt: { gt: new Date() },
      },
      select: { startAt: true, endAt: true },
    }),
  ]);
  if (!tutor) throw new Error("Tutor not found");
  return { tutor, rules, overrides, bookings };
}

type Context = Awaited<ReturnType<typeof getTutorAvailabilityContext>>;

/** Expand booking windows by the buffer to reserve breathing room. */
function buffered(bookings: Context["bookings"], bufferMinutes: number) {
  return bookings.map((b) => ({
    startAt: addMinutes(b.startAt, -bufferMinutes),
    endAt: addMinutes(b.endAt, bufferMinutes),
  }));
}

function overlaps(
  start: Date,
  end: Date,
  existing: { startAt: Date; endAt: Date }[]
): boolean {
  return existing.some((b) => b.startAt < end && b.endAt > start);
}

export function durationsOf(tutor: Context["tutor"]): number[] {
  const raw = tutor.lessonDurations;
  const parsed = Array.isArray(raw) ? raw : [60];
  const nums = parsed
    .map((d) => Number(d))
    .filter((d) => Number.isInteger(d) && d >= 15 && d <= 240);
  return nums.length > 0 ? nums.sort((a, b) => a - b) : [60];
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Generate all available slots between `from` and `to` (inclusive).
 * Uses server-local time for day boundaries.
 */
export async function getAvailableSlots({
  tutorId,
  from,
  to,
  duration,
}: {
  tutorId: string;
  from: Date;
  to: Date;
  duration?: number;
}): Promise<Slot[]> {
  const ctx = await getTutorAvailabilityContext(tutorId);
  const now = new Date();
  const maxDays = ctx.tutor.maxAdvanceDays || 60;
  const horizon = addDays(now, Math.min(maxDays, MAX_SLOT_LOOKAHEAD_DAYS));
  const noticeCutoff = addMinutes(now, (ctx.tutor.noticeHours || 0) * 60);
  const occupied = buffered(ctx.bookings, ctx.tutor.bufferMinutes || 0);
  const durations = duration ? [duration] : durationsOf(ctx.tutor);

  const slots: Slot[] = [];
  const seen = new Set<string>();

  const dayCount = Math.min(
    differenceInCalendarDays(to, from) + 1,
    MAX_SLOT_LOOKAHEAD_DAYS
  );

  for (let i = 0; i < dayCount; i++) {
    const day = addDays(startOfDay(from), i);
    if (day < startOfDay(now)) continue;
    if (day > horizon) break;

    const override = ctx.overrides.find((o) => isSameDay(o.date, day));
    if (override && (override.type === "BLOCKED" || override.type === "HOLIDAY")) {
      continue;
    }

    // Specific "available" override: use exactly its window.
    const windows =
      override?.type === "AVAILABLE" &&
      override.startMinute != null &&
      override.endMinute != null
        ? [{ startMinute: override.startMinute, endMinute: override.endMinute }]
        : ctx.rules
            .filter((r) => r.dayOfWeek === day.getDay())
            .map((r) => ({ startMinute: r.startMinute, endMinute: r.endMinute }));

    for (const window of windows) {
      for (const dur of durations) {
        let cursor = window.startMinute;
        while (cursor + dur <= window.endMinute) {
          const startAt = toMinutes(day, cursor);
          const endAt = addMinutes(startAt, dur);
          if (startAt >= noticeCutoff && startAt <= horizon) {
            if (!overlaps(startAt, endAt, occupied)) {
              const key = `${startAt.getTime()}:${dur}`;
              if (!seen.has(key)) {
                seen.add(key);
                slots.push({ startAt, endAt, durationMinutes: dur });
              }
            }
          }
          cursor += dur + (ctx.tutor.bufferMinutes || 0);
        }
      }
    }
  }

  return slots.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
}

/** Whether a single window is available for a tutor (used at booking time). */
export async function slotIsAvailable({
  tutorId,
  startAt,
  endAt,
  excludeBookingId,
}: {
  tutorId: string;
  startAt: Date;
  endAt: Date;
  excludeBookingId?: string;
}): Promise<{ ok: boolean; reason?: string }> {
  const ctx = await getTutorAvailabilityContext(tutorId);
  const now = new Date();
  const maxDays = ctx.tutor.maxAdvanceDays || 60;

  if (startAt >= endAt) return { ok: false, reason: "Invalid time window." };
  if (startAt < addMinutes(now, (ctx.tutor.noticeHours || 0) * 60)) {
    return { ok: false, reason: "Bookings must be made with the tutor's notice period." };
  }
  if (startAt > addDays(now, maxDays)) {
    return { ok: false, reason: `You can only book up to ${maxDays} days ahead.` };
  }

  const day = startOfDay(startAt);
  const override = ctx.overrides.find((o) => isSameDay(o.date, startAt));
  if (override && (override.type === "BLOCKED" || override.type === "HOLIDAY")) {
    return { ok: false, reason: "This date is not available." };
  }

  const windows =
    override?.type === "AVAILABLE" &&
    override.startMinute != null &&
    override.endMinute != null
      ? [{ startMinute: override.startMinute, endMinute: override.endMinute }]
      : ctx.rules
          .filter((r) => r.dayOfWeek === day.getDay())
          .map((r) => ({ startMinute: r.startMinute, endMinute: r.endMinute }));

  if (windows.length === 0) {
    return { ok: false, reason: "The tutor has no availability on this day." };
  }

  const startMin = startAt.getHours() * 60 + startAt.getMinutes();
  const endMin = endAt.getHours() * 60 + endAt.getMinutes();
  const inWindow = windows.some(
    (w) => startMin >= w.startMinute && endMin <= w.endMinute
  );
  if (!inWindow) {
    return { ok: false, reason: "The selected time is outside the tutor's availability." };
  }

  // Existing bookings that would conflict (optionally excluding the booking
  // currently being rescheduled).
  const occupied = buffered(
    await db.booking.findMany({
      where: {
        tutorId,
        id: excludeBookingId ? { not: excludeBookingId } : undefined,
        status: { in: BLOCKING_STATUSES },
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
      select: { startAt: true, endAt: true },
    }),
    ctx.tutor.bufferMinutes || 0
  );

  if (overlaps(startAt, endAt, occupied)) {
    return { ok: false, reason: "This time slot has just been booked." };
  }

  return { ok: true };
}

/** Count of available slots per day — used to render calendar availability. */
export async function getAvailabilitySummary(
  tutorId: string,
  from: Date,
  to: Date
): Promise<Record<string, number>> {
  const slots = await getAvailableSlots({ tutorId, from, to });
  const summary: Record<string, number> = {};
  for (const slot of slots) {
    const key = dateKey(slot.startAt);
    summary[key] = (summary[key] ?? 0) + 1;
  }
  return summary;
}

/** Human-friendly "next available" label for tutor cards. */
export async function nextAvailableLabel(tutorId: string): Promise<string | null> {
  const from = startOfDay(new Date());
  const to = addDays(from, 14);
  const summary = await getAvailabilitySummary(tutorId, from, to);
  const days = Object.keys(summary)
    .filter((k) => (summary[k] ?? 0) > 0)
    .sort();
  for (const key of days) {
    const d = new Date(`${key}T00:00:00`);
    if (isSameDay(d, from)) return "Available today";
    if (isSameDay(d, addDays(from, 1))) return "Available tomorrow";
    return `Next available ${format(d, "EEE d MMM")}`;
  }
  return null;
}
