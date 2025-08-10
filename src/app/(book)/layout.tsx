import { requireRole } from "@/lib/session";
import { Logo } from "@/components/shared/logo";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function BookingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole("STUDENT", "PARENT");

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Logo href="/tutors" />
          <Button asChild variant="ghost" size="sm">
            <Link href="/tutors">
              <ArrowLeft className="h-4 w-4" /> Back to tutors
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
