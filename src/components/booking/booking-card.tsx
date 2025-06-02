"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Clock3, MapPin, Monitor, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { money, minutesToLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

interface SubjectOption {
  id: string;
  name: string;
  rate: number;
  levels: { id: string; name: string }[];
}

export function BookingCard({
  tutorId,
  subjects,
  durations,
  baseRate,
  teachesOnline,
  teachesInPerson,
  nextAvailable,
  bookable,
}: {
  tutorId: string;
  subjects: SubjectOption[];
  durations: number[];
  baseRate: number;
  teachesOnline: boolean;
  teachesInPerson: boolean;
  nextAvailable: string | null;
  bookable: boolean;
}) {
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [levelId, setLevelId] = useState("");
  const [duration, setDuration] = useState(durations[0] ?? 60);
  const [mode, setMode] = useState<"ONLINE" | "IN_PERSON">(
    teachesOnline ? "ONLINE" : "IN_PERSON"
  );

  const subject = useMemo(
    () => subjects.find((s) => s.id === subjectId) ?? subjects[0],
    [subjects, subjectId]
  );

  const price = subject ? Math.round(((subject.rate * duration) / 60) * 100) / 100 : 0;

  const params = new URLSearchParams();
  if (subject) params.set("subject", subject.id);
  if (levelId) params.set("level", levelId);
  params.set("duration", String(duration));
  params.set("mode", mode);

  return (
    <div className="rounded-xl border bg-card p-5 shadow-card">
      <div className="flex items-baseline justify-between">
        <p className="text-2xl font-semibold tabular-nums tracking-tight">
          {money(price)}
        </p>
        <p className="text-xs text-muted-foreground">
          {duration >= 60
            ? `${money(Math.round(subject ? (subject.rate * 60) / 60 : 0))}/hr equivalent`
            : `base rate ${money(baseRate)}/hr`}
        </p>
      </div>

      <div className="mt-4 space-y-3.5">
        <div>
          <label htmlFor="subject" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Subject
          </label>
          <select
            id="subject"
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setLevelId("");
            }}
            className="w-full cursor-pointer rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-soft"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {subject?.levels && subject.levels.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Level
            </p>
            <div className="flex flex-wrap gap-1.5">
              {subject.levels.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setLevelId(l.id === levelId ? "" : l.id)}
                  className={cn(
                    "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    levelId === l.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:border-input hover:text-foreground"
                  )}
                >
                  {l.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Duration
          </p>
          <div className="flex gap-1.5">
            {durations.map((d) => (
              <button
                key={d}
                onClick={() => setDuration(d)}
                className={cn(
                  "flex-1 cursor-pointer rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors",
                  duration === d
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-input hover:text-foreground"
                )}
              >
                {minutesToLabel(d)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Format
          </p>
          <div className="flex gap-1.5">
            {teachesOnline && (
              <button
                onClick={() => setMode("ONLINE")}
                className={cn(
                  "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors",
                  mode === "ONLINE"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-input hover:text-foreground"
                )}
              >
                <Monitor className="h-3.5 w-3.5" /> Online
              </button>
            )}
            {teachesInPerson && (
              <button
                onClick={() => setMode("IN_PERSON")}
                className={cn(
                  "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors",
                  mode === "IN_PERSON"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-input hover:text-foreground"
                )}
              >
                <MapPin className="h-3.5 w-3.5" /> In person
              </button>
            )}
          </div>
        </div>
      </div>

      {nextAvailable && (
        <p className="mt-4 flex items-center gap-1.5 text-xs font-medium text-success">
          <Clock3 className="h-3.5 w-3.5" /> {nextAvailable}
        </p>
      )}

      <Button
        asChild
        size="lg"
        className="mt-4 w-full"
        disabled={!bookable}
      >
        <Link href={`/book/${tutorId}?${params.toString()}`}>
          Check availability & book <ArrowRight className="h-4 w-4" />
        </Link>
      </Button>

      {!bookable && (
        <p className="mt-2.5 text-center text-xs text-muted-foreground">
          This tutor is completing verification and can&apos;t accept bookings yet.
        </p>
      )}

      <Separator className="my-4" />
      <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
        Free cancellation up to 24 hours before the lesson.
        <br />
        Pay securely by card — processed by Stripe.
      </p>
    </div>
  );
}
