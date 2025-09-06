import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { TutorProfileEditor } from "@/components/tutor/profile-editor";

export const dynamic = "force-dynamic";

export default async function TutorProfilePage() {
  const user = await requireRole("TUTOR");

  const [profile, subjects, levels, qualifications, experience, documents] =
    await Promise.all([
      db.tutorProfile.findUnique({
        where: { userId: user.id },
        include: {
          subjects: { include: { levels: true } },
        },
      }),
      db.subject.findMany({ orderBy: { displayOrder: "asc" } }),
      db.educationLevel.findMany({ orderBy: { sortOrder: "asc" } }),
      db.tutorQualification.findMany({
        where: { tutor: { userId: user.id } },
        orderBy: { year: "desc" },
      }),
      db.tutorExperience.findMany({
        where: { tutor: { userId: user.id } },
        orderBy: { startYear: "desc" },
      }),
      db.verificationDocument.findMany({
        where: { tutor: { userId: user.id } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  return (
    <TutorProfileEditor
      user={{ name: user.name ?? "", email: user.email, image: user.image }}
      profile={{
        slug: profile?.slug ?? "",
        headline: profile?.headline ?? null,
        bio: profile?.bio ?? null,
        teachingApproach: profile?.teachingApproach ?? null,
        experienceYears: profile?.experienceYears ?? 0,
        hourlyRate: Number(profile?.hourlyRate ?? 30),
        lessonDurations: Array.isArray(profile?.lessonDurations)
          ? (profile?.lessonDurations as number[]).map(Number)
          : [60],
        bufferMinutes: profile?.bufferMinutes ?? 0,
        noticeHours: profile?.noticeHours ?? 24,
        maxAdvanceDays: profile?.maxAdvanceDays ?? 60,
        teachesOnline: profile?.teachesOnline ?? true,
        teachesInPerson: profile?.teachesInPerson ?? false,
        inPersonCity: profile?.inPersonCity ?? null,
        languages: Array.isArray(profile?.languages)
          ? (profile?.languages as string[])
          : ["English"],
        requiresApproval: profile?.requiresApproval ?? false,
        verificationStatus: profile?.verificationStatus ?? "UNVERIFIED",
      }}
      subjects={subjects.map((s) => ({ id: s.id, name: s.name, color: s.color }))}
      levels={levels.map((l) => ({ id: l.id, name: l.name }))}
      selectedSubjects={Object.fromEntries(
        (profile?.subjects ?? []).map((s) => [s.subjectId, s.levels.map((l) => l.educationLevelId)])
      )}
      qualifications={qualifications.map((q) => ({
        id: q.id,
        title: q.title,
        institution: q.institution,
        year: q.year,
      }))}
      experience={experience.map((e) => ({
        id: e.id,
        title: e.title,
        organisation: e.organisation,
        startYear: e.startYear,
        endYear: e.endYear,
      }))}
      documents={documents.map((d) => ({
        id: d.id,
        type: d.type,
        fileName: d.fileName,
      }))}
    />
  );
}
