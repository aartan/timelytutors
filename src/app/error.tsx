"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/shared/logo";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <div className="flex min-h-dvh flex-col">
          <header className="border-b">
            <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
              <Logo />
            </div>
          </header>
          <main className="flex flex-1 items-center justify-center px-4">
            <div className="max-w-md text-center">
              <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10">
                <AlertTriangle className="h-6 w-6 text-destructive" />
              </div>
              <h1 className="text-xl font-semibold">Something went wrong</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                An unexpected error occurred. Your data is safe — try again in
                a moment.
              </p>
              <div className="mt-7 flex justify-center gap-3">
                <Button onClick={reset}>Try again</Button>
                <Button asChild variant="outline">
                  <Link href="/">Back home</Link>
                </Button>
              </div>
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
