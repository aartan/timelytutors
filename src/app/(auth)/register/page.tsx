"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, HeartHandshake, School } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { AuthShell } from "@/components/shared/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldError } from "@/components/shared/form";
import { registerSchema, zodErrorMessage } from "@/lib/validations";
import { cn } from "@/lib/utils";

const ROLES = [
  {
    value: "STUDENT" as const,
    icon: GraduationCap,
    title: "Student",
    description: "I want to find a tutor for myself",
  },
  {
    value: "PARENT" as const,
    icon: HeartHandshake,
    title: "Parent",
    description: "I'm booking for my children",
  },
  {
    value: "TUTOR" as const,
    icon: School,
    title: "Tutor",
    description: "I want to teach and earn",
  },
];

export default function RegisterPage() {
  const router = useRouter();
  const [role, setRole] = useState<(typeof ROLES)[number]["value"]>("STUDENT");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = registerSchema.safeParse({ name, email, password, role, agree });
    if (!parsed.success) {
      setError(zodErrorMessage(parsed.error));
      return;
    }

    setLoading(true);
    const { error: signUpError } = await authClient.signUp.email({
      name,
      email,
      password,
      role,
    });
    if (signUpError) {
      setError(
        signUpError.code === "USER_ALREADY_EXISTS"
          ? "An account with this email already exists."
          : signUpError.message ?? "Couldn't create your account."
      );
      setLoading(false);
      return;
    }

    // Try to sign straight in (works when email is already verified).
    const { error: signInError } = await authClient.signIn.email({ email, password });
    if (!signInError) {
      const session = await authClient.getSession();
      const userRole = session?.data?.user?.role ?? role;
      const home =
        userRole === "TUTOR" ? "/tutor/onboarding" : "/dashboard";
      router.push(home);
      router.refresh();
      return;
    }

    setSent(true);
    setLoading(false);
  }

  return (
    <AuthShell
      title="Create your account"
      description="Free to join. Book your first lesson in minutes."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="rounded-xl border bg-card p-6 text-center shadow-soft">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft">
            <MailCheckIcon />
          </div>
          <h2 className="text-lg font-semibold">Check your inbox</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            We sent a verification link to <span className="font-medium">{email}</span>.
            Click it to activate your account.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium">I am a…</legend>
            <div className="grid grid-cols-3 gap-2">
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRole(r.value)}
                  aria-pressed={role === r.value}
                  className={cn(
                    "flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-4 text-center transition-all",
                    role === r.value
                      ? "border-primary bg-primary-soft text-primary-soft-foreground"
                      : "bg-card text-muted-foreground hover:border-input hover:text-foreground"
                  )}
                >
                  <r.icon className="h-5 w-5" />
                  <span className="text-xs font-semibold">{r.title}</span>
                  <span className="text-[10px] leading-tight opacity-70">
                    {r.description}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              autoComplete="name"
              placeholder="Jordan Smith"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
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
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {role === "TUTOR"
                ? "After registering you'll complete your tutor profile and verification."
                : "You can add learner profiles later."}
            </p>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
            <Checkbox
              checked={agree}
              onCheckedChange={(v) => setAgree(v === true)}
              className="mt-0.5"
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="font-medium text-primary hover:underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-medium text-primary hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          {error && <FieldError message={error} />}

          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Create account
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

function MailCheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5 text-primary-soft-foreground">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
      <path d="m9.5 14.5 2 2 4-4.5" />
    </svg>
  );
}
