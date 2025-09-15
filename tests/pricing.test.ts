import { describe, it, expect } from "vitest";
import { refundFraction } from "@/lib/services/bookings";
import { splitFee } from "@/lib/services/settings";

describe("pricing", () => {
  it("splits fees with platform commission", () => {
    const fee = splitFee(4000, 0.15); // £40
    expect(fee.amount).toBe(4000);
    expect(fee.platformFee).toBe(600);
    expect(fee.tutorNet).toBe(3400);
  });

  it("rounds fee splits to whole pence", () => {
    const fee = splitFee(3333, 0.15);
    expect(fee.platformFee).toBe(500); // 3333 * .15 = 499.95 → 500
    expect(fee.tutorNet).toBe(2833);
  });
});

describe("cancellation policy", () => {
  it("refunds 100% more than 24 hours before", () => {
    expect(refundFraction(25, false)).toBe(1);
    expect(refundFraction(24.5, false)).toBe(1);
  });

  it("refunds 50% between 2 and 24 hours before", () => {
    expect(refundFraction(23, false)).toBe(0.5);
    expect(refundFraction(2, false)).toBe(0.5);
  });

  it("refunds nothing within 2 hours", () => {
    expect(refundFraction(1.9, false)).toBe(0);
    expect(refundFraction(0, false)).toBe(0);
  });

  it("always refunds 100% when the tutor or support cancels", () => {
    expect(refundFraction(0.5, true)).toBe(1);
    expect(refundFraction(200, true)).toBe(1);
  });
});
