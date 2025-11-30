import { addWeeks, addMinutes, format } from "date-fns";
import { db } from "../db";
import { stripeConfigured } from "../env";
import type { Prisma, User } from "@prisma/client";
import { BOOKER_ROLES } from "../permissions";
import { getCommissionRate, splitFee } from "./settings";
import { notify } from "./notifications";
import { logAudit } from "./audit";
import { createPaymentIntent, markPaymentsPaidSandbox, refundPayment } from "./payments";

export interface CreateBookingInput {
  tutorId: string;
  subjectId: string;
  levelId?: string;
  mode: "ONLINE" | "IN_PERSON";
  startAt: Date;
  endAt: Date;
  childId?: string;
  notes?: string;
  recurringWeeks?: number; // 1 = one-off, up to 8
}

export class BookingError extends Error {}

/** Row-level lock on the tutor so concurrent bookings serialise. */
async function lockTutor(tx: Prisma.TransactionClient, tutorId: string) {
  await tx.$executeRaw`SELECT id FROM "TutorProfile" WHERE id = ${tutorId} FOR UPDATE`;
}

/** In-tx conflict check: does any non-terminal booking overlap this window? */
async function hasConflictInTx(
  tx: Prisma.TransactionClient,
  tutorId: string,
  startAt: Date,
  endAt: Date,
  bufferMinutes: number,
  excludeId?: string
): Promise<boolean> {
  const existing = await tx.booking.findMany({
    where: {
      tutorId,
      id: excludeId ? { not: excludeId } : undefined,
      status: { in: ["PENDING", "CONFIRMED"] },
      startAt: { lt: addMinutes(endAt, bufferMinutes) },
      endAt: { gt: addMinutes(startAt, -bufferMinutes) },
    },
    select: { id: true },
  });
  return existing.length > 0;
}

/**
 * Create one-off or recurring bookings.
 *
 * Returns either a Stripe client secret (pay now) or a sandbox-completed
 * result. Double-booking is prevented by locking the tutor row and
 * re-checking conflicts inside the transaction.
 */
export async function createBookings(
  user: User,
  input: CreateBookingInput
): Promise<
  | { provider: "sandbox"; bookings: { id: string }[] }
  | { provider: "stripe"; clientSecret: string; bookingIds: string[] }
