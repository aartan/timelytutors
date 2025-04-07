import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, type AuthSession } from "./auth";
import type { UserRole } from "@prisma/client";

export async function getSession(): Promise<AuthSession | null> {
  try {
    return await auth.api.getSession({ headers: await headers() });
  } catch {
    return null;
  }
}

export async function requireUser() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login");
  }
  if (session.user.suspended) {
    redirect("/login?error=suspended");
  }
  return session.user;
}

export async function requireRole(...roles: UserRole[]) {
  const user = await requireUser();
  if (!roles.includes(user.role as UserRole)) {
    redirect("/dashboard");
  }
  return user;
}

export async function optionalUser() {
  const session = await getSession();
  return session?.user ?? null;
}

/** The portal home for a given role. */
export function portalHome(role: string): string {
  switch (role) {
    case "TUTOR":
      return "/tutor";
    case "PARENT":
      return "/parent";
    case "ADMIN":
      return "/admin";
    default:
      return "/student";
  }
}
