import { describe, it, expect, beforeAll } from "vitest";
import { addWeeks } from "date-fns";
import { db } from "@/lib/db";
import { createBookings, cancelBooking, BookingError } from "@/lib/services/bookings";
import type { User } from "@prisma/client";

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("booking lifecycle (integration)", () => {
  let lily: User;
  let emma: { id: string; userId: string };
  let mathsId: string;
  let aLevelId: string;
  let firstSlot: { startAt: Date; endAt: Date };

  beforeAll(async () => {
    lily = (await db.user.findUnique({ where: { email: "lily.chen@timelytutors.test" } }))!;
    const tutor = await db.tutorProfile.findUnique({
      where: { slug: "emma-hartley" },
      include: {
        subjects: {
          include: { subject: true, levels: { include: { educationLevel: true } } },
        },
      },
    });
    emma = { id: tutor!.id, userId: tutor!.userId };
    const ts = tutor!.subjects.find((s) => s.subject.name === "Mathematics")!;
    mathsId = ts.subjectId;
    aLevelId = ts.levels.find((l) => l.educationLevel.name === "A-Level")!.educationLevelId;

    // Emma teaches Mondays 16:00–20:00 (UTC startMinute 960-1200).
    // Pick the first genuinely free slot from the engine.
    const { getAvailableSlots } = await import("@/lib/services/availability");
    const slots = await getAvailableSlots({
      tutorId: tutor!.id,
      from: new Date(),
      to: addWeeks(new Date(), 2),
      duration: 60,
    });
    if (slots.length === 0) throw new Error("No free slots in seed data");
    firstSlot = { startAt: slots[0].startAt, endAt: slots[0].endAt };
  });

  it("creates a paid booking and confirms it without approval", async () => {
    const result = await createBookings(lily, {
      tutorId: emma.id,
      subjectId: mathsId,
      levelId: aLevelId,
      mode: "ONLINE",
      startAt: firstSlot.startAt,
      endAt: firstSlot.endAt,
      recurringWeeks: 1,
    });

    expect(result.provider).toBe("sandbox");
    const booking = await db.booking.findFirst({
      where: { id: { in: (result as { bookings: { id: string }[] }).bookings.map((b) => b.id) } },
      include: { payment: true },
    });
    expect(booking).toBeTruthy();
    expect(booking!.status).toBe("CONFIRMED");
    expect(booking!.payment!.status).toBe("PAID");
    expect(Number(booking!.price)).toBe(45);
    // Fee split: 15% commission on £45 → £6.75 platform, £38.25 tutor net.
    // Regression guard for the pence/pound conversion bug.
    expect(Number(booking!.payment!.platformFee)).toBeCloseTo(6.75, 2);
    expect(Number(booking!.payment!.tutorNet)).toBeCloseTo(38.25, 2);
    expect(
      Number(booking!.payment!.platformFee) + Number(booking!.payment!.tutorNet)
    ).toBeCloseTo(45, 2);
  });

  it("prevents double-booking the same slot", async () => {
    await expect(
      createBookings(lily, {
        tutorId: emma.id,
        subjectId: mathsId,
        levelId: aLevelId,
        mode: "ONLINE",
        startAt: firstSlot.startAt,
        endAt: firstSlot.endAt,
        recurringWeeks: 1,
      })
    ).rejects.toThrow(BookingError);
  });

  it("cancels with a full refund more than 24 hours ahead", async () => {
    const booking = await db.booking.findFirst({
      where: { tutorId: emma.id, studentId: lily.id, status: "CONFIRMED", startAt: { gte: new Date() } },
      include: { payment: true },
      orderBy: { createdAt: "desc" },
    });

    const { refundedPence } = await cancelBooking({
      user: lily,
      bookingId: booking!.id,
      reason: "Test cancellation",
    });

    expect(refundedPence).toBe(4500);
    const updated = await db.booking.findUnique({
      where: { id: booking!.id },
      include: { payment: true },
    });
    expect(updated!.status).toBe("CANCELLED");
    expect(updated!.payment!.status).toBe("REFUNDED");
    expect(Number(updated!.payment!.refundedAmount)).toBe(45);
  });

  it("splits fees correctly across a recurring series", async () => {
    // 2-week series: £90 total; each payment row must be £45 gross with
    // £6.75 platform fee and £38.25 net (15% commission).
    const result = await createBookings(lily, {
      tutorId: emma.id,
      subjectId: mathsId,
      levelId: aLevelId,
      mode: "ONLINE",
      startAt: firstSlot.startAt,
      endAt: firstSlot.endAt,
      recurringWeeks: 2,
    });

    const bookings = await db.booking.findMany({
      where: {
        id: { in: (result as { bookings: { id: string }[] }).bookings.map((b) => b.id) },
      },
      include: { payment: true },
      orderBy: { startAt: "asc" },
    });
    expect(bookings.length).toBe(2);
    for (const b of bookings) {
      expect(Number(b.price)).toBe(45);
      expect(Number(b.payment!.platformFee)).toBeCloseTo(6.75, 2);
      expect(Number(b.payment!.tutorNet)).toBeCloseTo(38.25, 2);
    }

    // Clean up the series so the slot frees again.
    for (const b of bookings) {
      await cancelBooking({ user: lily, bookingId: b.id, reason: "Test cleanup" });
    }
  });

  it("rejects bookings by unverified tutors", async () => {
    const oliver = await db.tutorProfile.findUnique({
      where: { slug: "oliver-bennett" },
      include: { subjects: true },
    });
    const subjectId = oliver!.subjects[0].subjectId;

    await expect(
      createBookings(lily, {
        tutorId: oliver!.id,
        subjectId,
        mode: "ONLINE",
        startAt: addWeeks(firstSlot.startAt, 2),
        endAt: new Date(addWeeks(firstSlot.startAt, 2).getTime() + 3_600_000),
        recurringWeeks: 1,
      })
    ).rejects.toThrow("isn't accepting bookings");
  });
});
