"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { db } from "@/lib/db";
import { notify } from "@/lib/services/notifications";
import { logAudit } from "@/lib/services/audit";
import { cancelBooking } from "@/lib/services/bookings";
import { processPayout } from "@/lib/services/payouts";
import { setSetting } from "@/lib/services/settings";

export async function setUserSuspendedAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireRole("ADMIN");
  const userId = String(formData.get("userId") ?? "");
  const suspend = formData.get("suspend") === "true";

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, error: "User not found." };
  if (target.id === admin.id) return { ok: false, error: "You can't suspend your own account." };

  await db.user.update({ where: { id: userId }, data: { suspended: suspend } });
  await logAudit({
    actorId: admin.id,
    action: suspend ? "user.suspend" : "user.unsuspend",
    entity: "User",
    entityId: userId,
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function verifyTutorAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireRole("ADMIN");
  const tutorId = String(formData.get("tutorId") ?? "");
  const approve = formData.get("approve") === "true";
  const reason = String(formData.get("reason") ?? "").trim();

  const tutor = await db.tutorProfile.findUnique({
    where: { id: tutorId },
    include: { user: { select: { name: true } } },
  });
  if (!tutor) return { ok: false, error: "Tutor not found." };
  if (tutor.verificationStatus !== "PENDING") {
    return { ok: false, error: "This application has already been reviewed." };
  }

  await db.tutorProfile.update({
    where: { id: tutorId },
    data: {
      verificationStatus: approve ? "VERIFIED" : "REJECTED",
      verifiedAt: approve ? new Date() : null,
    },
  });

  await notify({
    userId: tutor.userId,
    type: "VERIFICATION",
    title: approve ? "You're verified 🎉" : "Verification update",
    body: approve
      ? "Your profile is approved — students can now book lessons with you."
      : `We couldn't approve your profile this time. ${reason || "Please update your details and resubmit."}`,
    href: "/tutor/profile",
  });

  await logAudit({
    actorId: admin.id,
    action: approve ? "tutor.verify" : "tutor.reject",
    entity: "TutorProfile",
    entityId: tutorId,
    metadata: { reason: reason || null },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminCancelBookingAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireRole("ADMIN");
  const bookingId = String(formData.get("bookingId") ?? "");
  const reason = String(formData.get("reason") ?? "Cancelled by support").trim();
  try {
    await cancelBooking({ user: admin, bookingId, reason, adminOverride: true });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Couldn't cancel." };
  }
}

export async function processPayoutAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireRole("ADMIN");
  const payoutId = String(formData.get("payoutId") ?? "");
  const approve = formData.get("approve") === "true";
  const note = String(formData.get("note") ?? "").trim();
  try {
    await processPayout(admin, payoutId, { approve, note: note || undefined });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Couldn't process payout." };
  }
}

export async function addSubjectAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireRole("ADMIN");
  const name = String(formData.get("name") ?? "").trim();
  const icon = String(formData.get("icon") ?? "GraduationCap").trim();
  const color = String(formData.get("color") ?? "#4f46e5").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (name.length < 2) return { ok: false, error: "Subject name is required." };
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  const existing = await db.subject.findUnique({ where: { slug } });
  if (existing) return { ok: false, error: "That subject already exists." };

  const last = await db.subject.findFirst({ orderBy: { displayOrder: "desc" } });
  await db.subject.create({
    data: { name, slug, icon, color, description: description || null, displayOrder: (last?.displayOrder ?? 0) + 1 },
  });
  await logAudit({ actorId: admin.id, action: "subject.create", entity: "Subject", metadata: { name } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteSubjectAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("subjectId") ?? "");
  const usage = await db.tutorSubject.count({ where: { subjectId: id } });
  if (usage > 0) {
    return { ok: false, error: `${usage} tutor(s) teach this subject — remove it from their profiles first.` };
  }
  await db.subject.delete({ where: { id } });
  await logAudit({ actorId: admin.id, action: "subject.delete", entity: "Subject", entityId: id });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addLevelAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireRole("ADMIN");
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { ok: false, error: "Level name is required." };
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const existing = await db.educationLevel.findUnique({ where: { slug } });
  if (existing) return { ok: false, error: "That level already exists." };
  const last = await db.educationLevel.findFirst({ orderBy: { sortOrder: "desc" } });
  await db.educationLevel.create({ data: { name, slug, sortOrder: (last?.sortOrder ?? 0) + 1 } });
  await logAudit({ actorId: admin.id, action: "level.create", entity: "EducationLevel", metadata: { name } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteLevelAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("levelId") ?? "");
  const usage = await db.tutorSubjectLevel.count({ where: { educationLevelId: id } });
  if (usage > 0) return { ok: false, error: "Tutors use this level — remove it from their profiles first." };
  await db.educationLevel.delete({ where: { id } });
  await logAudit({ actorId: admin.id, action: "level.delete", entity: "EducationLevel", entityId: id });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setCommissionAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireRole("ADMIN");
  const raw = Number(formData.get("rate"));
  if (Number.isNaN(raw) || raw < 0 || raw >= 100) {
    return { ok: false, error: "Commission must be between 0 and 100 (%)." };
  }
  const rate = Math.round(raw) / 100;
  await setSetting("commissionRate", rate);
  await logAudit({ actorId: admin.id, action: "settings.commission", entity: "PlatformSetting", metadata: { rate } });
  revalidatePath("/", "layout");
  return { ok: true };
}
