import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { portalHome } from "@/lib/portal";

export default async function DashboardIndex() {
  const user = await requireUser();
  redirect(portalHome(user.role ?? "STUDENT"));
}
