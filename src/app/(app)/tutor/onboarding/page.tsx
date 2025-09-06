import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import { requireRole } from "@/lib/session";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function TutorOnboardingPage() {
  const user = await requireRole("TUTOR");

  return (
    <div className="mx-auto max-w-xl py-10 text-center">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-primary-soft">
        <GraduationCap className="h-8 w-8 text-primary-soft-foreground" />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Welcome to Timely Tutors, {(user.name ?? "").split(" ")[0]}!
      </h1>
      <p className="mt-2 text-muted-foreground">
        Four quick steps and you&apos;ll be ready to accept bookings:
      </p>
      <ol className="mx-auto mt-6 max-w-sm space-y-2.5 text-left text-sm">
        {[
          "Add your headline, bio, rates and teaching details",
          "Choose the subjects and levels you teach",
          "Set your weekly availability",
          "Upload your ID and submit for verification",
        ].map((step, i) => (
          <li key={step} className="flex items-start gap-3 rounded-lg border bg-card p-3.5 shadow-soft">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary-soft-foreground">
              {i + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
      <Button asChild size="lg" className="mt-8">
        <Link href="/tutor/profile">
          Set up my profile <ArrowRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}
