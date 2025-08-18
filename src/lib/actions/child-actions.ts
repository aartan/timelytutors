"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { db } from "@/lib/db";
import { childProfileSchema, zodErrorMessage } from "@/lib/validations";

export async function upsertChildAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("PARENT");
  const childId = formData.get("childId") ? String(formData.get("childId")) : null;

  const subjectIds = (formData.get("subjectIds") ? String(formData.get("subjectIds")) : "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const parsed = childProfileSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    dateOfBirth: formData.get("dateOfBirth") || null,
    educationLevelId: formData.get("educationLevelId") || null,
    subjectIds,
    notes: formData.get("notes") || "",
    photoConsent: formData.get("photoConsent") === "on",
    messagingEnabled: formData.get("messagingEnabled") === "on",
  });
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };

  const parent = await db.parentProfile.findUnique({ where: { userId: user.id } });
  if (!parent) return { ok: false, error: "Parent profile not found." };

  if (childId) {
    const child = await db.childProfile.findFirst({
      where: { id: childId, parentId: parent.id },
    });
    if (!child) return { ok: false, error: "Child profile not found." };

    await db.$transaction(async (tx) => {
      await tx.childProfile.update({
        where: { id: childId },
        data: {
          firstName: parsed.data.firstName,
          lastName: parsed.data.lastName,
          dateOfBirth: parsed.data.dateOfBirth ?? null,
          educationLevelId: parsed.data.educationLevelId ?? null,
          notes: parsed.data.notes || null,
          photoConsent: parsed.data.photoConsent,
          messagingEnabled: parsed.data.messagingEnabled,
        },
      });
      await tx.childSubject.deleteMany({ where: { childId } });
      if (parsed.data.subjectIds.length > 0) {
        await tx.childSubject.createMany({
          data: parsed.data.subjectIds.map((subjectId) => ({ childId, subjectId })),
        });
      }
    });
  } else {
    await db.$transaction(async (tx) => {
      const child = await tx.childProfile.create({
        data: {
          parentId: parent.id,
          firstName: parsed.data.firstName,
          lastName: parsed.data.lastName,
          dateOfBirth: parsed.data.dateOfBirth ?? null,
          educationLevelId: parsed.data.educationLevelId ?? null,
          notes: parsed.data.notes || null,
          photoConsent: parsed.data.photoConsent,
          messagingEnabled: parsed.data.messagingEnabled,
        },
      });
      if (parsed.data.subjectIds.length > 0) {
        await tx.childSubject.createMany({
          data: parsed.data.subjectIds.map((subjectId) => ({ childId: child.id, subjectId })),
        });
      }
    });
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteChildAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("PARENT");
  const childId = String(formData.get("childId") ?? "");
  const parent = await db.parentProfile.findUnique({ where: { userId: user.id } });
  if (!parent) return { ok: false, error: "Parent profile not found." };

  const child = await db.childProfile.findFirst({
    where: { id: childId, parentId: parent.id },
    include: { bookings: { where: { status: { in: ["PENDING", "CONFIRMED"] } } } },
  });
  if (!child) return { ok: false, error: "Child profile not found." };
  if (child.bookings.length > 0) {
    return { ok: false, error: "Cancel the child's upcoming lessons before removing their profile." };
  }

  await db.childProfile.delete({ where: { id: childId } });
  revalidatePath("/", "layout");
  return { ok: true };
}