> {
  if (!BOOKER_ROLES.includes(user.role)) {
    throw new BookingError("Your account can't book lessons.");
  }
  const weeks = Math.min(Math.max(Math.trunc(input.recurringWeeks ?? 1), 1), 8);
  const durationMinutes = Math.round(
    (input.endAt.getTime() - input.startAt.getTime()) / 60000
  );
  if (durationMinutes < 15 || durationMinutes > 480) {
    throw new BookingError("Invalid lesson duration.");
  }

  const tutor = await db.tutorProfile.findUnique({
    where: { id: input.tutorId },
    include: { user: { select: { name: true, suspended: true } } },
  });
  if (!tutor || tutor.user.suspended) throw new BookingError("Tutor not found.");
  if (tutor.verificationStatus !== "VERIFIED") {
    throw new BookingError("This tutor isn't accepting bookings yet.");
  }

  const subject = await db.subject.findUnique({ where: { id: input.subjectId } });
  if (!subject) throw new BookingError("Subject not found.");

  const tutorSubject = await db.tutorSubject.findUnique({
    where: { tutorId_subjectId: { tutorId: tutor.id, subjectId: subject.id } },
    include: { levels: true },
  });
  if (!tutorSubject) {
    throw new BookingError(`${tutor.user.name ?? "This tutor"} doesn't teach ${subject.name}.`);
  }
  if (
    input.levelId &&
    !tutorSubject.levels.some((l) => l.educationLevelId === input.levelId)
  ) {
    throw new BookingError("This tutor doesn't teach that level.");
  }

  if (input.mode === "IN_PERSON" && !tutor.teachesInPerson) {
    throw new BookingError("This tutor doesn't offer in-person lessons.");
  }
  if (input.mode === "ONLINE" && !tutor.teachesOnline) {
    throw new BookingError("This tutor doesn't offer online lessons.");
  }

  // Parent booking for a child must own that child.
  if (input.childId) {
    const child = await db.childProfile.findFirst({
      where: { id: input.childId, parent: { userId: user.id } },
    });
    if (!child) throw new BookingError("Child profile not found.");
  }

  const durations: number[] = Array.isArray(tutor.lessonDurations)
    ? (tutor.lessonDurations as number[])
    : [60];
  if (!durations.includes(durationMinutes)) {
    throw new BookingError(`This tutor doesn't offer ${durationMinutes}-minute lessons.`);
  }

  const commission = await getCommissionRate();
  const hourlyRate = Number(tutorSubject.rateOverride ?? tutor.hourlyRate);
  const pricePerLesson =
    Math.round(((hourlyRate * durationMinutes) / 60) * 100) / 100;
  const grossPence = Math.round(pricePerLesson * 100);

  const occurrences: Date[] = [];
  for (let i = 0; i < weeks; i++) occurrences.push(addWeeks(input.startAt, i));

  const now = new Date();
  const recurrenceGroupId = `rec_${crypto.randomUUID()}`;

  const result = await db.$transaction(async (tx) => {
    await lockTutor(tx, tutor.id);

    for (const startAt of occurrences) {
      const endAt = addMinutes(startAt, durationMinutes);
      const buffer = tutor.bufferMinutes ?? 0;

      if (startAt < addMinutes(now, (tutor.noticeHours ?? 0) * 60)) {
        throw new BookingError("The selected time is within the tutor's booking notice period.");
      }
      if (startAt > addWeeks(now, 9)) {
        throw new BookingError("You can only book up to 9 weeks ahead.");
      }
      if (await hasConflictInTx(tx, tutor.id, startAt, endAt, buffer)) {
        throw new BookingError("That time slot was just taken — please choose another time.");
      }

      // Window check: an override or weekly rule must cover the occurrence.
      const day = new Date(startAt);
      const dayStart = new Date(day);
      dayStart.setHours(0, 0, 0, 0);
      const override = await tx.tutorAvailabilityOverride.findFirst({
        where: { tutorId: tutor.id, date: dayStart },
      });
      const rules = await tx.tutorAvailability.findMany({
        where: { tutorId: tutor.id, dayOfWeek: day.getDay() },
      });
      const windows =
        override?.type === "AVAILABLE" &&
        override.startMinute != null &&
        override.endMinute != null
          ? [{ startMinute: override.startMinute, endMinute: override.endMinute }]
          : rules.map((r) => ({ startMinute: r.startMinute, endMinute: r.endMinute }));
      const startMin = startAt.getHours() * 60 + startAt.getMinutes();
      const endMin = endAt.getHours() * 60 + endAt.getMinutes();
      if (!windows.some((w) => startMin >= w.startMinute && endMin <= w.endMinute)) {
        throw new BookingError("The tutor isn't available at that time.");
      }
    }

    const feeSplit = splitFee(grossPence * weeks, commission);

    const created = await tx.booking.createManyAndReturn({
      data: occurrences.map((startAt) => ({
        tutorId: tutor.id,
        studentId: user.id,
        childId: input.childId ?? null,
        subjectId: subject.id,
        levelId: input.levelId ?? null,
        mode: input.mode,
        startAt,
        endAt: addMinutes(startAt, durationMinutes),
        durationMinutes,
        status: "PENDING",
        price: pricePerLesson,
        currency: "GBP",
        notes: input.notes ?? null,
        recurrenceGroupId: weeks > 1 ? recurrenceGroupId : null,
        expiresAt: addMinutes(now, 45),
      })),
    });

    // One payment row per lesson; a series is paid in a single charge which
    // settles every row together (see payments.ts).
    for (const booking of created) {
      await tx.payment.create({
        data: {
          bookingId: booking.id,
          payerId: user.id,
          amount: pricePerLesson,
          currency: "GBP",
          // feeSplit values are in pence; store pounds to 2 decimal places.
          platformFee: Math.round(feeSplit.platformFee / weeks) / 100,
          tutorNet: Math.round(feeSplit.tutorNet / weeks) / 100,
          provider: "stripe",
          status: "PENDING",
        },
      });
    }

    // A conversation per booking keeps threads focused.
    const tutorName = tutor.user.name ?? "your tutor";
    for (const booking of created) {
      const conversation = await tx.conversation.create({
        data: {
          bookingId: booking.id,
          title: `${subject.name} with ${tutorName} · ${format(booking.startAt, "d MMM")}`,
        },
      });
      await tx.conversationParticipant.createMany({
        data: [
          { conversationId: conversation.id, userId: user.id },
          { conversationId: conversation.id, userId: tutor.userId },
        ],
      });
    }

    return { created, feeSplit };
  });

  // Sandbox provider (Stripe not configured): settle immediately.
  if (!stripeConfigured) {
    await markPaymentsPaidSandbox(result.created.map((b) => b.id));
    return { provider: "sandbox", bookings: result.created.map((b) => ({ id: b.id })) };
  }

  const paymentRows = await db.payment.findMany({
    where: { bookingId: { in: result.created.map((b) => b.id) } },
  });

  const clientSecret = await createPaymentIntent({
    bookingIds: result.created.map((b) => b.id),
    paymentIds: paymentRows.map((p) => p.id),
    amountPence: result.feeSplit.amount,
    payerEmail: user.email,
  });

  return {
    provider: "stripe",
    clientSecret,
    bookingIds: result.created.map((b) => b.id),
  };
}

