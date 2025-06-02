import { Prisma } from "@prisma/client";
import { db } from "../db";
import type { TutorCardData } from "@/components/shared/tutor-card";

export interface TutorFilters {
  subject?: string; // slug
  level?: string; // slug
  mode?: "ONLINE" | "IN_PERSON";
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: "relevance" | "rating" | "price-asc" | "price-desc" | "experience";
}

export interface TutorCompareData {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  headline: string | null;
  rating: number;
  reviewCount: number;
  rate: number;
  experienceYears: number;
  languages: string[];
  modes: { online: boolean; inPerson: boolean };
  city: string | null;
  subjects: string[];
  levels: string[];
}

export interface TutorSearchResult {
  cards: TutorCardData[];
  compare: TutorCompareData[];
  total: number;
}

export async function searchTutors(filters: TutorFilters): Promise<TutorSearchResult> {
  const where: Prisma.TutorProfileWhereInput = {
    verificationStatus: "VERIFIED",
    user: { suspended: false },
  };

  if (filters.subject || filters.level) {
    where.subjects = {
      some: {
        ...(filters.subject ? { subject: { slug: filters.subject } } : {}),
        ...(filters.level
          ? { levels: { some: { educationLevel: { slug: filters.level } } } }
          : {}),
      },
    };
  }
  if (filters.mode === "ONLINE") where.teachesOnline = true;
  if (filters.mode === "IN_PERSON") where.teachesInPerson = true;
  if (filters.minPrice != null || filters.maxPrice != null) {
    where.hourlyRate = {
      ...(filters.minPrice != null ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice != null ? { lte: filters.maxPrice } : {}),
    };
  }
  if (filters.q) {
    const q = filters.q.trim();
    where.OR = [
      { user: { name: { contains: q, mode: "insensitive" } } },
      { headline: { contains: q, mode: "insensitive" } },
      { bio: { contains: q, mode: "insensitive" } },
      { subjects: { some: { subject: { name: { contains: q, mode: "insensitive" } } } } },
    ];
  }

  const tutors = await db.tutorProfile.findMany({
    where,
    include: {
      user: { select: { name: true, image: true } },
      subjects: {
        include: {
          subject: true,
          levels: { include: { educationLevel: true } },
        },
      },
      reviews: { select: { rating: true } },
    },
    orderBy: { verifiedAt: "desc" },
    take: 60,
  });

  // Rating computed from reviews; filtering applied in JS (catalogue scale).
  let rows = tutors.map((t) => {
    const rating =
      t.reviews.length > 0
        ? Math.round((t.reviews.reduce((s, r) => s + r.rating, 0) / t.reviews.length) * 10) / 10
        : 0;
    return { t, rating };
  });

  if ((filters.minRating ?? 0) > 0) {
    rows = rows.filter((r) => r.rating >= (filters.minRating ?? 0));
  }

  switch (filters.sort) {
    case "rating":
      rows.sort((a, b) => b.rating - a.rating || b.t.reviews.length - a.t.reviews.length);
      break;
    case "price-asc":
      rows.sort((a, b) => Number(a.t.hourlyRate) - Number(b.t.hourlyRate));
      break;
    case "price-desc":
      rows.sort((a, b) => Number(b.t.hourlyRate) - Number(a.t.hourlyRate));
      break;
    case "experience":
      rows.sort((a, b) => b.t.experienceYears - a.t.experienceYears);
      break;
    default:
      // Relevance: verified recency, then rating.
      rows.sort((a, b) => b.rating - a.rating || a.t.verifiedAt!.getTime() - b.t.verifiedAt!.getTime());
      break;
  }

  const cards: TutorCardData[] = rows.map(({ t, rating }) => ({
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
    nextAvailable: null,
  }));

  const compare: TutorCompareData[] = rows.map(({ t, rating }) => ({
    id: t.id,
    slug: t.slug,
    name: t.user.name ?? "Tutor",
    image: t.user.image,
    headline: t.headline,
    rating,
    reviewCount: t.reviews.length,
    rate: Number(t.hourlyRate),
    experienceYears: t.experienceYears,
    languages: Array.isArray(t.languages) ? (t.languages as string[]) : [],
    modes: { online: t.teachesOnline, inPerson: t.teachesInPerson },
    city: t.inPersonCity,
    subjects: t.subjects.map((s) => s.subject.name),
    levels: [
      ...new Set(
        t.subjects.flatMap((s) => s.levels.map((l) => l.educationLevel.name))
      ),
    ],
  }));

  return { cards, compare, total: cards.length };
}
