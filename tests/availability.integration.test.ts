import { describe, it, expect, beforeAll } from "vitest";
import { addDays, startOfDay } from "date-fns";
import { getAvailableSlots, nextAvailableLabel } from "@/lib/services/availability";
import { db } from "@/lib/db";

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("availability engine (integration)", () => {
  let emmaId: string;

  beforeAll(async () => {
    const emma = await db.tutorProfile.findUnique({ where: { slug: "emma-hartley" } });
    emmaId = emma!.id;
  });

  it("generates slots within weekly rules and sorts them", async () => {
    const from = startOfDay(new Date());
    const to = addDays(from, 14);
    const slots = await getAvailableSlots({ tutorId: emmaId, from, to, duration: 60 });

    expect(slots.length).toBeGreaterThan(0);
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i].startAt.getTime()).toBeGreaterThanOrEqual(
        slots[i - 1].startAt.getTime()
      );
    }

    // Every slot must be 60 minutes long.
    for (const slot of slots) {
      expect(slot.durationMinutes).toBe(60);
      expect(slot.endAt.getTime() - slot.startAt.getTime()).toBe(3_600_000);
    }

    // Slots must respect the 15-minute buffer after each booking:
    // no slot may overlap a confirmed booking, expanded by 15 minutes.
    const bookings = await db.booking.findMany({
      where: {
        tutorId: emmaId,
        status: { in: ["PENDING", "CONFIRMED"] },
      },
    });
    for (const slot of slots) {
      const conflicts = bookings.some(
        (b) =>
          new Date(b.startAt.getTime() - 15 * 60_000) < slot.endAt &&
          new Date(b.endAt.getTime() + 15 * 60_000) > slot.startAt
      );
      expect(conflicts).toBe(false);
    }
  });

  it("respects blocked/holiday overrides", async () => {
    const today = startOfDay(new Date());
    const blocked = addDays(today, 14); // seeded holiday override
    await db.tutorAvailabilityOverride.upsert({
      where: { tutorId_date: { tutorId: emmaId, date: blocked } },
      create: { tutorId: emmaId, date: blocked, type: "HOLIDAY" },
      update: { type: "HOLIDAY" },
    });

    const slots = await getAvailableSlots({
      tutorId: emmaId,
      from: blocked,
      to: blocked,
    });
    expect(slots.length).toBe(0);
  });

  it("finds a next-available label", async () => {
    const label = await nextAvailableLabel(emmaId);
    expect(label).toBeTruthy();
  });
});