/** Percentage refunded under the cancellation policy. */
export function refundFraction(
  hoursBeforeStart: number,
  cancelledByTutorOrAdmin: boolean
): number {
  if (cancelledByTutorOrAdmin) return 1;
  if (hoursBeforeStart >= 24) return 1;
  if (hoursBeforeStart >= 2) return 0.5;
  return 0;
}

export async function cancelBooking(input: {
  user: User;
  bookingId: string;
  reason?: string;
  adminOverride?: boolean;
}): Promise<{ refundedPence: number }> {
  const { user, bookingId, reason, adminOverride } = input;
  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      payment: true,
      tutor: { include: { user: { select: { name: true } } } },
      student: { select: { name: true } },
    },
  });
  if (!booking) throw new BookingError("Booking not found.");

  const isTutor = user.role === "TUTOR" && booking.tutor.userId === user.id;
  const isStudent = booking.studentId === user.id;
  const isAdmin = user.role === "ADMIN" && adminOverride === true;
  if (!isTutor && !isStudent && !isAdmin) {
    throw new BookingError("You can't cancel this booking.");
  }
  if (["CANCELLED", "DECLINED", "COMPLETED"].includes(booking.status)) {
    throw new BookingError("This booking can no longer be cancelled.");
  }
  if (isStudent && booking.startAt <= new Date()) {
    throw new BookingError(
      "A lesson that has already started can't be cancelled — contact support."
    );
  }

  const hoursBefore = (booking.startAt.getTime() - Date.now()) / 3_600_000;
  const fraction = refundFraction(hoursBefore, isTutor || isAdmin);
  const refundedPence = Math.round(
    (booking.payment?.status === "PAID" ? Number(booking.payment.amount) * 100 : 0) *
      fraction
  );

  await db.$transaction(async (tx) => {
    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: "CANCELLED",
        cancelledById: user.id,
        cancelledReason: reason ?? (isAdmin ? "Cancelled by support" : undefined),
        cancelledAt: new Date(),
        expiresAt: null,
      },
    });
    if (booking.payment && refundedPence > 0) {
      await refundPayment(
        booking.payment,
        refundedPence,
        reason ?? "Booking cancelled"
      );
    }
  });

  const otherName = isTutor ? booking.student.name : booking.tutor.user.name;
  const otherUserId = isTutor ? booking.studentId : booking.tutor.userId;
  await notify([
    {
      userId: otherUserId,
      type: "BOOKING",
      title: "Lesson cancelled",
      body: `${otherName ?? "A lesson"} on ${format(booking.startAt, "EEE d MMM, HH:mm")} was cancelled.${refundedPence > 0 ? " A refund has been issued." : ""}`,
      href: isTutor ? "/student/bookings" : "/tutor/bookings",
    },
    {
      userId: user.id,
      type: "BOOKING",
      title: "Lesson cancelled",
      body: `You cancelled the lesson on ${format(booking.startAt, "EEE d MMM, HH:mm")}.`,
      href: isTutor ? "/tutor/bookings" : "/student/bookings",
    },
  ]);

  await logAudit({
    actorId: user.id,
    action: "booking.cancel",
    entity: "Booking",
    entityId: bookingId,
    metadata: { reason: reason ?? null, refundedPence },
  });

  return { refundedPence };
}

