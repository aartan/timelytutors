import Link from "next/link";
import { Heart } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TutorCard, type TutorCardData } from "@/components/shared/tutor-card";
import { nextAvailableLabel } from "@/lib/services/availability";
import { Button } from "@/components/ui/button";
import { RemoveFavouriteButton } from "@/components/shared/remove-favourite-button";

export const dynamic = "force-dynamic";

export default async function SavedTutorsPage() {
  const user = await requireRole("STUDENT", "PARENT");

  const favourites = await db.favourite.findMany({
    where: { userId: user.id },
    include: {
      tutor: {
        include: {
          user: { select: { name: true, image: true } },
          subjects: { include: { subject: true } },
          reviews: { select: { rating: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const cards: TutorCardData[] = await Promise.all(
    favourites.map(async (f) => {
      const t = f.tutor;
      return {
        id: t.id,
        slug: t.slug,
        name: t.user.name ?? "Tutor",
        image: t.user.image,
        headline: t.headline,
        hourlyRate: Number(t.hourlyRate),
        lessonDurations: Array.isArray(t.lessonDurations) ? (t.lessonDurations as number[]) : [60],
        teachesOnline: t.teachesOnline,
        teachesInPerson: t.teachesInPerson,
        inPersonCity: t.inPersonCity,
        rating: t.reviews.length
          ? Math.round((t.reviews.reduce((s, r) => s + r.rating, 0) / t.reviews.length) * 10) / 10
          : 0,
        reviewCount: t.reviews.length,
        subjects: t.subjects.map((s) => ({
          id: s.subjectId,
          name: s.subject.name,
          color: s.subject.color,
        })),
        verified: t.verificationStatus === "VERIFIED",
        nextAvailable: t.verificationStatus === "VERIFIED" ? await nextAvailableLabel(t.id) : null,
      };
    })
  );

  return (
    <div>
      <PageHeader
        title="Saved tutors"
        description="Tutors you've bookmarked for later."
      />
      {cards.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No saved tutors yet"
          description="Tap the heart on any tutor to keep them here."
          action={
            <Button asChild>
              <Link href="/tutors">Browse tutors</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <div key={card.id} className="relative">
              <TutorCard tutor={card} />
              <div className="absolute right-3 top-3">
                <RemoveFavouriteButton tutorId={card.id} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
