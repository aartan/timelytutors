import { requireUser } from "@/lib/session";
import { AppShell } from "@/components/app/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <AppShell
      user={{
        id: user.id,
        name: user.name ?? "Account",
        email: user.email,
        image: user.image ?? null,
        role: user.role ?? "STUDENT",
      }}
    >
      {children}
    </AppShell>
  );
}