/** Tutor accepts or declines a pending booking request. */
export async function tutorRespond(input: {
  user: User;
  bookingId: string;
  accept: boolean;
  reason?: string;
}) {
  const { user, bookingId, accept, reason } = input;
  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      payment: true,
      tutor: { select: { userId: true, user: { select: { name: true } } } },
      student: { select: { name: true } },
      subject: { select: { name: true } },
    },
  });
  if (!booking) throw new BookingError("Booking not found.");
  if (booking.tutor.userId !== user.id) throw new BookingError("Not your booking.");
  if (booking.status !== "PENDING") throw new BookingError("Booking is not pending.");

  if (accept) {
    await db.booking.update({
      where: { id: bookingId },
      data: { status: "CONFIRMED", expiresAt: null },
    });
    await notify([
      {
        userId: booking.studentId,
        type: "BOOKING",
        title: "Booking confirmed",
        body: `${booking.tutor.user.name ?? "Your tutor"} confirmed your ${booking.subject.name} lesson on ${format(booking.startAt, "EEE d MMM, HH:mm")}.`,
        href: "/student/bookings",
      },
      {
        userId: user.id,
        type: "BOOKING",
        title: "Booking confirmed",
        body: `You confirmed the ${booking.subject.name} lesson with ${booking.student.name ?? "a student"}.`,
        href: "/tutor/bookings",
      },
    ]);
    await logAudit({
      actorId: user.id,
      action: "booking.accept",
      entity: "Booking",
      entityId: bookingId,
    });
  } else {
    await db.booking.update({
      where: { id: bookingId },
      data: {
        status: "DECLINED",
        cancelledById: user.id,
        cancelledReason: reason,
        cancelledAt: new Date(),
        expiresAt: null,
      },
    });
    if (booking.payment?.status === "PAID") {
      await refundPayment(
        booking.payment,
        Math.round(Number(booking.payment.amount) * 100),
        reason ?? "Request declined"
      );
    }
    await notify({
      userId: booking.studentId,
      type: "BOOKING",
      title: "Booking declined",
      body: `${booking.tutor.user.name ?? "Your tutor"} couldn't take the ${booking.subject.name} lesson on ${format(booking.startAt, "EEE d MMM, HH:mm")}. Any payment was refunded.`,
      href: "/student/bookings",
    });
    await logAudit({
      actorId: user.id,
      action: "booking.decline",
      entity: "Booking",
      entityId: bookingId,
      metadata: { reason: reason ?? null },
    });
  }
}

/** Tutor marks a lesson as completed. */
export async function completeBooking(user: User, bookingId: string) {
  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: { tutor: { select: { userId: true } } },
  });
  if (!booking) throw new BookingError("Booking not found.");
  if (booking.tutor.userId !== user.id) throw new BookingError("Not your booking.");
  if (booking.status !== "CONFIRMED") {
    throw new BookingError("Only confirmed bookings can be completed.");
  }

  await db.booking.update({ where: { id: bookingId }, data: { status: "COMPLETED" } });
  await notify({
    userId: booking.studentId,
    type: "BOOKING",
    title: "Lesson completed",
    body: `Your lesson on ${format(booking.startAt, "EEE d MMM, HH:mm")} is marked complete. How did it go?`,
    href: "/student/bookings",
  });
}

/** Reschedule to a new free slot. */
export async function rescheduleBooking(input: {
  user: User;
  bookingId: string;
  startAt: Date;
  endAt: Date;
}) {
  const { user, bookingId, startAt, endAt } = input;
  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      tutor: { select: { userId: true } },
      student: { select: { name: true } },
      subject: { select: { name: true } },
    },
  });
  if (!booking) throw new BookingError("Booking not found.");
  const isTutor = user.role === "TUTOR" && booking.tutor.userId === user.id;
  const isStudent = booking.studentId === user.id;
  if (!isTutor && !isStudent) throw new BookingError("Not your booking.");
  if (!["CONFIRMED", "PENDING"].includes(booking.status)) {
    throw new BookingError("This booking can't be rescheduled.");
  }
  if (booking.startAt < new Date(Date.now() + 2 * 3_600_000)) {
    throw new BookingError(
      "Lessons can only be rescheduled up to 2 hours before they start."
    );
  }

  const duration = Math.round((endAt.getTime() - startAt.getTime()) / 60000);
  if (duration !== booking.durationMinutes) {
    throw new BookingError("Rescheduling can't change the lesson duration.");
  }

  const { slotIsAvailable } = await import("./availability");
  const check = await slotIsAvailable({
    tutorId: booking.tutorId,
    startAt,
    endAt,
    excludeBookingId: booking.id,
  });
  if (!check.ok) throw new BookingError(check.reason ?? "Time not available.");

  await db.booking.update({ where: { id: bookingId }, data: { startAt, endAt } });

  await notify([
    {
      userId: isTutor ? booking.studentId : booking.tutor.userId,
      type: "BOOKING",
      title: "Lesson rescheduled",
      body: `The ${booking.subject.name} lesson moved to ${format(startAt, "EEE d MMM, HH:mm")}.`,
      href: isTutor ? "/student/bookings" : "/tutor/bookings",
    },
    {
      userId: user.id,
      type: "BOOKING",
      title: "Lesson rescheduled",
      body: `The lesson is now on ${format(startAt, "EEE d MMM, HH:mm")}.`,
      href: isTutor ? "/tutor/bookings" : "/student/bookings",
    },
  ]);
  await logAudit({
    actorId: user.id,
    action: "booking.reschedule",
    entity: "Booking",
    entityId: bookingId,
    metadata: { from: booking.startAt.toISOString(), to: startAt.toISOString() },
  });
}
