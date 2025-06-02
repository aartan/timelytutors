"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Heart, MapPin, Monitor } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StarRating } from "@/components/shared/star-rating";
import { money, minutesToLabel, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/auth-client";

export interface TutorCardData {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  headline: string | null;
  hourlyRate: number;
  lessonDurations: number[];
  teachesOnline: boolean;
  teachesInPerson: boolean;
  inPersonCity: string | null;
  rating: number;
  reviewCount: number;
  subjects: { id: string; name: string; color: string | null }[];
  verified: boolean;
  nextAvailable: string | null;
}

export function TutorCard({
  tutor,
  showAvailability = true,
}: {
  tutor: TutorCardData;
  showAvailability?: boolean;
}) {
  const { data: session } = useSession();
  const [favourite, setFavourite] = useState(false);

  function toggleFavourite() {
    if (favourite) return;
    setFavourite(true);
    fetch("/api/favourites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tutorId: tutor.id }),
    }).catch(() => setFavourite(false));
  }

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card">
      <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
        <Link href={`/tutors/${tutor.slug}`} className="block h-full w-full">
          {tutor.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tutor.image}
              alt={tutor.name}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <Avatar className="h-20 w-20">
                <AvatarFallback className="text-2xl">{initials(tutor.name)}</AvatarFallback>
              </Avatar>
            </div>
          )}
        </Link>
        {tutor.verified && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-1 text-[11px] font-semibold text-foreground shadow-soft backdrop-blur">
            <BadgeCheck className="h-3.5 w-3.5 text-success" /> Verified
          </span>
        )}
        {session?.user && (
          <button
            onClick={toggleFavourite}
            aria-label={favourite ? "Saved" : "Save tutor"}
            className={cn(
              "absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-background/90 shadow-soft backdrop-blur transition-all hover:scale-105",
              favourite ? "text-destructive" : "text-muted-foreground hover:text-destructive"
            )}
          >
            <Heart className={cn("h-4 w-4", favourite && "fill-current")} />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/tutors/${tutor.slug}`}>
              <h3 className="truncate font-semibold hover:text-primary">
                {tutor.name}
              </h3>
            </Link>
            <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
              {tutor.headline}
            </p>
          </div>
          <p className="shrink-0 text-sm font-semibold tabular-nums">
            {money(tutor.hourlyRate)}
            <span className="text-xs font-normal text-muted-foreground">/hr</span>
          </p>
        </div>

        {tutor.reviewCount > 0 ? (
          <div className="mt-2 flex items-center gap-1.5">
            <StarRating value={tutor.rating} showValue />
            <span className="text-xs text-muted-foreground">
              ({tutor.reviewCount})
            </span>
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">New tutor</p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {tutor.subjects.slice(0, 3).map((s) => (
            <Badge key={s.id} variant="secondary" className="font-normal">
              {s.name}
            </Badge>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
          {tutor.teachesOnline && (
            <span className="inline-flex items-center gap-1">
              <Monitor className="h-3.5 w-3.5" /> Online
            </span>
          )}
          {tutor.teachesInPerson && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {tutor.inPersonCity ?? "In person"}
            </span>
          )}
          <span className="ml-auto">
            {tutor.lessonDurations.map((d) => minutesToLabel(d)).join(" · ")}
          </span>
        </div>

        {showAvailability && (
          <p className="mt-2 text-xs font-medium text-success">
            {tutor.nextAvailable}
          </p>
        )}

        <div className="mt-4 flex gap-2">
          <Button asChild size="sm" className="flex-1">
            <Link href={`/book/${tutor.id}`}>Book lesson</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="flex-1">
            <Link href={`/tutors/${tutor.slug}`}>View profile</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
