import { describe, it, expect } from "vitest";
import {
  createBookingSchema,
  registerSchema,
  childProfileSchema,
} from "@/lib/validations";

describe("validation schemas", () => {
  it("accepts valid registrations for every role", () => {
    for (const role of ["STUDENT", "PARENT", "TUTOR"]) {
      const result = registerSchema.safeParse({
        name: "Jordan Smith",
        email: "jordan@example.com",
        password: "Password123!",
        role,
        agree: true,
      });
      expect(result.success).toBe(true);
    }
  });

  it("rejects weak passwords and bad emails", () => {
    expect(
      registerSchema.safeParse({
        name: "J",
        email: "not-an-email",
        password: "short",
        role: "STUDENT",
        agree: true,
      }).success
    ).toBe(false);
  });

  it("requires agreeing to terms", () => {
    expect(
      registerSchema.safeParse({
        name: "Jordan Smith",
        email: "jordan@example.com",
        password: "Password123!",
        role: "STUDENT",
        agree: false,
      }).success
    ).toBe(false);
  });

  it("rejects admin role at registration", () => {
    expect(
      registerSchema.safeParse({
        name: "Evil",
        email: "evil@example.com",
        password: "Password123!",
        role: "ADMIN",
        agree: true,
      }).success
    ).toBe(false);
  });

  it("validates booking payloads with sane durations", () => {
    const base = {
      tutorId: "t1",
      subjectId: "s1",
      mode: "ONLINE",
      startAt: new Date(Date.now() + 86400000).toISOString(),
      endAt: new Date(Date.now() + 86400000 + 3600000).toISOString(),
    };
    expect(createBookingSchema.safeParse(base).success).toBe(true);
    expect(
      createBookingSchema.safeParse({ ...base, recurringWeeks: 20 }).success
    ).toBe(false);
  });

  it("validates child profiles with consent flags", () => {
    const result = childProfileSchema.safeParse({
      firstName: "Jack",
      lastName: "Brooks",
      dateOfBirth: new Date("2013-04-12").toISOString(),
      educationLevelId: "level1",
      subjectIds: ["s1", "s2"],
      notes: "",
      photoConsent: true,
      messagingEnabled: false,
    });
    expect(result.success).toBe(true);
  });
});
