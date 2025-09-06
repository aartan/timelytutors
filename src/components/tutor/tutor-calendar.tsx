"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addDays, format, startOfDay } from "date-fns";
import { CalendarPlus, Lock, Minus, Plus, Trash2, Umbrella } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldError } from "@/components/shared/form";
import { cn } from "@/lib/utils";
import {
  deleteOverrideAction,
  replaceAvailabilityAction,
  saveOverrideAction,
} from "@/lib/actions/tutor-actions";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export interface WeekRule {
  dayOfWeek: number; // 1 = Monday
  startMinute: number;
  endMinute: number;
}

interface OverrideRow {
  id: string;
  date: string; // yyyy-MM-dd
  type: string;
  note: string | null;
  startMinute: number | null;
  endMinute: number | null;
}

function fmt(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function TutorCalendar({
  rules,
  overrides,
  availabilityByDay,
}: {
  rules: WeekRule[];
  overrides: OverrideRow[];
  availabilityByDay: Record<string, number>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [dayRules, setDayRules] = useState<WeekRule[]>(rules);
  const [addDay, setAddDay] = useState<number | null>(null);
  const [startTime, setStartTime] = useState("16:00");
  const [endTime, setEndTime] = useState("20:00");

  const [overrideType, setOverrideType] = useState("BLOCKED");
  const [overrideDate, setOverrideDate] = useState(
    format(addDays(new Date(), 7), "yyyy-MM-dd")
  );
  const [overrideStart, setOverrideStart] = useState("10:00");
  const [overrideEnd, setOverrideEnd] = useState("12:00");
  const [overrideNote, setOverrideNote] = useState("");

  const saveRules = (next: WeekRule[]) => {
    setError(null);
    const fd = new FormData();
    fd.set("rules", JSON.stringify(next));
    startTransition(async () => {
      const result = await replaceAvailabilityAction(fd);
      if (result.ok) {
        toast.success("Availability saved");
        router.refresh();
      } else {
        setError(result.error ?? "Couldn't save.");
      }
    });
  };

  function addBlock(dayOfWeek: number) {
    const [sh, sm] = startTime.split(":").map(Number);
    const [eh, em] = endTime.split(":").map(Number);
    const startMinute = sh * 60 + sm;
    const endMinute = eh * 60 + em;
    if (endMinute <= startMinute) {
      setError("End time must be after the start time.");
      return;
    }
    const next = [...dayRules, { dayOfWeek, startMinute, endMinute }].sort(
      (a, b) => a.dayOfWeek - b.dayOfWeek || a.startMinute - b.startMinute
    );
    setDayRules(next);
    saveRules(next);
    setAddDay(null);
  }

  function removeBlock(index: number) {
    const next = dayRules.filter((_, i) => i !== index);
    setDayRules(next);
    saveRules(next);
  }

  function addOverride() {
    setError(null);
    const fd = new FormData();
    fd.set("date", overrideDate);
    fd.set("type", overrideType);
    if (overrideType === "AVAILABLE") {
      const [sh, sm] = overrideStart.split(":").map(Number);
      const [eh, em] = overrideEnd.split(":").map(Number);
      fd.set("startMinute", String(sh * 60 + sm));
      fd.set("endMinute", String(eh * 60 + em));
    }
    fd.set("note", overrideNote);
    startTransition(async () => {
      const result = await saveOverrideAction(fd);
      if (result.ok) {
        toast.success("Calendar updated");
        router.refresh();
      } else {
        setError(result.error ?? "Couldn't save.");
      }
    });
  }

  function removeOverride(id: string) {
    const fd = new FormData();
    fd.set("overrideId", id);
    startTransition(async () => {
      await deleteOverrideAction(fd);
      toast.success("Removed");
      router.refresh();
    });
  }

  const nextDays = useMemo(() => {
    const base = startOfDay(new Date());
    return Array.from({ length: 14 }).map((_, i) => {
      const d = addDays(base, i);
      const key = d.toISOString().slice(0, 10);
      return { date: d, key, count: availabilityByDay[key] ?? 0 };
    });
  }, [availabilityByDay]);

  return (
    <div className="space-y-8">
      {error && <FieldError message={error} />}

      {/* Weekly grid */}
      <section className="rounded-xl border bg-card p-5 shadow-soft sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Weekly schedule</h2>
            <p className="text-xs text-muted-foreground">
              These hours repeat every week. Add as many blocks per day as you like.
            </p>
          </div>
          <Dialog open={addDay !== null} onOpenChange={(o) => !o && setAddDay(null)}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" /> Add hours
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-sm">
              <DialogHeader>
                <DialogTitle>Add availability</DialogTitle>
                <DialogDescription>
                  {addDay !== null ? `For ${DAYS[addDay - 1]}s.` : "Choose a day and time block."}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="add-day">Day</Label>
                  <Select
                    id="add-day"
                    value={addDay ?? 1}
                    onChange={(e) => setAddDay(Number(e.target.value))}
                  >
                    {DAYS.map((d, i) => (
                      <option key={d} value={i + 1}>
                        {d}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="start">From</Label>
                    <Input
                      id="start"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="end">Until</Label>
                    <Input
                      id="end"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => addBlock(addDay ?? 1)}>Add block</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DAYS.map((day, i) => {
            const blocks = dayRules.filter((r) => r.dayOfWeek === i + 1);
            return (
              <div
                key={day}
                className={cn(
                  "rounded-lg border p-3.5",
                  blocks.length > 0 ? "bg-card" : "bg-secondary/30"
                )}
              >
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold">{day}</p>
                  {blocks.length > 0 && (
                    <Badge variant="success">{blocks.length} block{blocks.length > 1 ? "s" : ""}</Badge>
                  )}
                </div>
                {blocks.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Unavailable</p>
                ) : (
                  <ul className="space-y-1.5">
                    {blocks.map((b, idx) => (
                      <li
                        key={`${b.dayOfWeek}-${b.startMinute}`}
                        className="group flex items-center justify-between rounded-md bg-primary-soft px-2.5 py-1.5 text-xs font-medium text-primary-soft-foreground"
                      >
                        <span className="tabular-nums">
                          {fmt(b.startMinute)} – {fmt(b.endMinute)}
                        </span>
                        <button
                          onClick={() => {
                            const globalIndex = dayRules.findIndex(
                              (r) => r.dayOfWeek === b.dayOfWeek && r.startMinute === b.startMinute
                            );
                            removeBlock(globalIndex);
                          }}
                          className="cursor-pointer opacity-50 transition-opacity hover:opacity-100"
                          aria-label={`Remove ${day} block ${fmt(b.startMinute)}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Upcoming days preview */}
      <section className="rounded-xl border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="mb-1 text-sm font-semibold">Next two weeks</h2>
        <p className="mb-4 text-xs text-muted-foreground">
          Available slot counts as students will see them (bookings, buffers and
          notice periods already applied).
        </p>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {nextDays.map(({ date, key, count }) => {
            const override = overrides.find((o) => o.date === key);
            return (
              <div
                key={key}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg border px-1 py-2.5 text-center",
                  override
                    ? "border-warning/40 bg-warning/5"
                    : count > 0
                      ? "border-success/30 bg-success/5"
                      : "border-border bg-secondary/30"
                )}
              >
                <span className="text-[10px] font-medium uppercase text-muted-foreground">
                  {format(date, "EEE")}
                </span>
                <span className="text-sm font-semibold">{format(date, "d")}</span>
                {override ? (
                  <span className="flex items-center gap-0.5 text-[10px] font-medium text-warning">
                    <Lock className="h-2.5 w-2.5" />
                    {override.type === "HOLIDAY" ? "Away" : override.type === "AVAILABLE" ? "Extra" : "Blocked"}
                  </span>
                ) : (
                  <span className="text-[10px] text-muted-foreground">
                    {count > 0 ? `${count} slot${count === 1 ? "" : "s"}` : "—"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Overrides */}
      <section className="rounded-xl border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="mb-1 text-sm font-semibold">Blocked days & holidays</h2>
        <p className="mb-4 text-xs text-muted-foreground">
          Block single days (holiday, exam, trip) or add extra availability outside
          your weekly schedule.
        </p>

        <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-secondary/30 p-4">
          <div className="space-y-1.5">
            <Label htmlFor="override-type">Type</Label>
            <Select
              id="override-type"
              value={overrideType}
              onChange={(e) => setOverrideType(e.target.value)}
            >
              <option value="BLOCKED">Block day</option>
              <option value="HOLIDAY">Holiday</option>
              <option value="AVAILABLE">Extra availability</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="override-date">Date</Label>
            <Input
              id="override-date"
              type="date"
              value={overrideDate}
              onChange={(e) => setOverrideDate(e.target.value)}
            />
          </div>
          {overrideType === "AVAILABLE" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="override-start">From</Label>
                <Input
                  id="override-start"
                  type="time"
                  value={overrideStart}
                  onChange={(e) => setOverrideStart(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="override-end">Until</Label>
                <Input
                  id="override-end"
                  type="time"
                  value={overrideEnd}
                  onChange={(e) => setOverrideEnd(e.target.value)}
                />
              </div>
            </>
          )}
          <div className="min-w-40 flex-1 space-y-1.5">
            <Label htmlFor="override-note">Note (optional)</Label>
            <Input
              id="override-note"
              value={overrideNote}
              onChange={(e) => setOverrideNote(e.target.value)}
              placeholder="e.g. Half term trip"
            />
          </div>
          <Button onClick={addOverride} loading={pending}>
            {overrideType === "AVAILABLE" ? (
              <CalendarPlus className="h-4 w-4" />
            ) : (
              <Umbrella className="h-4 w-4" />
            )}
            Save
          </Button>
        </div>

        {overrides.length > 0 && (
          <ul className="mt-4 space-y-2">
            {overrides.map((o) => (
              <li
                key={o.id}
                className="flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm"
              >
                <span className="flex items-center gap-2.5">
                  <Badge variant={o.type === "AVAILABLE" ? "success" : "warning"}>
                    {o.type === "AVAILABLE" ? "Extra" : o.type === "HOLIDAY" ? "Holiday" : "Blocked"}
                  </Badge>
                  <span className="font-medium">
                    {format(new Date(`${o.date}T00:00:00`), "EEE d MMM yyyy")}
                  </span>
                  {o.type === "AVAILABLE" && o.startMinute != null && o.endMinute != null && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {fmt(o.startMinute)} – {fmt(o.endMinute)}
                    </span>
                  )}
                  {o.note && <span className="text-xs text-muted-foreground">{o.note}</span>}
                </span>
                <button
                  onClick={() => removeOverride(o.id)}
                  className="cursor-pointer text-muted-foreground transition-colors hover:text-destructive"
                  aria-label="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
