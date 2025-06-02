import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  BookOpen,
  Briefcase,
  Clock3,
  GraduationCap,
  Heart,
  Languages,
  MapPin,
  Monitor,
  ShieldCheck,
} from "lucide-react";
import { db } from "@/lib/db";
import { nextAvailableLabel } from "@/lib/services/availability";
import { BookingCard } from "@/components/booking/booking-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { StarRating } from "@/components/shared/star-rating";
import { EmptyState } from "@/components/shared/empty-state";
import { money, initials, formatDate, timeAgo } from "@/lib/format";
import { FavouriteButton } from "@/components/shared/favourite-button";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tutor = await db.tutorProfile.findUnique({
    where: { slug },
    include: { user: { select: { name: true } } },
  });
  if (!tutor) return { title: "Tutor not found" };
  return {
    title: `${tutor.user.name ?? "Tutor"} — ${tutor.headline ?? "Tutor"}`,
  };
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function TutorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tutor = await db.tutorProfile.findUnique({
    where: { slug },
    include: {
      user: { select: { name: true, image: true, suspended: true } },
      subjects: {
        include: {
          subject: true,
          levels: { include: { educationLevel: true } },
        },
      },
      qualifications: { orderBy: { year: "desc" } },
      experience: { orderBy: { startYear: "desc" } },
      availability: true,
      reviews: {
        include: {
          author: { select: { name: true, image: true } },
          booking: { select: { subject: { select: { name: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: 12,
      },
    },
  });

  if (!tutor || tutor.user.suspended) notFound();

  const rating =
    tutor.reviews.length > 0
      ? Math.round(
          (tutor.reviews.reduce((s, r) => s + r.rating, 0) / tutor.reviews.length) * 10
        ) / 10
      : 0;

  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: tutor.reviews.filter((r) => r.rating === star).length,
  }));

  const bookable = tutor.verificationStatus === "VERIFIED";
  const nextAvailable = bookable ? await nextAvailableLabel(tutor.id) : null;

  const languages = Array.isArray(tutor.languages) ? (tutor.languages as string[]) : [];
  const durations = Array.isArray(tutor.lessonDurations)
    ? (tutor.lessonDurations as number[]).map(Number)
    : [60];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* -------------------------------------------------------- Header */}
      <div className="flex flex-col gap-6 rounded-2xl border bg-card p-6 shadow-soft sm:p-8 lg:flex-row lg:items-start lg:gap-8">
        <div className="flex flex-col items-center gap-4 sm:flex-row lg:flex-col lg:w-52 lg:shrink-0">
          {tutor.user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tutor.user.image}
              alt={tutor.user.name ?? "Tutor"}
              className="h-36 w-36 rounded-2xl border object-cover shadow-soft"
            />
          ) : (
            <div className="flex h-36 w-36 items-center justify-center rounded-2xl bg-primary-soft">
              <span className="text-4xl font-semibold text-primary-soft-foreground">
                {initials(tutor.user.name)}
              </span>
            </div>
          )}
          {bookable && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">
              <BadgeCheck className="h-4 w-4" /> Identity verified
            </span>
          )}
          {tutor.verificationStatus === "PENDING" && (
            <Badge variant="warning">Verification in review</Badge>
          )}
        </div>

        <div className="min-w-0 flex-1 text-center sm:text-left lg:pt-1">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {tutor.user.name}
            </h1>
            <FavouriteButton tutorId={tutor.id} />
          </div>
          <p className="mt-1 text-muted-foreground">{tutor.headline}</p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm sm:justify-start">
            {tutor.reviews.length > 0 && (
              <span className="flex items-center gap-1.5">
                <StarRating value={rating} showValue />
                <span className="text-muted-foreground">
                  ({tutor.reviews.length} review{tutor.reviews.length === 1 ? "" : "s"})
                </span>
              </span>
            )}
            {tutor.teachesOnline && (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Monitor className="h-4 w-4" /> Online
              </span>
            )}
            {tutor.teachesInPerson && (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <MapPin className="h-4 w-4" /> In person · {tutor.inPersonCity}
              </span>
            )}
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Languages className="h-4 w-4" /> {languages.join(", ")}
            </span>
            {nextAvailable && (
              <span className="flex items-center gap-1.5 font-medium text-success">
                <Clock3 className="h-4 w-4" /> {nextAvailable}
              </span>
            )}
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-1.5 sm:justify-start">
            {tutor.subjects.map((s) => (
              <Link key={s.id} href={`/tutors?subject=${s.subject.slug}`}>
                <Badge variant="secondary" className="hover:bg-secondary/60">
                  {s.subject.name}
                  {s.levels.length > 0 && (
                    <span className="ml-1 font-normal text-muted-foreground">
                      · {s.levels.map((l) => l.educationLevel.name).join(", ")}
                    </span>
                  )}
                </Badge>
              </Link>
            ))}
          </div>
        </div>

        <div className="lg:w-72 lg:shrink-0">
          <BookingCard
            tutorId={tutor.id}
            subjects={tutor.subjects.map((s) => ({
              id: s.subjectId,
              name: s.subject.name,
              rate: Number(s.rateOverride ?? tutor.hourlyRate),
              levels: s.levels.map((l) => ({
                id: l.educationLevelId,
                name: l.educationLevel.name,
              })),
            }))}
            durations={durations}
            baseRate={Number(tutor.hourlyRate)}
            teachesOnline={tutor.teachesOnline}
            teachesInPerson={tutor.teachesInPerson}
            nextAvailable={nextAvailable}
            bookable={bookable}
          />
        </div>
      </div>

      {/* ------------------------------------------------------ Content */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-10">
          <section>
            <h2 className="mb-3 text-lg font-semibold tracking-tight">About</h2>
            {tutor.bio?.split("\n\n").map((p, i) => (
              <p key={i} className="mb-3 text-sm leading-relaxed text-muted-foreground">
                {p}
              </p>
            ))}
          </section>

          {tutor.teachingApproach && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold tracking-tight">
                <BookOpen className="h-4.5 w-4.5 text-primary-soft-foreground" />
                Teaching approach
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {tutor.teachingApproach}
              </p>
            </section>
          )}

          {tutor.qualifications.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold tracking-tight">
                <GraduationCap className="h-4.5 w-4.5 text-primary-soft-foreground" />
                Qualifications
              </h2>
              <ul className="space-y-3">
                {tutor.qualifications.map((q) => (
                  <li key={q.id} className="flex items-start gap-3 rounded-lg border bg-card p-3.5 shadow-soft">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                      <GraduationCap className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium">{q.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {[q.institution, q.year].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tutor.experience.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold tracking-tight">
                <Briefcase className="h-4.5 w-4.5 text-primary-soft-foreground" />
                Experience
              </h2>
              <ul className="space-y-3">
                {tutor.experience.map((e) => (
                  <li key={e.id} className="rounded-lg border bg-card p-3.5 shadow-soft">
                    <p className="text-sm font-medium">{e.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {e.organisation}
                      {e.startYear ? ` · ${e.startYear} – ${e.endYear ?? "present"}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="mb-3 text-lg font-semibold tracking-tight">
              Reviews {tutor.reviews.length > 0 && `(${tutor.reviews.length})`}
            </h2>
            {tutor.reviews.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No reviews yet"
                description="Be the first to leave a review after a lesson."
              />
            ) : (
              <ul className="space-y-4">
                {tutor.reviews.map((r) => (
                  <li key={r.id} className="rounded-xl border bg-card p-4 shadow-soft">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={r.author.image ?? undefined} />
                        <AvatarFallback>{initials(r.author.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{r.author.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {r.booking.subject.name} · {timeAgo(r.createdAt)}
                        </p>
                      </div>
                      <StarRating value={r.rating} showValue={false} />
                    </div>
                    {r.content && (
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                        {r.content}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* ------------------------------------------------ Side column */}
        <aside className="space-y-6">
          <div className="rounded-xl border bg-card p-5 shadow-soft">
            <h3 className="mb-4 text-sm font-semibold">Rating breakdown</h3>
            {tutor.reviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">No ratings yet.</p>
            ) : (
              <div className="space-y-2.5">
                {distribution.map((d) => (
                  <div key={d.star} className="flex items-center gap-3">
                    <span className="w-8 text-xs tabular-nums text-muted-foreground">
                      {d.star}★
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{
                          width: `${tutor.reviews.length ? (d.count / tutor.reviews.length) * 100 : 0}%`,
                        }}
                      />
                    </div>
                    <span className="w-6 text-right text-xs tabular-nums text-muted-foreground">
                      {d.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border bg-card p-5 shadow-soft">
            <h3 className="mb-4 text-sm font-semibold">Typical availability</h3>
            {tutor.availability.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Availability is set per booking — check the calendar.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {[...tutor.availability]
                  .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
                  .map((a) => {
                    const fmt = (m: number) =>
                      `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
                    return (
                      <li key={a.id} className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{WEEKDAYS[a.dayOfWeek]}</span>
                        <span className="tabular-nums">
                          {fmt(a.startMinute)} – {fmt(a.endMinute)}
                        </span>
                      </li>
                    );
                  })}
              </ul>
            )}
          </div>

          <div className="rounded-xl border bg-card p-5 shadow-soft">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-success" /> Booking protection
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
              <li>· Secure card payments via Stripe</li>
              <li>· Free cancellation up to 24h before</li>
              <li>· 50% refund within 24h, up to 2h before</li>
              <li>· Full refund if the tutor cancels</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
