"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addDays, format, isSameDay, startOfDay } from "date-fns";
import { toast } from "sonner";
import {
  Check,
  Clock4,
  MessageSquareText,
  RotateCcw,
  Star,
  TrendingUp,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { FieldError } from "@/components/shared/form";
import { RatingInput } from "@/components/shared/star-rating";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/format";
import {
  cancelBookingAction,
  completeBookingAction,
  rescheduleBookingAction,
  respondBookingAction,
  reviewAction,
  saveLessonNoteAction,
  addProgressAction,
} from "@/lib/actions/booking-actions";

function useAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(
    action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>,
    formData: FormData,
    successMessage?: string
  ) {
    setError(null);
    startTransition(async () => {
      const result = await action(formData);
      if (result.ok) {
        toast.success(successMessage ?? (result.error ?? "Saved"));
        router.refresh();
      } else {
        setError(result.error ?? "Something went wrong.");
      }
    });
  }

  return { run, pending, error, setError };
}

// ---------------------------------------------------------------------------
// Cancel
// ---------------------------------------------------------------------------

export function CancelBookingButton({
  bookingId,
  label = "Cancel",
  variant = "ghost",
}: {
  bookingId: string;
  label?: string;
  variant?: "ghost" | "outline";
}) {
  const { run, pending, error } = useAction();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size="sm">
          <X className="h-3.5 w-3.5" /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel this lesson?</DialogTitle>
          <DialogDescription>
            Free cancellation up to 24 hours before. Within 24 hours you get a
            50% refund up to 2 hours before the start.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            run(cancelBookingAction, fd, "Lesson cancelled");
            setOpen(false);
          }}
          className="space-y-4"
        >
          <input type="hidden" name="bookingId" value={bookingId} />
          <div className="space-y-1.5">
            <Label htmlFor="reason">Reason (optional)</Label>
            <Textarea
              id="reason"
              name="reason"
              placeholder="Tell the tutor why you're cancelling…"
              rows={2}
            />
          </div>
          {error && <FieldError message={error} />}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Keep lesson
            </Button>
            <Button type="submit" variant="destructive" loading={pending}>
              Cancel lesson
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Respond (tutor)
// ---------------------------------------------------------------------------

