"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/services/storage";
import { studentProfileSchema, zodErrorMessage } from "@/lib/validations";

export async function updateStudentProfileAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const parsed = studentProfileSchema.safeParse({
    name: formData.get("name"),
    headline: formData.get("headline") || "",
    bio: formData.get("bio") || "",
    learningGoals: formData.get("learningGoals") || "",
    city: formData.get("city") || "",
  });
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };

  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: { name: parsed.data.name },
    }),
    db.studentProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        headline: parsed.data.headline || null,
        bio: parsed.data.bio || null,
        learningGoals: parsed.data.learningGoals || null,
        city: parsed.data.city || null,
      },
      update: {
        headline: parsed.data.headline || null,
        bio: parsed.data.bio || null,
        learningGoals: parsed.data.learningGoals || null,
        city: parsed.data.city || null,
      },
    }),
  ]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateNameAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { ok: false, error: "Please enter your name." };
  await db.user.update({ where: { id: user.id }, data: { name } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateNotificationPrefsAction(formData: FormData): Promise<{ ok: boolean }> {
  const user = await requireUser();
  const emailUpdates = formData.get("emailUpdates") === "on";

  if (user.role === "TUTOR") {
    await db.tutorProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, slug: `tutor-${user.id}`, hourlyRate: 30, emailUpdates },
      update: { emailUpdates },
    });
  } else if (user.role === "PARENT") {
    await db.parentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, emailUpdates },
      update: { emailUpdates },
    });
  } else {
    await db.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, emailUpdates },
      update: { emailUpdates },
    });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateAvatarAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose an image first." };
  }
  try {
    const stored = await saveUpload(file, {
      allowedMime: new Set(["image/jpeg", "image/png", "image/webp"]),
    });
    await db.user.update({
      where: { id: user.id },
      data: { image: `/api/files/${stored.fileKey}` },
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Upload failed." };
  }
}
