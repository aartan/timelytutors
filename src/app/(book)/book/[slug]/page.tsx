import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { BookingWizard } from "@/components/booking/booking-wizard";

export const dynamic = "force-dynamic";

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole("STUDENT", "PARENT");
  const { slug } = await params;
  const sp = await searchParams;

  // Accept either a profile slug or an internal id.
  const tutor = await db.tutorProfile.findFirst({
    where: { OR: [{ slug }, { id: slug }] },
    include: {
      user: { select: { name: true, image: true } },
      subjects: {
        include: {
          subject: true,
          levels: { include: { educationLevel: true } },
        },
      },
    },
  });
  if (!tutor) notFound();

  const children =
    user.role === "PARENT"
      ? await db.childProfile.findMany({
          where: { parent: { userId: user.id } },
          orderBy: { firstName: "asc" },
        })
      : [];

  const initialSubjectId =
    (typeof sp.subject === "string" && sp.subject) || tutor.subjects[0]?.subjectId || "";
  const initialLevel = typeof sp.level === "string" ? sp.level : "";
  const initialDuration = typeof sp.duration === "string" ? Number(sp.duration) : undefined;
  const initialMode =
    sp.mode === "IN_PERSON" && tutor.teachesInPerson
      ? "IN_PERSON"
      : "ONLINE";

  return (
    <BookingWizard
      tutor={{
        id: tutor.id,
        name: tutor.user.name ?? "Tutor",
        image: tutor.user.image,
        headline: tutor.headline,
        baseRate: Number(tutor.hourlyRate),
        teachesOnline: tutor.teachesOnline,
        teachesInPerson: tutor.teachesInPerson,
        inPersonCity: tutor.inPersonCity,
        bufferMinutes: tutor.bufferMinutes,
        noticeHours: tutor.noticeHours,
        subjects: tutor.subjects.map((s) => ({
          id: s.subjectId,
          name: s.subject.name,
          rate: Number(s.rateOverride ?? tutor.hourlyRate),
          levels: s.levels.map((l) => ({
            id: l.educationLevelId,
            name: l.educationLevel.name,
          })),
        })),
        durations: Array.isArray(tutor.lessonDurations)
          ? (tutor.lessonDurations as number[]).map(Number).sort((a, b) => a - b)
          : [60],
      }}
      learners={children.map((c) => ({
        id: c.id,
        name: `${c.firstName} ${c.lastName}`,
      }))}
      initial={{ subjectId: initialSubjectId, level: initialLevel, duration: initialDuration, mode: initialMode }}
    />
  );
}
