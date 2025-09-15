import { Suspense } from "react";
import { googleConfigured } from "@/lib/env";
import { AuthShell } from "@/components/shared/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in" };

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
        <LoginForm googleEnabled={googleConfigured} />
      </Suspense>
    </AuthShell>
  );
}
