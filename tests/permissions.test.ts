import { describe, it, expect } from "vitest";
import { canBook, isStaff } from "@/lib/permissions";
import { portalHome } from "@/lib/portal";

describe("permissions", () => {
  it("allows students and parents to book, not tutors or admins", () => {
    expect(canBook("STUDENT")).toBe(true);
    expect(canBook("PARENT")).toBe(true);
    expect(canBook("TUTOR")).toBe(false);
    expect(canBook("ADMIN")).toBe(false);
  });

  it("recognises staff", () => {
    expect(isStaff("ADMIN")).toBe(true);
    expect(isStaff("TUTOR")).toBe(false);
  });

  it("routes each role to the right portal", () => {
    expect(portalHome("STUDENT")).toBe("/student");
    expect(portalHome("PARENT")).toBe("/parent");
    expect(portalHome("TUTOR")).toBe("/tutor");
    expect(portalHome("ADMIN")).toBe("/admin");
  });
});
