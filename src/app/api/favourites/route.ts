import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { z } from "zod";

export async function GET() {
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const favourites = await db.favourite.findMany({
    where: { userId: session.user.id },
    include: { tutor: { include: { user: { select: { name: true, image: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(
    favourites.map((f) => ({
      id: f.id,
      tutorId: f.tutorId,
      tutorSlug: f.tutor.slug,
      name: f.tutor.user.name,
      image: f.tutor.user.image,
      headline: f.tutor.headline,
      rate: Number(f.tutor.hourlyRate),
    }))
  );
}

const bodySchema = z.object({ tutorId: z.string().min(1) });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });

  const tutor = await db.tutorProfile.findUnique({ where: { id: parsed.data.tutorId } });
  if (!tutor) return NextResponse.json({ error: "Tutor not found" }, { status: 404 });

  await db.favourite.upsert({
    where: { userId_tutorId: { userId: session.user.id, tutorId: tutor.id } },
    create: { userId: session.user.id, tutorId: tutor.id },
    update: {},
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const tutorId = url.searchParams.get("tutorId");
  if (!tutorId) return NextResponse.json({ error: "Missing tutorId" }, { status: 400 });

  await db.favourite.deleteMany({ where: { userId: session.user.id, tutorId } });
  return NextResponse.json({ ok: true });
}
