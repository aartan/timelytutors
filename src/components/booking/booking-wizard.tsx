"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addDays,
  format,
  isSameDay,
  startOfDay,
} from "date-fns";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  MapPin,
  Monitor,
  Repeat,
  User as UserIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { FieldError } from "@/components/shared/form";
import { cn } from "@/lib/utils";
import { money, minutesToLabel, initials, formatTime } from "@/lib/format";
import { bookAction } from "@/lib/actions/booking-actions";
import { StripeCheckout } from "./stripe-checkout";
import { toast } from "sonner";

interface WizardTutor {
  id: string;
  name: string;
  image: string | null;
  headline: string | null;
  baseRate: number;
  teachesOnline: boolean;
  teachesInPerson: boolean;
  inPersonCity: string | null;
  bufferMinutes: number;
  noticeHours: number;
  subjects: {
    id: string;
    name: string;
    rate: number;
    levels: { id: string; name: string }[];
  }[];
  durations: number[];
}

interface Slot {
  startAt: string;
  endAt: string;
  durationMinutes: number;
}

const STEPS = ["Details", "Schedule", "Confirm & pay"];

export function BookingWizard({
  tutor,
  children,
  initial,
}: {
  tutor: WizardTutor;
  children: { id: string; name: string }[];
  initial: { subjectId: string; level: string; duration?: number; mode: "ONLINE" | "IN_PERSON" };
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);

  // Step 1 state
  const [learnerId, setLearnerId] = useState<string>("");
  const [subjectId, setSubjectId] = useState(initial.subjectId);
  const [levelId, setLevelId] = useState(initial.level);
  const [duration, setDuration] = useState(initial.duration ?? tutor.durations[0] ?? 60);
  const [mode, setMode] = useState<"ONLINE" | "IN_PERSON">(initial.mode);

  // Step 2 state
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [recurring, setRecurring] = useState(false);
  const [weeks, setWeeks] = useState(2);
  const [notes, setNotes] = useState("");

  // Step 3 state
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const subject = tutor.subjects.find((s) => s.id === subjectId);
  const lessonPrice = subject
    ? Math.round(((subject.rate * duration) / 60) * 100) / 100
    : 0;
  const totalPrice = Math.round(lessonPrice * (recurring ? weeks : 1) * 100) / 100;

  // ------------------------------------------------------------ slots
  const loadSlots = useCallback(async () => {
    setLoadingSlots(true);
    try {
      const from = startOfDay(new Date());
      const to = addDays(from, 21);
      const res = await fetch(
        `/api/slots?tutorId=${tutor.id}&from=${from.toISOString()}&to=${to.toISOString()}`
      );
      if (!res.ok) throw new Error();
      const data = await res.json();
      setSlots(data.slots as Slot[]);
    } catch {
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [tutor.id]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  // 21-day strip with availability
  const days = useMemo(() => {
    const list: { date: Date; count: number }[] = [];
    const base = startOfDay(new Date());
    for (let i = 0; i < 21; i++) {
      const date = addDays(base, i);
      const count = slots.filter((s) => isSameDay(new Date(s.startAt), date)).length;
      list.push({ date, count });
    }
    return list;
  }, [slots]);

  const slotsForSelected = useMemo(() => {
    if (!selectedDate) return [];
    return slots
      .filter(
        (s) => isSameDay(new Date(s.startAt), selectedDate) && s.durationMinutes === duration
      )
      .sort((a, b) => a.startAt.localeCompare(b.startAt));
  }, [slots, selectedDate, duration]);

  useEffect(() => {
    // Keep a valid selection as filters change.
    if (selectedSlot && slotsForSelected.length > 0) {
      const still = slotsForSelected.some((s) => s.startAt === selectedSlot.startAt);
      if (!still) setSelectedSlot(null);
    }
  }, [slotsForSelected, selectedSlot]);

  const weekLabel = selectedSlot
    ? format(new Date(selectedSlot.startAt), "EEEE")
    : "";

  function canContinue(): boolean {
    if (step === 0) return Boolean(subjectId);
    if (step === 1) return Boolean(selectedSlot);
    return true;
  }

  async function confirmBooking() {
    if (!selectedSlot) return;
    setError(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.set("tutorId", tutor.id);
      fd.set("subjectId", subjectId);
      if (levelId) fd.set("levelId", levelId);
      fd.set("mode", mode);
      fd.set("startAt", selectedSlot.startAt);
      fd.set("endAt", selectedSlot.endAt);
      if (children.length > 0 && learnerId) fd.set("childId", learnerId);
      fd.set("notes", notes);
      fd.set("recurringWeeks", recurring ? String(weeks) : "1");

      const result = await bookAction(fd);
      if (!result.ok) {
        setError(result.error ?? "Couldn't create the booking.");
        if (result.error?.includes("just been taken") || result.error?.includes("available")) {
          setStep(1);
          loadSlots();
        }
        return;
      }
      if (result.provider === "stripe" && result.clientSecret) {
        setClientSecret(result.clientSecret);
        return; // PaymentElement mounts; user confirms payment there.
      }
      setCompleted(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function onPaid() {
    setCompleted(true);
    router.push(`/student/bookings?paid=1`);
    router.refresh();
  }

  if (completed) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
          <CheckCircle2 className="h-8 w-8 text-success" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Booking confirmed!</h1>
        <p className="mt-2 text-muted-foreground">
          {recurring
            ? `${weeks} weekly ${minutesToLabel(duration)} lessons with ${tutor.name}`
            : `Your ${minutesToLabel(duration)} lesson with ${tutor.name} is booked`}
          {" "}for {format(new Date(selectedSlot!.startAt), "EEEE d MMMM · HH:mm")}.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild>
            <Link href={children.length > 0 ? "/parent/bookings" : "/student/bookings"}>
              View my lessons
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/tutors">Keep browsing</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* Tutor strip */}
      <div className="mb-8 flex items-center gap-3.5">
        <Avatar className="h-12 w-12">
          <AvatarImage src={tutor.image ?? undefined} alt={tutor.name} />
          <AvatarFallback>{initials(tutor.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="font-semibold leading-tight">Book with {tutor.name}</p>
          <p className="truncate text-sm text-muted-foreground">{tutor.headline}</p>
        </div>
        <Badge variant="soft" className="ml-auto shrink-0">
          {money(tutor.baseRate)}/hr
        </Badge>
      </div>

      {/* Stepper */}
      <ol className="mb-8 flex items-center gap-2" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                i < step
                  ? "bg-success/15 text-success"
                  : i === step
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground"
              )}
            >
              {i < step ? "✓" : i + 1}
            </span>
            <span
              className={cn(
                "hidden text-xs font-medium sm:block",
                i === step ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {label}
            </span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-border" />}
          </li>
        ))}
      </ol>

      {/* ------------------------------------------------------ STEP 1 */}
      {step === 0 && (
        <div className="animate-fade-up space-y-6">
          {children.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <UserIcon className="h-4 w-4" /> Who is this lesson for?
              </p>
              <div className="flex flex-wrap gap-2">
                {children.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setLearnerId(c.id)}
                    className={cn(
                      "cursor-pointer rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                      learnerId === c.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground hover:border-input"
                    )}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Booking for a child sends updates and payments through your parent account.
              </p>
            </div>
          )}

          <div>
            <p className="mb-2 text-sm font-semibold">Subject</p>
            <div className="flex flex-wrap gap-2">
              {tutor.subjects.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setSubjectId(s.id);
                    setLevelId("");
                  }}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                    subjectId === s.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:border-input"
                  )}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          {subject && subject.levels.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold">Level</p>
              <div className="flex flex-wrap gap-2">
                {subject.levels.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setLevelId(levelId === l.id ? "" : l.id)}
                    className={cn(
                      "cursor-pointer rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                      levelId === l.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground hover:border-input"
                    )}
                  >
                    {l.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-sm font-semibold">Lesson length</p>
            <div className="flex flex-wrap gap-2">
              {tutor.durations.map((d) => (
                <button
                  key={d}
                  onClick={() => setDuration(d)}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                    duration === d
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:border-input"
                  )}
                >
                  {minutesToLabel(d)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold">Format</p>
            <div className="flex flex-wrap gap-2">
              {tutor.teachesOnline && (
                <button
                  onClick={() => setMode("ONLINE")}
                  className={cn(
                    "flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                    mode === "ONLINE"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:border-input"
                  )}
                >
                  <Monitor className="h-4 w-4" /> Online
                </button>
              )}
              {tutor.teachesInPerson && (
                <button
                  onClick={() => setMode("IN_PERSON")}
                  className={cn(
                    "flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                    mode === "IN_PERSON"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:border-input"
                  )}
                >
                  <MapPin className="h-4 w-4" /> In person{tutor.inPersonCity ? ` · ${tutor.inPersonCity}` : ""}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t pt-5">
            <p className="text-sm text-muted-foreground">
              Lesson price:{" "}
              <span className="font-semibold text-foreground tabular-nums">
                {money(lessonPrice)}
              </span>
            </p>
            <Button size="lg" disabled={!canContinue()} onClick={() => setStep(1)}>
              Choose a time <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------ STEP 2 */}
      {step === 1 && (
        <div className="animate-fade-up">
          <div className="mb-6 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Pick a day — {tutor.noticeHours}h booking notice applies.
            </p>
          </div>

          {loadingSlots ? (
            <div className="space-y-4">
              <div className="flex gap-2 overflow-hidden">
                {Array.from({ length: 7 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-14 shrink-0 rounded-xl" />
                ))}
              </div>
              <Skeleton className="h-44 w-full rounded-xl" />
            </div>
          ) : (
            <>
              {/* Date strip */}
              <div className="flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Available days">
                {days.map(({ date, count }) => {
                  const active = selectedDate && isSameDay(date, selectedDate);
                  const isToday = isSameDay(date, new Date());
                  return (
                    <button
                      key={date.toISOString()}
                      role="tab"
                      aria-selected={Boolean(active)}
                      disabled={count === 0}
                      onClick={() => {
                        setSelectedDate(date);
                        setSelectedSlot(null);
                      }}
                      className={cn(
                        "flex w-14 shrink-0 cursor-pointer flex-col items-center gap-1 rounded-xl border py-2.5 transition-all",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : count === 0
                            ? "cursor-not-allowed border-border bg-secondary/40 text-muted-foreground/40"
                            : "border-border bg-card text-foreground hover:border-input"
                      )}
                    >
                      <span className="text-[10px] font-medium uppercase opacity-70">
                        {format(date, "EEE")}
                      </span>
                      <span className="text-lg font-semibold leading-none">
                        {format(date, "d")}
                      </span>
                      <span className="text-[10px] opacity-70">
                        {isToday ? "Today" : format(date, "MMM")}
                      </span>
                      <span
                        className={cn(
                          "h-1 w-1 rounded-full",
                          active ? "bg-primary-foreground" : count > 0 ? "bg-success" : "bg-transparent"
                        )}
                      />
                    </button>
                  );
                })}
              </div>

              {selectedDate && (
                <div className="mt-5 rounded-xl border bg-card p-5 shadow-soft">
                  <p className="mb-3 text-sm font-semibold">
                    {format(selectedDate, "EEEE d MMMM")} · {minutesToLabel(duration)} lessons
                  </p>
                  {slotsForSelected.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      No {minutesToLabel(duration)} slots left on this day — try another day
                      or duration.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {slotsForSelected.map((s) => {
                        const active = selectedSlot?.startAt === s.startAt;
                        return (
                          <button
                            key={s.startAt}
                            onClick={() => setSelectedSlot(s)}
                            className={cn(
                              "cursor-pointer rounded-lg border py-2.5 text-sm font-medium tabular-nums transition-all",
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card hover:border-input"
                            )}
                          >
                            {formatTime(s.startAt)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Recurring */}
              <div className="mt-5 flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg",
                    recurring ? "bg-primary-soft text-primary-soft-foreground" : "bg-secondary text-muted-foreground"
                  )}>
                    <Repeat className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">Repeat weekly</p>
                    <p className="text-xs text-muted-foreground">
                      Same time every {weekLabel || "week"}
                    </p>
                  </div>
                </div>
                {recurring ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setWeeks(Math.max(2, weeks - 1))}
                      className="h-8 w-8 cursor-pointer rounded-lg border text-sm font-semibold hover:bg-secondary"
                      aria-label="Fewer weeks"
                    >
                      −
                    </button>
                    <span className="w-16 text-center text-sm font-medium tabular-nums">
                      {weeks} week{weeks === 1 ? "" : "s"}
                    </span>
                    <button
                      onClick={() => setWeeks(Math.min(8, weeks + 1))}
                      className="h-8 w-8 cursor-pointer rounded-lg border text-sm font-semibold hover:bg-secondary"
                      aria-label="More weeks"
                    >
                      +
                    </button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setRecurring(false)}
                    >
                      Remove
                    </Button>
                  </div>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => setRecurring(true)}>
                    Make it weekly
                  </Button>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between">
                <Button variant="ghost" onClick={() => setStep(0)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button size="lg" disabled={!canContinue()} onClick={() => setStep(2)}>
                  Review booking <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ------------------------------------------------------ STEP 3 */}
      {step === 2 && selectedSlot && (
        <div className="animate-fade-up">
          <div className="rounded-xl border bg-card p-5 shadow-soft">
            <h2 className="mb-4 text-sm font-semibold">Booking summary</h2>
            <dl className="space-y-2.5 text-sm">
              {[
                ["Tutor", `${tutor.name} · ${subject?.name}${levelId ? ` (${subject?.levels.find((l) => l.id === levelId)?.name})` : ""}`],
                ["Format", mode === "ONLINE" ? "Online lesson" : `In person · ${tutor.inPersonCity}`],
                ["Length", minutesToLabel(duration)],
                [
                  "Schedule",
                  recurring
                    ? `Every ${format(new Date(selectedSlot.startAt), "EEEE")} at ${formatTime(selectedSlot.startAt)} for ${weeks} weeks, starting ${format(new Date(selectedSlot.startAt), "d MMM")}`
                    : `${format(new Date(selectedSlot.startAt), "EEEE d MMMM")} · ${formatTime(selectedSlot.startAt)} – ${formatTime(selectedSlot.endAt)}`,
                ],
                ...(children.length > 0 && learnerId
                  ? [["Learner", children.find((c) => c.id === learnerId)?.name ?? ""]]
                  : []),
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="shrink-0 text-muted-foreground">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <Separator className="my-4" />
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {recurring ? `${weeks} lessons × ${money(lessonPrice)}` : "Total"}
              </p>
              <p className="text-xl font-semibold tabular-nums">{money(totalPrice)}</p>
            </div>
          </div>

          <div className="mt-5">
            <Label htmlFor="notes" className="mb-1.5 block text-sm font-semibold">
              Notes for {tutor.name.split(" ")[0]} <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="notes"
              placeholder="What are you working on? Any exam coming up?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          {error && <div className="mt-4"><FieldError message={error} /></div>}

          <div className="mt-6">
            {clientSecret ? (
              <StripeCheckout
                clientSecret={clientSecret}
                onPaid={onPaid}
                onError={(msg) => setError(msg)}
              />
            ) : (
              <div className="rounded-xl border bg-card p-5 shadow-soft">
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-sm font-semibold">Payment</p>
                  <Badge variant="warning">Sandbox</Badge>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Stripe isn&apos;t configured in this environment, so payment is
                  simulated by the built-in sandbox provider. Add
                  <code className="mx-1 rounded bg-secondary px-1 py-0.5">STRIPE_SECRET_KEY</code>
                  to <code className="mx-1 rounded bg-secondary px-1 py-0.5">.env</code>
                  to enable real card payments.
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between">
            <Button variant="ghost" onClick={() => setStep(1)} disabled={submitting}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            {!clientSecret && (
              <Button size="lg" onClick={confirmBooking} loading={submitting}>
                Confirm & pay {money(totalPrice)}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