export function RespondButtons({ bookingId }: { bookingId: string }) {
  const { run, pending } = useAction();
  const [declineOpen, setDeclineOpen] = useState(false);

  return (
    <div className="flex gap-2">
      <form
        action={(fd) => {
          run(respondBookingAction, fd, "Booking confirmed");
        }}
      >
        <input type="hidden" name="bookingId" value={bookingId} />
        <input type="hidden" name="accept" value="true" />
        <Button type="submit" size="sm" loading={pending}>
          <Check className="h-3.5 w-3.5" /> Accept
        </Button>
      </form>

      <Dialog open={declineOpen} onOpenChange={setDeclineOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <X className="h-3.5 w-3.5" /> Decline
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Decline this request?</DialogTitle>
            <DialogDescription>
              The student&apos;s payment will be refunded in full.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              run(respondBookingAction, fd, "Request declined");
              setDeclineOpen(false);
            }}
            className="space-y-4"
          >
            <input type="hidden" name="bookingId" value={bookingId} />
            <input type="hidden" name="accept" value="false" />
            <div className="space-y-1.5">
              <Label htmlFor="decline-reason">Reason (shared with the student)</Label>
              <Textarea id="decline-reason" name="reason" rows={2} required />
            </div>
            <DialogFooter>
              <Button type="submit" variant="destructive" loading={pending}>
                Decline request
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Complete (tutor)
// ---------------------------------------------------------------------------

export function CompleteButton({ bookingId }: { bookingId: string }) {
  const { run, pending } = useAction();
  return (
    <form
      action={(fd) => {
        run(completeBookingAction, fd, "Lesson marked complete");
      }}
    >
      <input type="hidden" name="bookingId" value={bookingId} />
      <Button type="submit" size="sm" variant="outline" loading={pending}>
        <Check className="h-3.5 w-3.5" /> Mark complete
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Reschedule
// ---------------------------------------------------------------------------

export function RescheduleDialog({
  bookingId,
  tutorId,
  duration,
  buttonLabel = "Reschedule",
}: {
  bookingId: string;
  tutorId: string;
  duration: number;
  buttonLabel?: string;
}) {
  const { run, pending, error } = useAction();
  const [open, setOpen] = useState(false);
  const [slots, setSlots] = useState<{ startAt: string; endAt: string; durationMinutes: number }[]>([]);
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState<Date | null>(null);
  const [slot, setSlot] = useState<{ startAt: string; endAt: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch(
      `/api/slots?tutorId=${tutorId}&from=${encodeURIComponent(new Date().toISOString())}&to=${encodeURIComponent(addDays(new Date(), 30).toISOString())}&duration=${duration}`
    )
      .then((r) => r.json())
      .then((d) => setSlots(d.slots ?? []))
      .finally(() => setLoading(false));
  }, [open, tutorId, duration]);

  const dates = useMemo(() => {
    const set = new Map<string, Date>();
    for (const s of slots) {
      const d = startOfDay(new Date(s.startAt));
      set.set(d.toISOString(), d);
    }
    return [...set.values()].sort((a, b) => a.getTime() - b.getTime()).slice(0, 14);
  }, [slots]);

  const times = useMemo(
    () =>
      slots
        .filter((s) => date && isSameDay(new Date(s.startAt), date))
        .sort((a, b) => a.startAt.localeCompare(b.startAt)),
    [slots, date]
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <RotateCcw className="h-3.5 w-3.5" /> {buttonLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Pick a new time</DialogTitle>
          <DialogDescription>
            The other person is notified automatically.
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {dates.map((d) => (
                <button
                  key={d.toISOString()}
                  onClick={() => {
                    setDate(d);
                    setSlot(null);
                  }}
                  className={cn(
                    "flex w-14 shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-lg border py-2 text-xs transition-colors",
                    date && isSameDay(d, date)
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:border-input"
                  )}
                >
                  <span className="font-medium uppercase opacity-70">{format(d, "EEE")}</span>
                  <span className="text-base font-semibold">{format(d, "d")}</span>
                </button>
              ))}
            </div>
            {date && (
              <div className="grid max-h-44 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                {times.map((t) => (
                  <button
                    key={t.startAt}
                    onClick={() => setSlot(t)}
                    className={cn(
                      "cursor-pointer rounded-lg border py-2 text-sm tabular-nums transition-colors",
                      slot?.startAt === t.startAt
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:border-input"
                    )}
                  >
                    {formatTime(t.startAt)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {error && <FieldError message={error} />}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Never mind
          </Button>
          <Button
            disabled={!slot}
            loading={pending}
            onClick={() => {
              if (!slot) return;
              const fd = new FormData();
              fd.set("bookingId", bookingId);
              fd.set("startAt", slot.startAt);
              fd.set("endAt", slot.endAt);
              run(rescheduleBookingAction, fd, "Lesson rescheduled");
              setOpen(false);
            }}
          >
            Confirm new time
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Review (student)
// ---------------------------------------------------------------------------

export function ReviewDialog({
  bookingId,
  tutorName,
  alreadyReviewed,
}: {
  bookingId: string;
  tutorName: string;
  alreadyReviewed?: boolean;
}) {
  const { run, pending, error } = useAction();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={alreadyReviewed ? "outline" : "soft"} size="sm" disabled={alreadyReviewed}>
          <Star className="h-3.5 w-3.5" /> {alreadyReviewed ? "Reviewed" : "Leave a review"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>How was your lesson?</DialogTitle>
          <DialogDescription>
            Your review appears on {tutorName}&apos;s public profile.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            run(reviewAction, fd, "Review published — thank you!");
            setOpen(false);
          }}
          className="space-y-4"
        >
          <input type="hidden" name="bookingId" value={bookingId} />
          <div className="flex justify-center py-2">
            <RatingInput value={rating} onChange={setRating} />
          </div>
          <input type="hidden" name="rating" value={rating} />
          <Textarea
            name="content"
            placeholder="What went well? What would you tell other students?"
            rows={3}
          />
          {error && <FieldError message={error} />}
          <DialogFooter>
            <Button type="submit" loading={pending}>
              Publish review
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Tutor private lesson note
// ---------------------------------------------------------------------------

export function LessonNoteDialog({
  bookingId,
  existing,
}: {
  bookingId: string;
  existing?: string | null;
}) {
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Clock4 className="h-3.5 w-3.5" /> {existing ? "Edit note" : "Add note"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Private lesson note</DialogTitle>
          <DialogDescription>
            Only you can see this. Use it to plan the next lesson.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            run(saveLessonNoteAction, fd, "Note saved");
            setOpen(false);
          }}
          className="space-y-4"
        >
          <input type="hidden" name="bookingId" value={bookingId} />
          <Textarea name="body" defaultValue={existing ?? ""} rows={5} placeholder="Covered this lesson, gaps to revisit, homework set…" />
          <DialogFooter>
            <Button type="submit" loading={pending}>
              Save note
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Progress record (tutor)
// ---------------------------------------------------------------------------

export function AddProgressDialog({
  studentId,
  childId,
  subjects,
}: {
  studentId?: string;
  childId?: string;
  subjects: { id: string; name: string }[];
}) {
  const { run, pending, error } = useAction();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(4);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="soft" size="sm">
          <TrendingUp className="h-3.5 w-3.5" /> Add progress update
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Progress update</DialogTitle>
          <DialogDescription>
            Shared with the student (or their parent).
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            run(addProgressAction, fd, "Progress update shared");
            setOpen(false);
          }}
          className="space-y-4"
        >
          <input type="hidden" name="studentId" value={studentId ?? ""} />
          <input type="hidden" name="childId" value={childId ?? ""} />
          <div className="space-y-1.5">
            <Label htmlFor="progress-subject">Subject</Label>
            <Select id="progress-subject" name="subjectId" defaultValue={subjects[0]?.id}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="progress-title">Title</Label>
            <input
              id="progress-title"
              name="title"
              required
              placeholder="e.g. Fractions mastered"
              className="flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1 text-sm shadow-soft"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="progress-notes">Notes</Label>
            <Textarea id="progress-notes" name="notes" rows={3} />
          </div>
          <div className="space-y-1.5">
            <Label>Progress level</Label>
            <div className="flex items-center gap-2">
              <RatingInput value={rating} onChange={setRating} size="md" />
              <span className="text-xs text-muted-foreground">{rating}/5</span>
            </div>
          </div>
          <input type="hidden" name="rating" value={rating} />
          {error && <FieldError message={error} />}
          <DialogFooter>
            <Button type="submit" loading={pending}>
              Share update
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { MessageSquareText };
