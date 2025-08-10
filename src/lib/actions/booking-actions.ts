"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import {
  cancelBooking,
  completeBooking,
  createBookings,
  rescheduleBooking,
  tutorRespond,
  BookingError,
} from "@/lib/services/bookings";
import { createReview } from "@/lib/services/reviews";
import { addProgressRecord } from "@/lib/services/progress";
import { db } from "@/lib/db";
import {
  cancelBookingSchema,
  createBookingSchema,
  progressRecordSchema,
  rescheduleBookingSchema,
  respondBookingSchema,
  reviewSchema,
  zodErrorMessage,
} from "@/lib/validations";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface BookActionResult extends ActionResult {
  provider?: "sandbox" | "stripe";
  clientSecret?: string;
  bookingIds?: string[];
}

export async function bookAction(formData: FormData): Promise<BookActionResult> {
  const user = await requireUser();

  const parsed = createBookingSchema.safeParse({
    tutorId: formData.get("tutorId"),
    subjectId: formData.get("subjectId"),
    levelId: formData.get("levelId") || null,
    mode: formData.get("mode"),
    startAt: formData.get("startAt"),
    endAt: formData.get("endAt"),
    childId: formData.get("childId") || null,
    notes: formData.get("notes") || "",
    recurringWeeks: formData.get("recurringWeeks") ?? 1,
  });
  if (!parsed.success) {
    return { ok: false, error: zodErrorMessage(parsed.error) };
  }

  try {
    const result = await createBookings(user, {
      tutorId: parsed.data.tutorId,
      subjectId: parsed.data.subjectId,
      levelId: parsed.data.levelId ?? undefined,
      mode: parsed.data.mode,
      startAt: new Date(parsed.data.startAt),
      endAt: new Date(parsed.data.endAt),
      childId: parsed.data.childId ?? undefined,
      notes: parsed.data.notes || undefined,
      recurringWeeks: parsed.data.recurringWeeks,
    });

    if (result.provider === "stripe") {
      return {
        ok: true,
        provider: "stripe",
        clientSecret: result.clientSecret,
        bookingIds: result.bookingIds,
      };
    }
    return {
      ok: true,
      provider: "sandbox",
      bookingIds: result.bookings.map((b) => b.id),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof BookingError
          ? err.message
          : "Couldn't create the booking. Please try again.",
    };
  }
}

export async function cancelBookingAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = cancelBookingSchema.safeParse({
    bookingId: formData.get("bookingId"),
    reason: formData.get("reason") || "",
  });
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };
  try {
    const { refundedPence } = await cancelBooking({
      user,
      bookingId: parsed.data.bookingId,
      reason: parsed.data.reason || undefined,
    });
    revalidatePath("/", "layout");
    return {
      ok: true,
      error:
        refundedPence > 0
          ? `Refund of £${(refundedPence / 100).toFixed(2)} issued.`
          : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof BookingError ? err.message : "Couldn't cancel the booking.",
    };
  }
}

export async function respondBookingAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = respondBookingSchema.safeParse({
    bookingId: formData.get("bookingId"),
    accept: formData.get("accept") === "true",
    reason: formData.get("reason") || "",
  });
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };
  try {
    await tutorRespond({
      user,
      bookingId: parsed.data.bookingId,
      accept: parsed.data.accept,
      reason: parsed.data.reason || undefined,
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof BookingError ? err.message : "Couldn't update the booking.",
    };
  }
}

export async function completeBookingAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const bookingId = String(formData.get("bookingId") ?? "");
  try {
    await completeBooking(user, bookingId);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof BookingError ? err.message : "Couldn't complete the booking.",
    };
  }
}

export async function rescheduleBookingAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = rescheduleBookingSchema.safeParse({
    bookingId: formData.get("bookingId"),
    startAt: formData.get("startAt"),
    endAt: formData.get("endAt"),
  });
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };
  try {
    await rescheduleBooking({
      user,
      bookingId: parsed.data.bookingId,
      startAt: new Date(parsed.data.startAt),
      endAt: new Date(parsed.data.endAt),
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof BookingError ? err.message : "Couldn't reschedule.",
    };
  }
}

export async function reviewAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = reviewSchema.safeParse({
    bookingId: formData.get("bookingId"),
    rating: formData.get("rating"),
    content: formData.get("content") || "",
  });
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };
  try {
    await createReview({
      author: user,
      bookingId: parsed.data.bookingId,
      rating: parsed.data.rating,
      content: parsed.data.content || undefined,
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Couldn't save the review.",
    };
  }
}

export async function saveLessonNoteAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const bookingId = String(formData.get("bookingId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!bookingId || body.length < 2) return { ok: false, error: "Note is too short." };

  const tutorProfile = await db.tutorProfile.findUnique({ where: { userId: user.id } });
  if (!tutorProfile) return { ok: false, error: "Tutor profile not found." };

  const booking = await db.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.tutorId !== tutorProfile.id) {
    return { ok: false, error: "Not your booking." };
  }

  await db.lessonNote.upsert({
    where: { bookingId },
    create: { bookingId, tutorId: tutorProfile.id, body },
    update: { body },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addProgressAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = progressRecordSchema.safeParse({
    childId: formData.get("childId") || null,
    studentId: formData.get("studentId") || null,
    subjectId: formData.get("subjectId"),
    title: formData.get("title"),
    notes: formData.get("notes") || "",
    rating: formData.get("rating") || null,
  });
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };
  try {
    await addProgressRecord({
      tutor: user,
      childId: parsed.data.childId ?? undefined,
      studentId: parsed.data.studentId ?? undefined,
      subjectId: parsed.data.subjectId,
      title: parsed.data.title,
      notes: parsed.data.notes || undefined,
      rating: parsed.data.rating ?? undefined,
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Couldn't save the progress note.",
    };
  }
}
