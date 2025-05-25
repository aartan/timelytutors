import { db } from "../db";
import type { User } from "@prisma/client";
import { notify } from "./notifications";

/** Tutors record progress for the learners they teach. */
export async function addProgressRecord(input: {
  tutor: User;
  childId?: string;
  studentId?: string;
  subjectId: string;
  title: string;
  notes?: string;
  rating?: number;
}) {
  const { tutor, childId, studentId, subjectId, title, notes, rating } = input;
  if (!childId && !studentId) throw new Error("A learner is required.");
  if (rating != null && (rating < 1 || rating > 5)) throw new Error("Invalid rating.");

  const tutorProfile = await db.tutorProfile.findUnique({
    where: { userId: tutor.id },
    select: { id: true },
  });
  if (!tutorProfile) throw new Error("Tutor profile not found.");

  // The tutor must have a booking relationship with this learner.
  const relationship = await db.booking.findFirst({
    where: {
      tutorId: tutorProfile.id,
      ...(childId ? { childId } : { studentId }),
    },
    select: { id: true },
  });
  if (!relationship) throw new Error("You haven't taught this learner yet.");

  const record = await db.progressRecord.create({
    data: {
      tutorId: tutorProfile.id,
      childId: childId ?? null,
      studentId: studentId ?? null,
      subjectId,
      title,
      notes: notes ?? null,
      rating: rating ?? null,
    },
  });

  // Notify the learner's account holder.
  let ownerId: string | null = null;
  if (childId) {
    const child = await db.childProfile.findUnique({
      where: { id: childId },
      include: { parent: { include: { user: { select: { id: true } } } } },
    });
    ownerId = child?.parent.user.id ?? null;
  } else {
    ownerId = studentId ?? null;
  }
  if (ownerId) {
    await notify({
      userId: ownerId,
      type: "SYSTEM",
      title: "Progress update",
      body: `${tutor.name ?? "Your tutor"} added a progress note: ${title}`,
      href: "/progress",
    });
  }

  return record;
}

export async function listProgressForStudent(userId: string, childId?: string) {
  return db.progressRecord.findMany({
    where: childId ? { childId } : { studentId: userId },
    include: {
      subject: true,
      tutor: { include: { user: { select: { name: true, image: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}
