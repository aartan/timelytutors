"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { db } from "@/lib/db";
import { requestPayout } from "@/lib/services/payouts";

export async function requestPayoutAction(): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole("TUTOR");
  const profile = await db.tutorProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return { ok: false, error: "Tutor profile not found." };
  try {
    await requestPayout(profile.id, user.id);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Couldn't request payout." };
  }
}
