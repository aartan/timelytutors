import { z } from "zod";

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(80),
  email: z.email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(72),
  role: z.enum(["STUDENT", "PARENT", "TUTOR"]),
  agree: z.literal(true, { message: "Please accept the terms." }),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const forgotPasswordSchema = z.object({
  email: z.email("Enter a valid email address."),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters.").max(72),
});

// ---------------------------------------------------------------------------
// Profiles
// ---------------------------------------------------------------------------

export const studentProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  headline: z.string().trim().max(120).optional().or(z.literal("")),
  bio: z.string().trim().max(600).optional().or(z.literal("")),
  learningGoals: z.string().trim().max(600).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
});

export const childProfileSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required.").max(60),
  lastName: z.string().trim().min(1, "Last name is required.").max(60),
  dateOfBirth: z.coerce.date().optional().nullable(),
  educationLevelId: z.string().optional().nullable(),
  subjectIds: z.array(z.string()).default([]),
  notes: z.string().trim().max(600).optional().or(z.literal("")),
  photoConsent: z.boolean().default(false),
  messagingEnabled: z.boolean().default(false),
});

export const tutorProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  headline: z.string().trim().max(120).optional().or(z.literal("")),
  bio: z.string().trim().min(20, "A short bio (at least 20 characters) helps students get to know you.").max(1500),
  teachingApproach: z.string().trim().max(1200).optional().or(z.literal("")),
  experienceYears: z.coerce.number().int().min(0).max(60),
  hourlyRate: z.coerce.number().min(5, "Rate must be at least £5.").max(500),
  lessonDurations: z.array(z.coerce.number().int().min(15).max(240)).min(1),
  bufferMinutes: z.coerce.number().int().min(0).max(120),
  noticeHours: z.coerce.number().int().min(0).max(240),
  maxAdvanceDays: z.coerce.number().int().min(1).max(120),
  teachesOnline: z.boolean(),
  teachesInPerson: z.boolean(),
  inPersonCity: z.string().trim().max(80).optional().or(z.literal("")),
  languages: z.array(z.string().trim().min(1).max(40)).max(10),
  requiresApproval: z.boolean(),
});

export const qualificationSchema = z.object({
  title: z.string().trim().min(2, "Qualification title is required.").max(140),
  institution: z.string().trim().max(140).optional().or(z.literal("")),
  year: z.coerce.number().int().min(1950).max(2030).optional().nullable(),
});

export const experienceSchema = z.object({
  title: z.string().trim().min(2, "Role title is required.").max(140),
  organisation: z.string().trim().max(140).optional().or(z.literal("")),
  startYear: z.coerce.number().int().min(1950).max(2030).optional().nullable(),
  endYear: z.coerce.number().int().min(1950).max(2030).optional().nullable(),
});

// ---------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------

export const createBookingSchema = z.object({
  tutorId: z.string().min(1),
  subjectId: z.string().min(1),
  levelId: z.string().optional().nullable(),
  mode: z.enum(["ONLINE", "IN_PERSON"]),
  startAt: z.string().min(1), // ISO
  endAt: z.string().min(1), // ISO
  childId: z.string().optional().nullable(),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
  recurringWeeks: z.coerce.number().int().min(1).max(8).default(1),
});

export const cancelBookingSchema = z.object({
  bookingId: z.string().min(1),
  reason: z.string().trim().max(300).optional().or(z.literal("")),
});

export const rescheduleBookingSchema = z.object({
  bookingId: z.string().min(1),
  startAt: z.string().min(1),
  endAt: z.string().min(1),
});

export const respondBookingSchema = z.object({
  bookingId: z.string().min(1),
  accept: z.boolean(),
  reason: z.string().trim().max(300).optional().or(z.literal("")),
});

// ---------------------------------------------------------------------------
// Availability
// ---------------------------------------------------------------------------

export const weeklyRuleSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startMinute: z.coerce.number().int().min(0).max(1439),
  endMinute: z.coerce.number().int().min(1).max(1440),
});

export const overrideSchema = z.object({
  date: z.string().min(1), // yyyy-MM-dd
  type: z.enum(["BLOCKED", "HOLIDAY", "AVAILABLE"]),
  startMinute: z.coerce.number().int().min(0).max(1439).optional().nullable(),
  endMinute: z.coerce.number().int().min(1).max(1440).optional().nullable(),
  note: z.string().trim().max(200).optional().or(z.literal("")),
});

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------

export const messageSchema = z.object({
  conversationId: z.string().min(1),
  body: z.string().trim().min(1, "Message can't be empty.").max(2000),
  attachmentUrl: z.string().optional(),
  attachmentName: z.string().optional(),
});

export const reviewSchema = z.object({
  bookingId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  content: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const progressRecordSchema = z.object({
  childId: z.string().optional().nullable(),
  studentId: z.string().optional().nullable(),
  subjectId: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  rating: z.coerce.number().int().min(1).max(5).optional().nullable(),
});

export const payoutSchema = z.object({});
export const settingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export function zodErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check your input.";
}
