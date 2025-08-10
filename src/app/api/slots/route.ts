import { NextResponse } from "next/server";
import { z } from "zod";
import { getAvailableSlots } from "@/lib/services/availability";
import { getSession } from "@/lib/session";
import { addDays } from "date-fns";

const schema = z.object({
  tutorId: z.string().min(1),
  from: z.string().min(1).optional(),
  to: z.string().min(1).optional(),
  duration: z.coerce.number().int().min(15).max(240).optional(),
});

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status:401 });
  }
  const url = new URL(req.url);
  const parsed = schema.safeParse({
    tutorId: url.searchParams.get("tutorId"),
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
    duration: url.searchParams.get("duration") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
  }

  const now = new Date();
  const from = parsed.data.from ? new Date(parsed.data.from) : now;
  const to = parsed.data.to ? new Date(parsed.data.to) : addDays(now, 30);

  try {
    const slots = await getAvailableSlots({
      tutorId: parsed.data.tutorId,
      from,
      to,
      duration: parsed.data.duration,
    });
    return NextResponse.json({ slots });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load availability" },
      { status: 400 }
    );
  }
}
