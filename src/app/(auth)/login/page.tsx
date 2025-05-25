"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { googleConfigured } from "@/lib/env";
import { AuthShell } from "@/components/shared/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormAlert } from "@/components/shared/form";
import { AlertCircle } from "lucide-react";
import { z } from "zod";
import { zodErrorMessage } from "@/lib/validations";
import { portalHome } from "@/lib/session";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const next = searchParams.get("next");
  const errorParam = searchParams.get("error");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setErrors({});

    const parsed = z
      .object({
        email: z.email("Enter a valid email address."),
        password: z.string().min(1, "Enter your password."),
      })
      .safeParse({ email, password });
    if (!parsed.success) {
      setErrors({ form: zodErrorMessage(parsed.error) });
      return;
    }

    setLoading(true);
    const { error } = await authClient.signIn.email({ email, password });
    if (error) {
      setFormError(
        error.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "Email or password is incorrect."
          : error.message ?? "Something went wrong. Please try again."
      );
      setLoading(false);
      return;
    }
    const session = await authClient.getSession();
    const role = session?.data?.user?.role ?? "STUDENT";
    router.push(next && next.startsWith("/") ? next : portalHome(role));
    router.refresh();
  }

  async function onGoogle() {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: next ?? "/dashboard",
    });
  }

  return (
    <>
      {errorParam === "suspended" && (
        <FormAlert className="mb-5">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>This account has been suspended. Contact support for help.</span>
        </FormAlert>
      )}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {(errors.form || formError) && (
          <FieldError message={formError ?? errors.form} />
        )}

        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Sign in
        </Button>
      </form>

      {googleConfigured && (
        <>
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">or</span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            onClick={onGoogle}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18A10.97 10.97 0 0 0 1 12c0 1.77.43 3.45 1.18 4.94l3.66-2.84Z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52Z"
              />
            </svg>
            Continue with Google
          </Button>
        </>
      )}

      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to Timely Tutors?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to continue to your portal."
      footer={
        <span className="text-muted-foreground">
          Demo accounts are seeded locally — see README for credentials.
        </span>
      }
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
