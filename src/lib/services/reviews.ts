import { db } from "../db";
import type { User } from "@prisma/client";
import { notify } from "./notifications";

/** A student (or parent) reviews a completed lesson's tutor. */
export async function createReview(input: {
  author: User;
  bookingId: string;
  rating: number;
  content?: string;
}) {
  const { author, bookingId, rating, content } = input;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Rating must be between 1 and 5.");
  }

  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: { review: true, tutor: { include: { user: { select: { name: true } } } } },
  });
  if (!booking) throw new Error("Booking not found.");
  if (booking.studentId !== author.id) throw new Error("Not your booking.");
  if (booking.status !== "COMPLETED") {
    throw new Error("You can only review completed lessons.");
  }
  if (booking.review) throw new Error("You've already reviewed this lesson.");

  const review = await db.review.create({
    data: {
      bookingId,
      tutorId: booking.tutorId,
      authorId: author.id,
      rating,
      content: content ?? null,
    },
  });

  await notify({
    userId: booking.tutor.userId,
    type: "REVIEW",
    title: "New review",
    body: `${author.name ?? "A student"} left you a ${rating}-star review.`,
    href: "/tutor",
  });

  return review;
}

export async function tutorRating(tutorId: string): Promise<{ average: number; count: number }> {
  const agg = await db.review.aggregate({
    where: { tutorId },
    _avg: { rating: true },
    _count: { id: true },
  });
  return {
    average: agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : 0,
    count: agg._count.id,
  };
}
