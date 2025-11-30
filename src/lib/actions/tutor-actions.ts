"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { db } from "@/lib/db";
import { notify } from "@/lib/services/notifications";
import { saveUpload, deleteUpload } from "@/lib/services/storage";
import {
  overrideSchema,
  tutorProfileSchema,
  weeklyRuleSchema,
  zodErrorMessage,
} from "@/lib/validations";

export async function getTutorProfileId(userId: string) {
  const existing = await db.tutorProfile.findUnique({ where: { userId } });
  if (existing) return existing;

  // Create-on-demand so any profile tab can be saved in any order
  // (e.g. a new tutor saving Subjects before Details).
  const user = await db.user.findUnique({ where: { id: userId } });
  const nameSlug =
    (user?.name ?? user?.email ?? "tutor")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "tutor";
  return db.tutorProfile.create({
    data: {
      userId,
      slug: `${nameSlug}-${userId.slice(-6)}`,
      hourlyRate: 30,
      lessonDurations: [60],
    },
  });
}

function slugify(name: string, suffix: string): string {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${suffix}`;
}

export async function saveTutorProfileAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("TUTOR");

  const durationInputs = formData.getAll("lessonDurations").map(String);
  const languages = (formData.get("languages") ? String(formData.get("languages")) : "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const parsed = tutorProfileSchema.safeParse({
    name: formData.get("name"),
    headline: formData.get("headline") || "",
    bio: formData.get("bio") || "",
    teachingApproach: formData.get("teachingApproach") || "",
    experienceYears: formData.get("experienceYears") ?? 0,
    hourlyRate: formData.get("hourlyRate"),
    lessonDurations: durationInputs.length > 0 ? durationInputs : [60],
    bufferMinutes: formData.get("bufferMinutes") ?? 0,
    noticeHours: formData.get("noticeHours") ?? 24,
    maxAdvanceDays: formData.get("maxAdvanceDays") ?? 60,
    teachesOnline: formData.get("teachesOnline") === "on",
    teachesInPerson: formData.get("teachesInPerson") === "on",
    inPersonCity: formData.get("inPersonCity") || "",
    languages,
    requiresApproval: formData.get("requiresApproval") === "on",
  });
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };

  const data = parsed.data;

  // Ensure profile exists with a slug.
  const existing = await db.tutorProfile.findUnique({ where: { userId: user.id } });
  const slug = existing?.slug ?? slugify(data.name || user.email.split("@")[0] || "tutor", user.id.slice(-6));

  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { name: data.name } }),
    db.tutorProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        slug,
        headline: data.headline || null,
        bio: data.bio || null,
        teachingApproach: data.teachingApproach || null,
        experienceYears: data.experienceYears,
        hourlyRate: data.hourlyRate,
        lessonDurations: data.lessonDurations,
        bufferMinutes: data.bufferMinutes,
        noticeHours: data.noticeHours,
        maxAdvanceDays: data.maxAdvanceDays,
        teachesOnline: data.teachesOnline,
        teachesInPerson: data.teachesInPerson,
        inPersonCity: data.inPersonCity || null,
        languages: data.languages,
        requiresApproval: data.requiresApproval,
      },
      update: {
        headline: data.headline || null,
        bio: data.bio || null,
        teachingApproach: data.teachingApproach || null,
        experienceYears: data.experienceYears,
        hourlyRate: data.hourlyRate,
        lessonDurations: data.lessonDurations,
        bufferMinutes: data.bufferMinutes,
        noticeHours: data.noticeHours,
        maxAdvanceDays: data.maxAdvanceDays,
        teachesOnline: data.teachesOnline,
        teachesInPerson: data.teachesInPerson,
        inPersonCity: data.inPersonCity || null,
        languages: data.languages,
        requiresApproval: data.requiresApproval,
      },
    }),
  ]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveTutorSubjectsAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("TUTOR");
  const profile = await getTutorProfileId(user.id);

  // subjects: JSON { subjectId: levelIds[] }
  const raw = formData.get("subjects");
  let mapping: Record<string, string[]>;
  try {
    mapping = JSON.parse(String(raw ?? "{}"));
  } catch {
    return { ok: false, error: "Invalid subjects data." };
  }

  const entries = Object.entries(mapping).filter(([, levels]) => levels.length > 0);
  if (entries.length === 0) {
    return { ok: false, error: "Select at least one subject and level." };
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.tutorSubject.deleteMany({ where: { tutorId: profile.id } });
    for (const [subjectId, levelIds] of entries) {
      const subject = await tx.subject.findUnique({ where: { id: subjectId } });
      if (!subject) continue;
      const ts = await tx.tutorSubject.create({
        data: { tutorId: profile.id, subjectId },
      });
      for (const levelId of levelIds) {
        await tx.tutorSubjectLevel.create({
          data: { tutorSubjectId: ts.id, educationLevelId: levelId },
        });
      }
    }
    });
  } catch (err) {
    console.error("[tutor-actions] save subjects:", err);
    return { ok: false, error: "Couldn't save subjects — please try again." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function replaceAvailabilityAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("TUTOR");
  const profile = await getTutorProfileId(user.id);

  const raw = formData.get("rules");
  let rules: { dayOfWeek: number; startMinute: number; endMinute: number }[];
  try {
    rules = JSON.parse(String(raw ?? "[]"));
  } catch {
    return { ok: false, error: "Invalid availability data." };
  }

  const parsed = rules.map((r) => weeklyRuleSchema.safeParse(r));
  if (parsed.some((p) => !p.success)) return { ok: false, error: "Invalid availability data." };

  const valid = parsed
    .map((p) => (p.success ? p.data : null))
    .filter((r): r is { dayOfWeek: number; startMinute: number; endMinute: number } => r !== null)
    .filter((r) => r.endMinute > r.startMinute);

  try {
    await db.$transaction([
      db.tutorAvailability.deleteMany({ where: { tutorId: profile.id } }),
      db.tutorAvailability.createMany({
        data: valid.map((r) => ({
          tutorId: profile.id,
          dayOfWeek: r.dayOfWeek,
          startMinute: r.startMinute,
          endMinute: r.endMinute,
        })),
      }),
    ]);
  } catch (err) {
    console.error("[tutor-actions] save availability:", err);
    return { ok: false, error: "Couldn't save availability — please try again." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveOverrideAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("TUTOR");
  const profile = await getTutorProfileId(user.id);

  const parsed = overrideSchema.safeParse({
    date: formData.get("date"),
    type: formData.get("type"),
    startMinute: formData.get("startMinute") || null,
    endMinute: formData.get("endMinute") || null,
    note: formData.get("note") || "",
  });
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };

  const date = new Date(`${parsed.data.date}T00:00:00`);
  if (Number.isNaN(date.getTime())) return { ok: false, error: "Pick a valid date." };

  const d = parsed.data;
  await db.tutorAvailabilityOverride.upsert({
    where: { tutorId_date: { tutorId: profile.id, date } },
    create: {
      tutorId: profile.id,
      date,
      type: d.type,
      startMinute: d.startMinute ?? null,
      endMinute: d.endMinute ?? null,
      note: d.note || null,
    },
    update: {
      type: d.type,
      startMinute: d.startMinute ?? null,
      endMinute: d.endMinute ?? null,
      note: d.note || null,
    },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteOverrideAction(formData: FormData): Promise<{ ok: boolean }> {
  const user = await requireRole("TUTOR");
  const profile = await getTutorProfileId(user.id);
  const id = String(formData.get("overrideId") ?? "");
  await db.tutorAvailabilityOverride.deleteMany({
    where: { id, tutorId: profile.id },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function uploadVerificationDocAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("TUTOR");
  const profile = await getTutorProfileId(user.id);
  const file = formData.get("file");
  const type = String(formData.get("docType") ?? "OTHER");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a file first." };
  }
  try {
    const stored = await saveUpload(file);
    await db.verificationDocument.create({
      data: {
        tutorId: profile.id,
        type: type as "ID" | "QUALIFICATION" | "DBS" | "OTHER",
        fileName: stored.fileName,
        fileKey: stored.fileKey,
        mimeType: stored.mimeType,
      },
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Upload failed." };
  }
}

export async function deleteVerificationDocAction(formData: FormData): Promise<{ ok: boolean }> {
  const user = await requireRole("TUTOR");
  const profile = await getTutorProfileId(user.id);
  const id = String(formData.get("docId") ?? "");
  const doc = await db.verificationDocument.findFirst({ where: { id, tutorId: profile.id } });
  if (doc) {
    await db.verificationDocument.delete({ where: { id: doc.id } });
    await deleteUpload(doc.fileKey);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function submitForVerificationAction(): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("TUTOR");
  const profile = await db.tutorProfile.findUnique({
    where: { userId: user.id },
    include: { _count: { select: { documents: true, subjects: true, availability: true } } },
  });
  if (!profile) return { ok: false, error: "Profile not found." };

  const problems: string[] = [];
  if (!profile.bio || profile.bio.length < 20) problems.push("a short bio");
  if (!profile.headline) problems.push("a headline");
  if (profile._count.subjects === 0) problems.push("at least one subject");
  if (profile._count.availability === 0)
    problems.push("weekly availability (set it on the Calendar page)");
  if (profile._count.documents === 0) problems.push("a verification document (e.g. ID or DBS)");
  if (problems.length > 0) {
    return { ok: false, error: `Almost there — add ${problems.join(", ")} before submitting.` };
  }

  await db.tutorProfile.update({
    where: { id: profile.id },
    data: { verificationStatus: "PENDING" },
  });

  // Notify admins to review.
  const admins = await db.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  await notify(
    admins.map((a) => ({
      userId: a.id,
      type: "VERIFICATION" as const,
      title: "Tutor awaiting review",
      body: `${user.name ?? "A tutor"} submitted their profile for verification.`,
      href: "/admin/tutors",
    }))
  );

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addQualificationAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("TUTOR");
  const profile = await getTutorProfileId(user.id);
  const title = String(formData.get("title") ?? "").trim();
  const institution = String(formData.get("institution") ?? "").trim();
  const yearRaw = formData.get("year") ? Number(formData.get("year")) : null;
  if (title.length < 2) return { ok: false, error: "Qualification title is required." };
  await db.tutorQualification.create({
    data: {
      tutorId: profile.id,
      title,
      institution: institution || null,
      year: yearRaw && !Number.isNaN(yearRaw) ? yearRaw : null,
    },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteQualificationAction(formData: FormData): Promise<{ ok: boolean }> {
  const user = await requireRole("TUTOR");
  const profile = await getTutorProfileId(user.id);
  const id = String(formData.get("id") ?? "");
  await db.tutorQualification.deleteMany({ where: { id, tutorId: profile.id } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addExperienceAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("TUTOR");
  const profile = await getTutorProfileId(user.id);
  const title = String(formData.get("title") ?? "").trim();
  const organisation = String(formData.get("organisation") ?? "").trim();
  const startYear = formData.get("startYear") ? Number(formData.get("startYear")) : null;
  const endYear = formData.get("endYear") ? Number(formData.get("endYear")) : null;
  if (title.length < 2) return { ok: false, error: "Role title is required." };
  await db.tutorExperience.create({
    data: {
      tutorId: profile.id,
      title,
      organisation: organisation || null,
      startYear: startYear && !Number.isNaN(startYear) ? startYear : null,
      endYear: endYear && !Number.isNaN(endYear) ? endYear : null,
    },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteExperienceAction(formData: FormData): Promise<{ ok: boolean }> {
  const user = await requireRole("TUTOR");
  const profile = await getTutorProfileId(user.id);
  const id = String(formData.get("id") ?? "");
  await db.tutorExperience.deleteMany({ where: { id, tutorId: profile.id } });
  revalidatePath("/", "layout");
  return { ok: true };
}
