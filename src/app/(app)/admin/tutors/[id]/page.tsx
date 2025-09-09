import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  FileText,
  GraduationCap,
  MapPin,
  Monitor,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StarRating } from "@/components/shared/star-rating";
import { initials, money } from "@/lib/format";
import { VERIFICATION_LABELS } from "@/lib/permissions";
import { VerifyButtons } from "@/components/admin/verify-buttons";

export const dynamic = "force-dynamic";

export default async function AdminTutorReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("ADMIN");
  const { id } = await params;

  const tutor = await db.tutorProfile.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, email: true, image: true } },
      subjects: { include: { subject: true, levels: { include: { educationLevel: true } } } },
      qualifications: true,
      experience: true,
      documents: true,
      reviews: {
        include: { author: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
      _count: { select: { bookings: true } },
    },
  });
  if (!tutor) notFound();

  const meta = VERIFICATION_LABELS[tutor.verificationStatus] ?? VERIFICATION_LABELS.UNVERIFIED;
  const languages = Array.isArray(tutor.languages) ? (tutor.languages as string[]) : [];

  return (
    <div>
      <div className="mb-5">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/tutors">
            <ArrowLeft className="h-4 w-4" /> Back to queue
          </Link>
        </Button>
      </div>

      <PageHeader
        title={tutor.user.name ?? "Tutor"}
        description={`${tutor.user.email} · ${tutor._count.bookings} bookings`}
        actions={
          tutor.verificationStatus === "PENDING" ? (
            <VerifyButtons tutorId={tutor.id} />
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={tutor.user.image ?? undefined} />
                  <AvatarFallback>{initials(tutor.user.name)}</AvatarFallback>
                </Avatar>
                <div>
                  <CardTitle className="text-base">{tutor.headline ?? "No headline"}</CardTitle>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {money(tutor.hourlyRate)}/hr · {tutor.experienceYears} years ·{" "}
                    {languages.join(", ")}
                  </p>
                </div>
                <Badge variant={meta.tone} className="ml-auto">
                  {meta.label}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm leading-relaxed text-muted-foreground">
                {tutor.bio ?? "No bio."}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {tutor.teachesOnline && (
                  <Badge variant="secondary">
                    <Monitor className="h-3 w-3" /> Online
                  </Badge>
                )}
                {tutor.teachesInPerson && (
                  <Badge variant="secondary">
                    <MapPin className="h-3 w-3" /> In person · {tutor.inPersonCity}
                  </Badge>
                )}
                {tutor.subjects.map((s) => (
                  <Badge key={s.id} variant="outline">
                    {s.subject.name}
                    {s.levels.length > 0 && ` · ${s.levels.map((l) => l.educationLevel.name).join(", ")}`}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-primary-soft-foreground" /> Qualifications
              </CardTitle>
            </CardHeader>
            <CardContent>
              {tutor.qualifications.length === 0 ? (
                <p className="text-sm text-muted-foreground">None listed.</p>
              ) : (
                <ul className="space-y-2">
                  {tutor.qualifications.map((q) => (
                    <li key={q.id} className="rounded-lg border px-3.5 py-2.5 text-sm">
                      <p className="font-medium">{q.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {[q.institution, q.year].filter(Boolean).join(" · ")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Experience</CardTitle>
            </CardHeader>
            <CardContent>
              {tutor.experience.length === 0 ? (
                <p className="text-sm text-muted-foreground">None listed.</p>
              ) : (
                <ul className="space-y-2">
                  {tutor.experience.map((e) => (
                    <li key={e.id} className="rounded-lg border px-3.5 py-2.5 text-sm">
                      <p className="font-medium">{e.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.organisation}
                        {e.startYear ? ` · ${e.startYear} – ${e.endYear ?? "present"}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent reviews</CardTitle>
            </CardHeader>
            <CardContent>
              {tutor.reviews.length === 0 ? (
                <p className="text-sm text-muted-foreground">No reviews yet.</p>
              ) : (
                <ul className="space-y-3">
                  {tutor.reviews.map((r) => (
                    <li key={r.id} className="text-sm">
                      <div className="flex items-center gap-2">
                        <StarRating value={r.rating} size="sm" showValue={false} />
                        <span className="text-xs text-muted-foreground">{r.author.name}</span>
                      </div>
                      {r.content && (
                        <p className="mt-1 text-muted-foreground">{r.content}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <aside>
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary-soft-foreground" /> Verification documents
              </CardTitle>
            </CardHeader>
            <CardContent>
              {tutor.documents.length === 0 ? (
                <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                  No documents uploaded.
                </div>
              ) : (
                <ul className="space-y-2">
                  {tutor.documents.map((d) => (
                    <li key={d.id}>
                      <a
                        href={`/api/files/${d.fileKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm transition-colors hover:bg-secondary"
                      >
                        <BadgeCheck className="h-4 w-4 shrink-0 text-success" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{d.fileName}</span>
                          <span className="text-xs text-muted-foreground">{d.type}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
