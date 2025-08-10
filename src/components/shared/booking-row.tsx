import Link from "next/link";
import { Monitor, MapPin, MessageSquare } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookingStatus } from "@/components/shared/booking-status";
import {
  CancelBookingButton,
  CompleteButton,
  LessonNoteDialog,
  RescheduleDialog,
  RespondButtons,
  ReviewDialog,
} from "@/components/booking/booking-actions";
import { formatDateTime, formatTime, initials, money } from "@/lib/format";

export interface BookingRowData {
  id: string;
  startAt: Date;
  endAt: Date;
  status: string;
  mode: "ONLINE" | "IN_PERSON";
  price: number;
  durationMinutes: number;
  subjectName: string;
  tutorName: string;
  tutorImage: string | null;
  tutorId: string;
  studentName: string;
  studentImage: string | null;
  studentId: string;
  childName: string | null;
  reviewed: boolean;
  lessonNote: string | null;
  cancelledReason?: string | null;
}

export function BookingRow({
  booking,
  viewer,
}: {
  booking: BookingRowData;
  viewer: "student" | "parent" | "tutor";
}) {
  const isTutor = viewer === "tutor";
  const isPast = booking.startAt <= new Date();
  const contact = isTutor ? booking.studentName : booking.tutorName;

  return (
    <li className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-soft sm:flex-row sm:items-center sm:gap-5">
      {/* Date block */}
      <div className="flex w-full shrink-0 items-center gap-3 sm:w-40 sm:flex-col sm:items-start sm:gap-0.5 sm:border-r sm:pr-4">
        <p className="text-sm font-semibold tabular-nums">
          {formatDateTime(booking.startAt).split(" · ")[0]}
        </p>
        <p className="text-sm text-muted-foreground tabular-nums">
          {formatTime(booking.startAt)} – {formatTime(booking.endAt)}
        </p>
        <Badge variant="muted" className="w-fit">
          {booking.mode === "ONLINE" ? (
            <>
              <Monitor className="h-3 w-3" /> Online
            </>
          ) : (
            <>
              <MapPin className="h-3 w-3" /> In person
            </>
          )}
        </Badge>
      </div>

      {/* People */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar className="h-10 w-10">
          <AvatarImage
            src={(isTutor ? booking.studentImage : booking.tutorImage) ?? undefined}
          />
          <AvatarFallback>{initials(contact)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate font-medium">
            {booking.subjectName} with{" "}
            <Link
              href={isTutor ? "#" : `/tutors/${booking.tutorId}`}
              className="hover:text-primary"
            >
              {contact}
            </Link>
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {booking.durationMinutes} min
            {booking.childName && (
              <>
                {" · for "}
                <span className="font-medium text-foreground">{booking.childName}</span>
              </>
            )}
            {" · "}
            {money(booking.price)}
          </p>
          {booking.cancelledReason && (
            <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
              Reason: {booking.cancelledReason}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
        <BookingStatus status={booking.status} />
        <div className="flex flex-wrap items-center gap-1.5">
          <Button asChild variant="ghost" size="sm">
            <Link
              href={`/messages?booking=${booking.id}`}
              aria-label={`Message ${contact}`}
            >
              <MessageSquare className="h-3.5 w-3.5" /> Message
            </Link>
          </Button>

          {!isTutor && booking.status === "CONFIRMED" && !isPast && (
            <>
              <RescheduleDialog
                bookingId={booking.id}
                tutorId={booking.tutorId}
                duration={booking.durationMinutes}
              />
              <CancelBookingButton bookingId={booking.id} />
            </>
          )}
          {!isTutor && booking.status === "PENDING" && (
            <CancelBookingButton bookingId={booking.id} />
          )}
          {!isTutor && booking.status === "COMPLETED" && (
            <ReviewDialog
              bookingId={booking.id}
              tutorName={booking.tutorName}
              alreadyReviewed={booking.reviewed}
            />
          )}

          {isTutor && booking.status === "PENDING" && (
            <RespondButtons bookingId={booking.id} />
          )}
          {isTutor && booking.status === "CONFIRMED" && (
            <>
              {isPast && <CompleteButton bookingId={booking.id} />}
              {!isPast && (
                <>
                  <RescheduleDialog
                    bookingId={booking.id}
                    tutorId={booking.tutorId}
                    duration={booking.durationMinutes}
                  />
                  <CancelBookingButton bookingId={booking.id} />
                </>
              )}
            </>
          )}
          {isTutor && ["CONFIRMED", "COMPLETED"].includes(booking.status) && (
            <LessonNoteDialog bookingId={booking.id} existing={booking.lessonNote} />
          )}
        </div>
      </div>
    </li>
  );
}

export function BookingsList({
  bookings,
  viewer,
  emptyTitle,
  emptyDescription,
  emptyHref,
  emptyLabel,
}: {
  bookings: BookingRowData[];
  viewer: "student" | "parent" | "tutor";
  emptyTitle: string;
  emptyDescription: string;
  emptyHref?: string;
  emptyLabel?: string;
}) {
  if (bookings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card/50 px-6 py-14 text-center">
        <h3 className="font-semibold">{emptyTitle}</h3>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{emptyDescription}</p>
        {emptyHref && emptyLabel && (
          <Button asChild className="mt-5">
            <Link href={emptyHref}>{emptyLabel}</Link>
          </Button>
        )}
      </div>
    );
  }
  return <ul className="space-y-3">{bookings.map((b) => <BookingRow key={b.id} booking={b} viewer={viewer} />)}</ul>;
}

export function bookingRowData(b: {
  id: string;
  startAt: Date;
  endAt: Date;
  status: string;
  mode: "ONLINE" | "IN_PERSON";
  price: unknown;
  durationMinutes: number;
  cancelledReason?: string | null;
  subject: { name: string };
  tutor: { id: string; user: { name: string | null; image: string | null } };
  student: { id: string; name: string | null; image: string | null };
  child?: { firstName: string; lastName: string } | null;
  review?: { id: string } | null;
  lessonNote?: { body: string } | null;
}): BookingRowData {
  return {
    id: b.id,
    startAt: b.startAt,
    endAt: b.endAt,
    status: b.status,
    mode: b.mode,
    price: Number(b.price),
    durationMinutes: b.durationMinutes,
    subjectName: b.subject.name,
    tutorName: b.tutor.user.name ?? "Tutor",
    tutorImage: b.tutor.user.image,
    tutorId: b.tutor.id,
    studentName: b.student.name ?? "Student",
    studentImage: b.student.image,
    studentId: b.student.id,
    childName: b.child ? `${b.child.firstName} ${b.child.lastName}` : null,
    reviewed: Boolean(b.review),
    lessonNote: b.lessonNote?.body ?? null,
    cancelledReason: b.cancelledReason,
  };
}
