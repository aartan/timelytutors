import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck2,
  GraduationCap,
  HeartHandshake,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { db } from "@/lib/db";
import { getAvailableSlots } from "@/lib/services/availability";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { SubjectIcon } from "@/components/shared/subject-icon";
import { TutorCard, type TutorCardData } from "@/components/shared/tutor-card";
import { StarRating } from "@/components/shared/star-rating";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const [
    stats,
    subjects,
    featured,
    testimonials,
  ] = await Promise.all([
    (async () => {
      const [tutors, students, completed, avgRating, reviews] = await Promise.all([
        db.tutorProfile.count({ where: { verificationStatus: "VERIFIED" } }),
        db.user.count({ where: { role: "STUDENT" } }),
        db.booking.count({ where: { status: "COMPLETED" } }),
        db.review.aggregate({ _avg: { rating: true } }),
        db.review.count(),
      ]);
      return {
        tutors,
        students,
        completed,
        avgRating: Math.round((avgRating._avg.rating ?? 4.8) * 10) / 10,
        reviews,
      };
    })(),
    db.subject.findMany({
      orderBy: { displayOrder: "asc" },
      include: { _count: { select: { tutorSubjects: true } } },
      where: { tutorSubjects: { some: { tutor: { verificationStatus: "VERIFIED" } } } },
    }),
    db.tutorProfile.findMany({
      where: { verificationStatus: "VERIFIED" },
      include: {
        user: { select: { name: true, image: true } },
        subjects: { include: { subject: true } },
        reviews: { select: { rating: true } },
      },
      orderBy: { verifiedAt: "desc" },
      take: 4,
    }),
    db.review.findMany({
      where: { rating: { gte: 4 } },
      include: {
        author: { select: { name: true, image: true } },
        tutor: { include: { user: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
  ]);

  const featuredCards: TutorCardData[] = await Promise.all(
    featured.map(async (t) => {
      const slots = await getAvailableSlots({
        tutorId: t.id,
        from: new Date(),
        to: new Date(Date.now() + 14 * 86400_000),
      });
      const first = slots[0];
      const rating =
        t.reviews.length > 0
          ? Math.round((t.reviews.reduce((s, r) => s + r.rating, 0) / t.reviews.length) * 10) / 10
          : 0;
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
        rating,
        reviewCount: t.reviews.length,
        subjects: t.subjects.map((s) => ({
          id: s.subjectId,
          name: s.subject.name,
          color: s.subject.color,
        })),
        verified: t.verificationStatus === "VERIFIED",
        nextAvailable: first ? format(first.startAt, "EEE d MMM · HH:mm") : null,
      };
    })
  );

  return (
    <>
      {/* ---------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden">
        <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_top,black,transparent_65%)]" />
        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 text-center sm:px-6 sm:pt-24">
          <p className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-soft">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            {stats.tutors} verified tutors · {stats.completed} lessons completed
          </p>
          <h1 className="mx-auto max-w-3xl font-display text-4xl font-semibold leading-[1.08] tracking-tight text-balance sm:text-6xl">
            The right tutor,
            <br className="hidden sm:block" /> at the right time.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
            Discover verified tutors for every subject, book in minutes and track
            progress — online or in person, for you or your children.
          </p>

          <form
            action="/tutors"
            className="mx-auto mt-9 flex max-w-lg items-center gap-2 rounded-2xl border bg-card p-2 shadow-card"
          >
            <div className="flex flex-1 items-center gap-2.5 pl-3">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <select
                name="subject"
                defaultValue=""
                aria-label="Subject"
                className="w-full cursor-pointer bg-transparent py-2 text-sm outline-none"
              >
                <option value="">All subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" size="lg" className="shrink-0">
              Find tutors <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mx-auto mt-14 grid max-w-3xl grid-cols-2 gap-6 sm:grid-cols-4">
            {[
              { value: `${stats.tutors}`, label: "Verified tutors" },
              { value: `${stats.students}+`, label: "Active students" },
              { value: `${stats.completed}`, label: "Lessons delivered" },
              { value: stats.avgRating.toFixed(1), label: `Average rating · ${stats.reviews} reviews` },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">
                  {s.value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ Subjects */}
      <section className="border-t bg-card/50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mb-8 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Popular subjects
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                From 11+ prep to university-level — every subject, covered.
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/tutors">
                Browse all <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {subjects.slice(0, 14).map((s) => (
              <Link
                key={s.id}
                href={`/tutors?subject=${s.slug}`}
                className="group flex flex-col items-center gap-2.5 rounded-xl border bg-card px-3 py-5 text-center shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-card"
              >
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: s.color ? `${s.color}14` : undefined,
                  }}
                >
                  <SubjectIcon
                    name={s.icon}
                    color={s.color}
                    className="h-5 w-5"
                  />
                </span>
                <span className="text-sm font-medium leading-tight">{s.name}</span>
                <span className="text-[11px] text-muted-foreground">
                  {s._count.tutorSubjects} tutor{s._count.tutorSubjects === 1 ? "" : "s"}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------- How it works */}
      <section id="how-it-works" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mx-auto mb-12 max-w-xl text-center">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              From search to first lesson in minutes
            </h2>
            <p className="mt-2 text-muted-foreground">
              No phone calls, no back-and-forth emails. Just a clean booking flow.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Search,
                title: "Find your tutor",
                body: "Search by subject and level, filter by price, rating and availability, and compare tutors side by side.",
              },
              {
                icon: CalendarCheck2,
                title: "Book a time that works",
                body: "Live availability calendars mean the slot you see is the slot you get. One-off or recurring, online or in person.",
              },
              {
                icon: TrendingUp,
                title: "Learn and track progress",
                body: "Get lesson notes and progress updates from your tutor, and keep everything organised in one place.",
              },
            ].map((step, i) => (
              <div key={step.title} className="relative rounded-xl border bg-card p-6 shadow-soft">
                <span className="absolute right-5 top-5 font-display text-4xl font-semibold text-border">
                  {i + 1}
                </span>
                <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft">
                  <step.icon className="h-5 w-5 text-primary-soft-foreground" />
                </span>
                <h3 className="font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------- Featured tutors */}
      <section className="border-t bg-card/50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mb-8 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Meet some of our tutors
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Every tutor is identity-checked and reviewed by real students.
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/tutors">
                View all tutors <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredCards.map((tutor) => (
              <TutorCard key={tutor.id} tutor={tutor} />
            ))}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------- Testimonials */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mx-auto mb-12 max-w-xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Loved by students and parents
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {testimonials.map((r) => (
            <figure
              key={r.id}
              className="flex flex-col rounded-xl border bg-card p-6 shadow-soft"
            >
              <StarRating value={r.rating} showValue={false} />
              <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-foreground">
                &ldquo;{r.content}&rdquo;
              </blockquote>
              <figcaption className="mt-4 flex items-center gap-3">
                <Avatar className="h-9 w-9">
                  <AvatarImage src={r.author.image ?? undefined} />
                  <AvatarFallback>{initials(r.author.name)}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-medium">{r.author.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Lesson with {r.tutor.user.name}
                  </p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------- For tutors */}
      <section id="for-tutors" className="scroll-mt-20 border-t">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="grid items-center gap-10 rounded-2xl border bg-card p-8 shadow-card sm:p-12 lg:grid-cols-2">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-soft-foreground">
                <GraduationCap className="h-3.5 w-3.5" /> For tutors
              </p>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-balance">
                Teach on your terms. Get paid on time.
              </h2>
              <p className="mt-3 max-w-md text-muted-foreground">
                Set your own rates and availability, accept bookings on your
                calendar, and track earnings with transparent, monthly payouts.
                We handle the admin — you focus on teaching.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/register">Become a tutor</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/tutor">See the tutor portal</Link>
                </Button>
              </div>
            </div>
            <ul className="space-y-4">
              {[
                {
                  icon: CalendarCheck2,
                  title: "Your availability, protected",
                  body: "Weekly schedules, buffer times and notice periods — no double bookings, ever.",
                },
                {
                  icon: TrendingUp,
                  title: "Earnings you can see",
                  body: "Every lesson, fee and payout itemised. Request payouts whenever you like.",
                },
                {
                  icon: HeartHandshake,
                  title: "Students who stay",
                  body: "Progress notes and messaging keep relationships strong — many tutors fill their calendars through repeats.",
                },
              ].map((item) => (
                <li key={item.title} className="flex gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft">
                    <item.icon className="h-4 w-4 text-primary-soft-foreground" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{item.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- Safety */}
      <section id="safety" className="scroll-mt-20 border-t bg-card/50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mx-auto mb-12 max-w-xl text-center">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Safety is built in, not bolted on
            </h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: BadgeCheck,
                title: "Verified tutors",
                body: "Identity and qualification checks before any tutor can accept bookings.",
              },
              {
                icon: ShieldCheck,
                title: "Safeguarding-first",
                body: "Built for the Children's Code and UK GDPR. Minors' details stay protected.",
              },
              {
                icon: HeartHandshake,
                title: "Parent controls",
                body: "Book for your children, approve messaging and manage consent per child.",
              },
              {
                icon: CalendarCheck2,
                title: "Protected payments",
                body: "Card payments processed by Stripe. Refunds follow a clear cancellation policy.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border bg-card p-6 shadow-soft">
                <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft">
                  <item.icon className="h-5 w-5 text-primary-soft-foreground" />
                </span>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- CTA */}
      <section className="border-t">
        <div className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6">
          <h2 className="mx-auto max-w-2xl font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Your next breakthrough lesson is one booking away.
          </h2>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button asChild size="xl">
              <Link href="/register">Get started free</Link>
            </Button>
            <Button asChild variant="outline" size="xl">
              <Link href="/tutors">Browse tutors</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
